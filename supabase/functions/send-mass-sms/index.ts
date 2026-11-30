// Mass SMS sender. Strictly scoped to the authenticated owner's profile or restaurant.
// Sends via Twilio through the Lovable connector gateway.
import { takeQuota } from "../_shared/storefrontRateLimit.ts";
import { readAiBody } from "../_shared/customerAiGuard.ts";
import { legacySharedSmsAllowed, PLATFORM_SMS_ONLY_REASON } from "../_shared/platformSmsMode.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TWILIO_GATEWAY = "https://connector-gateway.lovable.dev/twilio";
const MAX_LEN = 160;
const STOP_SUFFIX = "\nReply STOP to opt out.";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Review-request dedup (Jorge's hard rule: one review-request SMS per phone
 * number per business, ever). A message counts as a review request when the
 * UI flags it (owner used the review-request template) OR its text mentions
 * reviews. /\breviews?\b/i. So hand-written "please leave us a review"
 * messages are covered too.
 *
 * Phone normalization (exact scheme. Must match the SQL comment in
 * 20260909180000_review_request_sends.sql):
 *   1. Strip every non-digit character.
 *   2. 10 digits -> prepend "1" (assume North American).
 *   3. 11 digits starting with "1" -> keep.
 *   4. Anything else -> keep digits as-is (international / unusual, no guessing).
 *   5. Prefix "+".
 * phone_hash = lowercase hex SHA-256 of the normalized string. No salt/pepper:
 * salts would break cross-check consistency, and a rotating pepper would
 * silently break dedup (re-texting people. The exact thing this prevents).
 */
const REVIEW_REQUEST_RE = /\breviews?\b/i;

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return `+${digits}`;
}

async function hashPhone(normalized: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const TWILIO_API_KEY = Deno.env.get("TWILIO_API_KEY");
    const TWILIO_FROM_NUMBER = Deno.env.get("TWILIO_FROM_NUMBER");

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error("send-mass-sms misconfigured: missing Supabase env", {
        has_url: !!SUPABASE_URL,
        has_anon_key: !!SUPABASE_ANON_KEY,
        has_service_role_key: !!SUPABASE_SERVICE_ROLE_KEY,
      });
      return json(500, { error: "Server configuration error (Supabase)" });
    }
    // ---- Authn ----
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Unauthorized" });
    const token = authHeader.replace("Bearer ", "");

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user?.id) return json(401, { error: "Unauthorized" });
    const userId = userData.user.id;

    // ---- Body validation ----
    let body: any;
    try {
      body = await readAiBody(req, 12000);
    } catch {
      return json(400, { error: "Invalid JSON body" });
    }
    const profileId = typeof body?.profile_id === "string" ? body.profile_id.trim() : "";
    const restaurantId = typeof body?.restaurant_id === "string" ? body.restaurant_id.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    // True when the owner sent from the review-request template in the UI.
    const reviewTemplateFlag = body?.review_request === true;

    if (!profileId && !restaurantId) {
      return json(400, { error: "Must provide profile_id or restaurant_id" });
    }
    if (profileId && restaurantId) {
      return json(400, { error: "Provide only one of profile_id or restaurant_id" });
    }
    const targetId = profileId || restaurantId;
    if (!UUID_RE.test(targetId)) return json(400, { error: "Invalid id" });
    if (message.length === 0 || message.length > MAX_LEN) {
      return json(400, { error: `Message must be 1-${MAX_LEN} characters` });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });

    const isReviewRequest = reviewTemplateFlag || REVIEW_REQUEST_RE.test(message);
    const consentColumn = isReviewRequest ? "sms_transactional_opt_in" : "sms_marketing_opt_in";
    let senderName = "TapAway";
    let phones: string[] = [];
    let recipientTable = "";
    let recipientOwnerColumn = "";
    const contactVariants = new Map<string, string[]>();
    const collectContactVariants = (recipients: { phone: unknown }[]) => {
      for (const recipient of recipients) if (typeof recipient.phone === "string") {
        const normalized = normalizePhone(recipient.phone);
        contactVariants.set(normalized, [...(contactVariants.get(normalized) || []), recipient.phone]);
      }
    };
    let campaignTable = "";
    let campaignRow: Record<string, any> = {};
    let managedProgram = false;
    let platformProgram = false;
    let campaignType: "restock" | "ordering" | "offers" | null = null;
    let locationId: string | null = null;
    let sendFromNumber = TWILIO_FROM_NUMBER;

    if (profileId) {
      // ---- Personal flow ----
      const { data: profile, error: profileErr } = await admin
        .from("personal_profiles")
        .select("id, user_id, full_name, contact_name, username, subscription_status, payment_state, stripe_subscription_id, trial_ends_at, created_at, is_approved")
        .eq("id", profileId)
        .maybeSingle();
      if (profileErr) return json(500, { error: "Profile lookup failed" });
      if (!profile) return json(404, { error: "Profile not found" });
      if (profile.user_id !== userId && !isAdmin) return json(403, { error: "Forbidden" });
      if (!isAdmin) {
        const { data: active, error: accessError } = await admin.rpc("personal_profile_is_active", { _profile_id: profileId });
        if (accessError) return json(503, { error: "Messaging access is temporarily unavailable." });
        if (active !== true) return json(403, { error: "Your messaging tools need an active plan. Open Billing or contact TapAway." });
      }

      // New managed programs must use their own approved sender and exact
      // merchant/topic consent. They cannot fall back to the generic VIP list.
      const { data: program, error: programError } = await admin.from("profile_sms_programs")
        .select("brand_name,sender_status,sender_number,registration_reference,sender_verified_at,opt_out_webhook_verified_at,inbox_channel,platform_sms_status,platform_registration_reference,platform_sms_verified_at")
        .eq("profile_id", profileId).maybeSingle();
      if (programError) return json(503, { error: "Messaging setup is temporarily unavailable." });
      let recipients: { phone: unknown }[] = [];
      if (program) {
        managedProgram = true;
        platformProgram = program.inbox_channel === "hub";
        if (platformProgram) {
          if (Deno.env.get("TAPAWAY_PROFILE_UPDATES_ENABLED") !== "true" || !Deno.env.get("TWILIO_AUTH_TOKEN")
            || !/^\+[1-9]\d{7,14}$/.test(TWILIO_FROM_NUMBER || "") || program.platform_sms_status !== "ready"
            || !program.platform_registration_reference || !program.platform_sms_verified_at)
            return json(409, { code: "SMS_SENDER_NOT_READY", error: "TapAway update texts are awaiting activation. Your private inbox works independently." });
        } else if (program.sender_status !== "ready" || !/^\+[1-9]\d{6,14}$/.test(program.sender_number || "")
          || !program.registration_reference || !program.sender_verified_at || !program.opt_out_webhook_verified_at
          || (TWILIO_FROM_NUMBER && normalizePhone(program.sender_number || "") === normalizePhone(TWILIO_FROM_NUMBER))) {
          return json(409, { code: "SMS_SENDER_NOT_READY", error: "Your text list is ready to grow. Sending will open after your business sender is verified." });
        }
        if (isReviewRequest || !["restock", "ordering", "offers"].includes(body.campaign_type))
          return json(400, { error: "Choose restock alerts, ordering reminders, or offers for this audience." });
        campaignType = body.campaign_type;
        locationId = body.location_id == null || body.location_id === "" ? null : body.location_id;
        if ((locationId !== null && (typeof locationId !== "string" || !UUID_RE.test(locationId)))
          || (campaignType !== "restock" && locationId !== null))
          return json(400, { error: "Choose a valid location audience." });
        if (campaignType === "restock" && body.confirmed_restock !== true)
          return json(400, { error: "Confirm the selected locations have been restocked before sending." });
        const result = await admin.rpc("get_profile_location_sms_recipients", {
          p_profile_id: profileId, p_campaign_type: campaignType, p_location_id: locationId,
        });
        if (result.error) return json(result.error.code === "22023" ? 400 : 503, { error: "This text audience is unavailable. Check the selected location." });
        recipients = result.data || [];
        sendFromNumber = platformProgram ? TWILIO_FROM_NUMBER : program.sender_number;
        senderName = platformProgram ? `TapAway • ${program.brand_name}` : program.brand_name;
      } else {
        if (body.campaign_type === "offers")
          return json(400, { error: "The offers audience is not set up for this business." });
        const result = await admin.from("personal_email_captures").select("phone")
          .eq("profile_id", profileId).eq("sms_opt_in", true).eq(consentColumn, true).not("phone", "is", null);
        if (result.error) return json(500, { error: "Failed to load recipients" });
        recipients = result.data || [];
      }

      recipientTable = "personal_email_captures";
      recipientOwnerColumn = "profile_id";
      collectContactVariants(recipients ?? []);
      phones = Array.from(
        new Set(
          (recipients ?? [])
            .map((r: any) => (typeof r.phone === "string" ? normalizePhone(r.phone) : ""))
            .filter((p: string) => /^\+\d{7,15}$/.test(p)),
        ),
      );

      if (!managedProgram) senderName =
        (profile.full_name && String(profile.full_name).trim()) ||
        (profile.contact_name && String(profile.contact_name).trim()) ||
        (profile.username ? `@${profile.username}` : "TapAway");

      campaignTable = "sms_campaigns";
      campaignRow = {
        profile_id: profileId,
        user_id: userId,
        message,
        recipient_count: phones.length,
        ...(managedProgram ? { campaign_type: campaignType, location_id: locationId } : {}),
      };
    } else {
      // ---- Restaurant flow ----
      const { data: restaurant, error: rErr } = await admin
        .from("restaurants")
        .select("id, owner_id, restaurant_name, subscription_status, payment_state, stripe_subscription_id, trial_ends_at, created_at, is_approved")
        .eq("id", restaurantId)
        .maybeSingle();
      if (rErr) return json(500, { error: "Restaurant lookup failed" });
      if (!restaurant) return json(404, { error: "Restaurant not found" });
      if (restaurant.owner_id !== userId && !isAdmin) return json(403, { error: "Forbidden" });
      if (!isAdmin) {
        const { data: active, error: accessError } = await admin.rpc("restaurant_is_active", { _restaurant_id: restaurantId });
        if (accessError) return json(503, { error: "Messaging access is temporarily unavailable." });
        if (active !== true) return json(403, { error: "Your messaging tools need an active plan. Open Billing or contact TapAway." });
      }

      const { data: recipients, error: recErr } = await admin
        .from("restaurant_sms_subscribers")
        .select("phone")
        .eq("restaurant_id", restaurantId)
        .eq("sms_opt_in", true)
        .eq(consentColumn, true)
        .not("phone", "is", null);
      if (recErr) return json(500, { error: "Failed to load recipients" });

      recipientTable = "restaurant_sms_subscribers";
      recipientOwnerColumn = "restaurant_id";
      collectContactVariants(recipients ?? []);
      phones = Array.from(
        new Set(
          (recipients ?? [])
            .map((r: any) => (typeof r.phone === "string" ? normalizePhone(r.phone) : ""))
            .filter((p: string) => /^\+\d{7,15}$/.test(p)),
        ),
      );

      senderName =
        (restaurant.restaurant_name && String(restaurant.restaurant_name).trim()) || "TapAway";

      campaignTable = "restaurant_sms_campaigns";
      campaignRow = {
        restaurant_id: restaurantId,
        user_id: userId,
        message,
        recipient_count: phones.length,
      };
    }

    if (!LOVABLE_API_KEY || !TWILIO_API_KEY || !sendFromNumber)
      return json(503, { error: "Messaging connection is not ready. Please contact TapAway." });

    // Applies to legacy restaurant/profile campaigns and managed hub updates.
    // Approved dedicated merchant senders remain independent of this cutover.
    if (!legacySharedSmsAllowed() && TWILIO_FROM_NUMBER
      && normalizePhone(sendFromNumber) === normalizePhone(TWILIO_FROM_NUMBER))
      return json(409, { code: "PLATFORM_SMS_ONLY", error: PLATFORM_SMS_ONLY_REASON });

    // ---- Review-request dedup: one SMS per phone number per business, ever.
    // Check the send log BEFORE sending; numbers already texted a review
    // request are silently skipped and never re-texted.
    let eligiblePhones = phones;
    let skippedDuplicates = 0;
    // Hashes are used for the existing review-request history lookup.
    let phoneHashes: Array<{ phone: string; hash: string }> = [];
    const ownerCol = profileId ? "profile_id" : "restaurant_id";
    const ownerId = profileId || restaurantId;

    if (isReviewRequest && phones.length > 0) {
      phoneHashes = await Promise.all(
        phones.map(async (p) => ({ phone: p, hash: await hashPhone(normalizePhone(p)) })),
      );
      const { data: prior, error: priorErr } = await admin
        .from("review_request_sends")
        .select("phone_hash")
        .eq(ownerCol, ownerId)
        .in(
          "phone_hash",
          phoneHashes.map((h) => h.hash),
        );
      if (priorErr) {
        console.error("review-request dedup lookup failed", priorErr);
        // Fail closed: never risk re-texting someone because a lookup errored.
        return json(500, { error: "Failed to check review-request history" });
      }
      const seen = new Set((prior ?? []).map((r: any) => String(r.phone_hash)));
      const eligible = phoneHashes.filter((h) => !seen.has(h.hash));
      skippedDuplicates = phoneHashes.length - eligible.length;
      eligiblePhones = eligible.map((h) => h.phone);
      phoneHashes = eligible;
    }

    if (phones.length === 0) {
      return json(200, { recipient_count: 0, success_count: 0, failure_count: 0 });
    }

    // Everyone already got a review request: nothing to do, and no campaign
    // row (Recent campaigns shouldn't show sends that never went out).
    if (isReviewRequest && eligiblePhones.length === 0) {
      return json(200, {
        recipient_count: phones.length,
        success_count: 0,
        failure_count: 0,
        skipped_duplicates: skippedDuplicates,
        review_request: true,
      });
    }

    if (await takeQuota(req, "sms-campaign-account", 3, userId) < 0) return json(429, { error: "Today's campaign limit is reached. You can send again tomorrow." });
    if (eligiblePhones.length > 500) return json(400, { error: "This audience is larger than 500 recipients. Contact TapAway to arrange a larger campaign." });
    const fullMessage = `${senderName}: ${message}${STOP_SUFFIX}`;

    // For review requests, the campaign logs the sends actually attempted
    // (eligible phones), not the duplicates that were skipped.
    if (isReviewRequest) {
      campaignRow = { ...campaignRow, recipient_count: eligiblePhones.length };
    }

    const { data: campaign, error: campErr } = await admin
      .from(campaignTable)
      .insert(campaignRow)
      .select("id")
      .single();
    if (campErr || !campaign) {
      console.error("campaign insert failed", campErr);
      return json(500, { error: "Failed to log campaign" });
    }

    // ---- Send via Twilio gateway, batched ----
    const BATCH = 10;
    let success = 0;
    let failure = 0;
    let skippedOptOuts = 0;

    for (let i = 0; i < eligiblePhones.length; i += BATCH) {
      const batch = eligiblePhones.slice(i, i + BATCH);
      const results = await Promise.all(
        batch.map(async (to) => {
          let reserved = false;
          const phoneHash = isReviewRequest ? await hashPhone(normalizePhone(to)) : null;
          try {
            // Consent can be revoked after the initial audience snapshot. Recheck
            // the same program immediately before each individual provider send.
            if (managedProgram) {
              const { data: allowed, error: consentError } = await admin.rpc("profile_location_sms_recipient_allowed", {
                p_profile_id: profileId, p_phone: to, p_campaign_type: campaignType, p_location_id: locationId, p_sender_number: sendFromNumber,
              });
              if (consentError) throw new Error("Consent lookup unavailable");
              if (allowed !== true) { skippedOptOuts++; return null; }
            } else {
              const { data: currentConsent, error: consentError } = await admin.from(recipientTable)
                .select("phone").eq(recipientOwnerColumn, ownerId).eq("sms_opt_in", true)
                .eq(consentColumn, true).in("phone", contactVariants.get(to) || []).limit(1);
              if (consentError) throw new Error("Consent lookup unavailable");
              if (!currentConsent?.length) return null;
            }
            if (await takeQuota(req, "sms-recipient-account", 500, userId) < 0 || await takeQuota(req, "sms-recipient-global", 2000, "all-accounts") < 0) return false;
            // Reserve BEFORE sending: a unique business/phone constraint prevents
            // concurrent requests from texting the same review request twice.
            if (phoneHash) {
              const claim = await admin.from("review_request_sends").insert({ [ownerCol]: ownerId, phone_hash: phoneHash, sent_via: "send-mass-sms", campaign_id: campaign.id });
              if (claim.error?.code === "23505") { skippedDuplicates++; return null; }
              if (claim.error) throw claim.error;
              reserved = true;
            }
            const res = await fetch(`${TWILIO_GATEWAY}/Messages.json`, {
              method: "POST",
              signal: AbortSignal.timeout(10000),
              headers: {
                Authorization: `Bearer ${LOVABLE_API_KEY}`,
                "X-Connection-Api-Key": TWILIO_API_KEY,
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: new URLSearchParams({
                To: to,
                From: sendFromNumber,
                Body: fullMessage,
              }),
            });
            if (!res.ok) {
              if (platformProgram) {
                const provider = await res.json().catch(() => null);
                if (Number(provider?.code) === 21610) await admin.rpc("set_profile_platform_sms_stop", { p_phone: to, p_stop: true });
              }
              // A definitive rejection can be retried. A timeout stays reserved:
              // the provider may already have accepted it before the connection failed.
              if (reserved && res.status >= 400 && res.status < 500) await admin.from("review_request_sends").delete().eq(ownerCol, ownerId).eq("phone_hash", phoneHash).eq("campaign_id", campaign.id);
              console.error(`Twilio rejected a campaign message [${res.status}]`);
              return false;
            }
            return true;
          } catch (e) {
            console.error("Twilio campaign message could not be delivered");
            return false;
          }
        }),
      );
      batch.forEach((to, idx) => {
        const ok = results[idx];
        if (ok === null) return;
        ok ? success++ : failure++;
      });
    }

    await admin
      .from(campaignTable)
      .update({ success_count: success, failure_count: failure, ...(managedProgram ? { recipient_count: success + failure } : {}) })
      .eq("id", campaign.id);

    return json(200, {
      recipient_count: managedProgram ? success + failure : eligiblePhones.length,
      success_count: success,
      failure_count: failure,
      ...(managedProgram ? { skipped_opt_outs: skippedOptOuts } : {}),
      ...(isReviewRequest ? { skipped_duplicates: skippedDuplicates, review_request: true } : {}),
    });
  } catch (err) {
    console.error("send-mass-sms unexpected error", err);
    return json(500, { error: "Messaging is temporarily unavailable. Please try again." });
  }
});

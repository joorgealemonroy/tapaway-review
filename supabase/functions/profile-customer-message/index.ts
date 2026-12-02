import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7";
import { admin, userFromRequest } from "../_shared/paymentFirst.ts";
import { accessCors, accessJson, readAccessBody } from "../_shared/accountAccess.ts";
import { takeQuota } from "../_shared/storefrontRateLimit.ts";
import { deliverHubReplyEmail, readHubReplyEmailStatus } from "../_shared/hubEmail.ts";
import { deliverProfileHubNotification } from "../_shared/hubNotification.ts";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const failure = (error: string, status = 400) => accessJson({ error }, status);
serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: accessCors });
  if (req.method !== "POST") return failure("Method not allowed", 405);
  const user = await userFromRequest(req);
  if (!user) return failure("Sign in to reply to customers.", 401);
  let reservedId: string | null = null;
  const db = admin();
  try {
    const body = await readAccessBody(req);
    if (![body.profileId, body.threadId, body.requestId].every(value => typeof value === "string" && UUID.test(value))
      || typeof body.message !== "string" || !body.message.trim() || Array.from(body.message.trim()).length > 600) return failure("Enter a message of 1 to 600 characters.");
    if (await takeQuota(req, "customer-reply-user", 250, user.id) < 0) return failure("Please wait before sending more messages.", 429);
    const scoped = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization")! } }, auth: { persistSession: false },
    });
    const reservation = await scoped.rpc("reserve_profile_customer_reply", {
      p_profile_id: body.profileId, p_thread_id: body.threadId, p_request_id: body.requestId, p_body: body.message.trim(),
    });
    if (reservation.error) {
      const code = reservation.error.code;
      const safe = ["Business texting setup is pending.", "This customer has not allowed contact or has opted out.", "Daily conversation limit reached.", "Message already submitted."];
      return failure(safe.includes(reservation.error.message) ? reservation.error.message : "This conversation is unavailable.", code === "42501" ? 403 : code === "P0001" ? 429 : 400);
    }
    const value = reservation.data;
    if (!value?.id) return failure("Your message could not be prepared.", 503);
    if (value.channel === "hub") {
      const [notificationStatus, emailNotificationStatus] = value.created ? await Promise.all([
        deliverProfileHubNotification(db, value.id).catch(() => "unconfirmed"),
        deliverHubReplyEmail(db, body.profileId as string, value.id).catch(() => "unconfirmed"),
      ]) : [value.notificationStatus || "unconfirmed", await readHubReplyEmailStatus(db, value.id).catch(() => "unconfirmed")];
      return accessJson({ success: true, channel: "hub", id: value.id, status: "sent",
        notificationStatus, ...(emailNotificationStatus ? { emailNotificationStatus } : {}), duplicate: !value.created });
    }
    if (!Deno.env.get("LOVABLE_API_KEY") || !Deno.env.get("TWILIO_API_KEY") || !Deno.env.get("TWILIO_AUTH_TOKEN")) {
      if (value.created) await db.from("profile_customer_messages").update({ status: "failed" }).eq("id", value.id).eq("status", "pending");
      return failure("Business texting setup is pending.", 503);
    }
    if (!value.created) return accessJson({ success: true, id: value.id, status: value.status, duplicate: true });
    reservedId = value.id;
    const allowed = await db.rpc("profile_customer_send_allowed", { p_message_id: value.id, p_sender_number: value.from });
    if (allowed.error || allowed.data !== true || value.from === Deno.env.get("TWILIO_FROM_NUMBER")) {
      await db.from("profile_customer_messages").update({ status: "failed" }).eq("id", value.id).eq("status", "pending");
      return failure("Sending is unavailable. Check the business number and customer permission.", 409);
    }
    const response = await fetch("https://connector-gateway.lovable.dev/twilio/Messages.json", {
      method: "POST", signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "X-Connection-Api-Key": Deno.env.get("TWILIO_API_KEY")!, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ From: value.from, To: value.to, Body: value.body,
        StatusCallback: Deno.env.get("TWILIO_WEBHOOK_URL") || `${Deno.env.get("SUPABASE_URL")}/functions/v1/twilio-webhook` }),
    });
    const receipt = await response.json().catch(() => null);
    if (!response.ok || !/^SM[0-9a-fA-F]{32}$/.test(receipt?.sid || "")) {
      const status = response.status >= 400 && response.status < 500 ? "failed" : "unconfirmed";
      await db.from("profile_customer_messages").update({ status }).eq("id", value.id).eq("status", "pending");
      if (Number(receipt?.code) === 21610) {
        await db.rpc("receive_profile_customer_message", { p_sender_number: value.from, p_phone: value.to, p_sid: "", p_body: "", p_event: "stop" });
        await db.rpc("revoke_profile_location_sms", { p_sender_number: value.from, p_phone: value.to });
      }
      return accessJson({ success: true, id: value.id, status });
    }
    const update = await db.from("profile_customer_messages").update({ status: "accepted", provider_sid: receipt.sid }).eq("id", value.id).eq("status", "pending");
    return accessJson({ success: true, id: value.id, status: update.error ? "unconfirmed" : "accepted" });
  } catch {
    if (reservedId) {
      await db.from("profile_customer_messages").update({ status: "unconfirmed" }).eq("id", reservedId).eq("status", "pending");
      return accessJson({ success: true, id: reservedId, status: "unconfirmed" });
    }
    return failure("Your message could not be prepared. Please try again.", 503);
  }
});

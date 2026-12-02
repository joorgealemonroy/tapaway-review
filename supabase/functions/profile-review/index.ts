import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { admin } from "../_shared/paymentFirst.ts";
import { accessCors, accessJson, readAccessBody, secureOtpCode } from "../_shared/accountAccess.ts";
import { hashValue, takeQuota } from "../_shared/storefrontRateLimit.ts";

import { emailSubmissionStatus, hubEmailReady, replyAlertMailbox, sendHubEmailCode } from "../_shared/hubEmail.ts";
import { hubNotificationSender } from "../_shared/hubNotification.ts";
import { isUsReviewPhone, verifyCredentials, startManagedVerification, checkManagedVerification } from "../_shared/reviewVerify.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[a-f0-9]{64}$/;
const GATEWAY = "https://connector-gateway.lovable.dev/twilio/Messages.json";
const failure = (code: string, error: string, status: number) => accessJson({ code, error }, status);
const userAgent = (req: Request) => (req.headers.get("user-agent") || "").slice(0, 500) || null;

export function normalizeReviewPhone(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40 || !/^[+\d\s().-]+$/.test(value.trim())) return null;
  const raw = value.trim();
  const digits = raw.replace(/\D/g, "");
  const phone = raw.startsWith("+") ? `+${digits}` : digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith("1") ? `+${digits}` : "";
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

function otpSender() {
  // The explicitly enabled global TapAway sender owns this OTP suppression namespace.
  // Dedicated merchant senders must never be used as a fallback for verification.
  const from = Deno.env.get("TWILIO_FROM_NUMBER") || "";
  return Deno.env.get("REVIEW_OTP_ENABLED") === "true" && /^\+[1-9]\d{7,14}$/.test(from)
    && Deno.env.get("LOVABLE_API_KEY") && Deno.env.get("TWILIO_API_KEY") && Deno.env.get("TWILIO_AUTH_TOKEN") ? from : null;
}

async function keyedHash(value: string) {
  const secret = Deno.env.get("REVIEW_OTP_SECRET") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret) throw new Error("Verification secret unavailable");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const result = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(result), value => value.toString(16).padStart(2, "0")).join("");
}

function databaseFailure(error: { code?: string; message?: string }) {
  if (error.code === "28000") return failure("SESSION_EXPIRED", "Verify your phone again to manage your review.", 401);
  if (error.code === "22023" && error.message === "Reply alerts are unavailable for this conversation.") return failure("REPLY_ALERTS_UNAVAILABLE", error.message, 400);
  if (error.code === "42501" && error.message === "Email alerts unavailable.") return failure("EMAIL_ALERTS_UNAVAILABLE", "Email reply alerts are unavailable for this hub.", 403);
  if (error.code === "P0001") return failure("RATE_LIMITED", "Please wait before trying again.", 429);
  if (error.message === "Reviews are unavailable for this hub.") return failure("REVIEWS_UNAVAILABLE", error.message, 404);
  if (error.message === "Verification texts are unavailable for this number.") return failure("OTP_SUPPRESSED", "Verification texts are unavailable for this number. Contact TapAway for help.", 400);
  const allowed = ["Turn off the current email alert first.", "Conversation is closed.", "Check your phone number and verification consent.", "Choose 1 to 5 stars and keep feedback to 600 characters.", "Refresh the review form before trying again."];
  if (error.code === "22023") return failure("INVALID_REQUEST", allowed.includes(error.message || "") ? error.message! : "Please check your details and try again.", 400);
  return failure("SAVE_UNAVAILABLE", "We couldn’t complete this request. Please try again.", 503);
}

serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers: accessCors });
  if (req.method !== "POST") return failure("METHOD_NOT_ALLOWED", "Method not allowed", 405);
  let body: Record<string, unknown>;
  try { body = await readAccessBody(req); } catch { return failure("INVALID_REQUEST", "Please check your details and try again.", 400); }
  const profileId = typeof body.profileId === "string" && UUID.test(body.profileId) ? body.profileId : "";
  if (!profileId || !["config", "request_code", "verify_code", "session", "save", "conversation", "send_message", "message_preferences", "close_conversation", "request_email_alerts", "confirm_email_alerts", "disable_email_alerts"].includes(String(body.action))) return failure("INVALID_REQUEST", "This review request is invalid.", 400);
  const db = admin();
  try {
    // Selection is trusted per-hub configuration. A database error must never switch a hub to a different sender.
    const needsProvider = ["config", "request_code", "save", "send_message", "message_preferences"].includes(String(body.action));
    const settings = needsProvider ? await db.rpc("get_profile_review_delivery_settings", { p_profile_id: profileId }) : { data: null, error: null };
    if (settings.error) return databaseFailure(settings.error);
    const verify = settings.data?.verify;
    const managed = !!verify;
    const configuredVerify = verify ? verifyCredentials(verify.accountSid, verify.serviceSid) : null;
    const alertDisclosure = settings.data?.replyAlertConsentText;
    const separateAlertPreference = typeof alertDisclosure === "string" && alertDisclosure.length > 0;
    const hubOnlyContact = managed || separateAlertPreference;
    if (body.action === "config") {
      const { data, error } = await db.rpc("get_profile_review_config", { p_profile_id: profileId });
      if (error || !data) return failure("VERIFICATION_UNAVAILABLE", "Reviews are temporarily unavailable.", 503);
      const shared = Deno.env.get("TWILIO_FROM_NUMBER");
      const transportReady = !!(Deno.env.get("LOVABLE_API_KEY") && Deno.env.get("TWILIO_API_KEY") && Deno.env.get("TWILIO_AUTH_TOKEN"));
      if (data.contact && (!transportReady || data.contact.senderNumber === shared)) {
        data.contact.smsAvailable = false; data.contact.senderNumber = null;
      }
      if (hubOnlyContact && data.contact?.channel === "hub") {
        data.contact.consentVersion = 3;
        data.contact.consentText = `I allow ${data.contact.brandName} to reply to this review in my private TapAway inbox. I can close the conversation at any time. This choice is optional and applies only to messages in this hub.`;
      }
      if (separateAlertPreference && data.contact?.channel === "hub") {
        data.replyAlerts = { consentVersion: 4, consentText: alertDisclosure, deliveryAvailable: !!hubNotificationSender() };
      }
      if (settings.data?.emailReplyAlerts === true && data.contact?.channel === "hub") {
        data.emailReplyAlerts = { available: hubEmailReady(), consentVersion: 1 };
      }
      return accessJson({ ...data, verificationProvider: managed ? "twilio_verify" : "tapaway",
        verificationAvailable: data.enabled === true && (managed ? !!configuredVerify && data.contact?.channel === "hub" : !!otpSender()) });
    }

    if (body.action === "request_code") {
      const phone = normalizeReviewPhone(body.phone);
      if (!phone || body.otpConsent !== true || ![1, 2].includes(Number(body.otpConsentVersion))) return failure("INVALID_REQUEST", "Enter your phone number and review the verification notice.", 400);
      if (managed && (!isUsReviewPhone(phone) || body.otpConsentVersion !== 2))
        return failure("INVALID_REQUEST", "Enter a US mobile number and accept the verification notice.", 400);
      const from = managed ? null : otpSender();
      const credentials = configuredVerify;
      if (!credentials && !from) return failure("VERIFICATION_UNAVAILABLE", "Phone verification is being prepared. Please try again later.", 503);
      const hour = Math.floor(Date.now() / 3600000);
      if (await takeQuota(req, `review-otp-network-hour:${hour}`, 20) < 0
        || await takeQuota(req, "review-otp-network-day", 100) < 0
        || await takeQuota(req, "review-otp-global", 500, "all") < 0) return failure("RATE_LIMITED", "Please wait before requesting another code.", 429);
      const challengeId = crypto.randomUUID();
      // Managed challenges start with an unguessable placeholder. Twilio generates the actual SMS code.
      const code = managed ? crypto.randomUUID() : secureOtpCode();
      const codeHash = await keyedHash(`review-code:${profileId}:${challengeId}:${code}`);
      const { error } = await db.rpc("create_profile_review_challenge", {
        p_profile_id: profileId, p_phone: phone, p_challenge_id: challengeId, p_code_hash: codeHash,
        p_otp_consent: true, p_otp_consent_version: body.otpConsentVersion, p_user_agent: userAgent(req),
      });
      if (error) return databaseFailure(error);
      // A signed STOP can arrive after code creation. Recheck before the provider call.
      const allowed = await db.rpc("profile_review_otp_allowed", { p_phone: phone });
      if (allowed.error || allowed.data !== true) return failure("OTP_SUPPRESSED", "Verification texts are unavailable for this number. Contact TapAway for help.", 400);
      let sent;
      if (credentials) {
        const verification = await startManagedVerification(credentials, phone);
        if ("limited" in verification) return failure("RATE_LIMITED", "Please wait before requesting another code.", 429);
        if (!("sid" in verification)) return failure("VERIFICATION_UNAVAILABLE", "We couldn’t send your code. Please try again later.", 503);
        sent = await db.rpc("mark_managed_review_code_sent", {
          p_profile_id: profileId, p_challenge_id: challengeId, p_service_sid: credentials.serviceSid, p_account_sid: credentials.accountSid, p_verify_sid: verification.sid,
        });
      } else {
        const response = await fetch(GATEWAY, {
          method: "POST", signal: AbortSignal.timeout(10000),
          headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "X-Connection-Api-Key": Deno.env.get("TWILIO_API_KEY")!, "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ From: from!, To: phone,
            Body: `TapAway: Your verification code is ${code}. Expires in 10 minutes. Do not share it. Reply STOP to unsubscribe. Help: tap@tapaway.co`,
          }),
        });
        const receipt = await response.json().catch(() => null);
        if (!response.ok || typeof receipt?.sid !== "string" || !/^SM[a-zA-Z0-9]+$/.test(receipt.sid)) {
          if (Number(receipt?.code) === 21610) await db.rpc("set_profile_platform_sms_stop", { p_phone: phone, p_stop: true });
          return failure("VERIFICATION_UNAVAILABLE", "We couldn’t send your code. Please try again later.", 503);
        }
        sent = await db.rpc("mark_profile_review_code_sent", { p_profile_id: profileId, p_challenge_id: challengeId });
      }
      if (sent.error || sent.data !== true) return failure("VERIFICATION_UNAVAILABLE", "We couldn’t confirm your code request. Please try again later.", 503);
      return accessJson({ success: true, challengeId, maskedPhone: `••• ••• ${phone.slice(-4)}`, expiresIn: 600, retryAfter: 60 });
    }

    if (body.action === "verify_code") {
      const challengeId = typeof body.challengeId === "string" && UUID.test(body.challengeId) ? body.challengeId : "";
      const verificationId = typeof body.verificationId === "string" && UUID.test(body.verificationId) ? body.verificationId : "";
      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (!challengeId || !verificationId || !/^\d{6}$/.test(code)) return failure("OTP_INVALID", "Enter the six-digit code from your text.", 400);
      if (await takeQuota(req, "review-verify-network", 100) < 0 || await takeQuota(req, "review-verify-challenge", 15, challengeId) < 0) return failure("RATE_LIMITED", "Please wait before trying again.", 429);
      // A retry of the same explicit verification action gets the same capability;
      // a different action cannot reuse a consumed code. Only its hash is stored.
      const token = await keyedHash(`review-session:${profileId}:${challengeId}:${verificationId}`);
      const check = {
        p_profile_id: profileId, p_challenge_id: challengeId,
        p_code_hash: await keyedHash(`review-code:${profileId}:${challengeId}:${code}`),
        p_verification_id: verificationId, p_token_hash: await hashValue(token),
      };
      let { data, error } = await db.rpc("prepare_profile_review_code_check", check);
      if (error) return databaseFailure(error);
      if (data?.verifySid) {
        // Look up the bound service from the stored challenge so in-flight checks survive cutover.
        const credentials = verifyCredentials(data.accountSid, data.serviceSid);
        if (!credentials) return failure("VERIFICATION_UNAVAILABLE", "Verification is temporarily unavailable.", 503);
        const checked = await checkManagedVerification(credentials, data.verifySid, data.phone, code);
        if (checked === "limited") return failure("RATE_LIMITED", "Please wait before trying again.", 429);
        if (checked === "unavailable") return failure("VERIFICATION_UNAVAILABLE", "Verification is temporarily unavailable.", 503);
        if (checked === "invalid") data = null;
        else {
          ({ data, error } = await db.rpc("complete_managed_review_code", { ...check, p_verify_sid: data.verifySid }));
          if (error) return databaseFailure(error);
        }
      }
      if (!data) return failure("OTP_INVALID", "That code is incorrect or expired. Check your text or request a new code.", 400);
      return accessJson({ success: true, token, ...data });
    }

    if (typeof body.token !== "string" || !TOKEN.test(body.token)) return failure("SESSION_EXPIRED", "Verify your phone again to manage your review.", 401);
    const tokenHash = await hashValue(body.token);
    if (await takeQuota(req, "review-session-network", 300) < 0) return failure("RATE_LIMITED", "Please wait before trying again.", 429);
    if (body.action === "request_email_alerts") {
      const email = replyAlertMailbox(body.email);
      const id = body.requestId;
      if (!email || typeof id !== "string" || !UUID.test(id) || body.consent !== true || body.emailConsentVersion !== 1)
        return failure("INVALID_REQUEST", "Enter one email address and choose to receive reply emails.", 400);
      if (!hubEmailReady()) return failure("EMAIL_ALERTS_UNAVAILABLE", "Email alerts are temporarily unavailable.", 503);
      const code = secureOtpCode();
      const codeHash = await keyedHash(`hub-email-code:${profileId}:${id}:${code}`);
      const { data, error } = await db.rpc("request_profile_hub_email_code", {
        p_profile_id: profileId, p_token_hash: tokenHash, p_challenge_id: id, p_email: email, p_code_hash: codeHash,
      });
      if (error) return databaseFailure(error);
      if (!data?.emailAlerts) return failure("EMAIL_ALERTS_UNAVAILABLE", "Email alerts are temporarily unavailable.", 503);
      if (data.send) {
        // Only a valid verified conversation reaches the cross-recipient provider budget.
        const invalidate = () => db.rpc("fail_profile_hub_email_code", { p_profile_id: profileId, p_challenge_id: id });
        if (await takeQuota(req, "hub-email-confirm-network", 30) < 0 || await takeQuota(req, "hub-email-confirm-budget", 500, "all") < 0) {
          await invalidate();
          return failure("RATE_LIMITED", "Please wait before requesting another email.", 429);
        }
        const receipt = emailSubmissionStatus(await sendHubEmailCode(profileId, id, email, code));
        if (receipt === "failed") {
          await invalidate();
          return failure("EMAIL_ALERTS_UNAVAILABLE", "We couldn’t send your code. Check the address and try again.", 503);
        }
        if (receipt === "unconfirmed")
          return failure("EMAIL_SEND_UNCONFIRMED", "Check your inbox. If the code doesn’t arrive, request another in a minute.", 503);
      }
      return accessJson({ success: true, emailAlerts: data.emailAlerts });
    }

    if (body.action === "confirm_email_alerts") {
      const id = body.challengeId;
      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (typeof id !== "string" || !UUID.test(id) || !/^\d{6}$/.test(code)) return failure("EMAIL_CODE_INVALID", "Enter the six-digit code from your email.", 400);
      const { data, error } = await db.rpc("confirm_profile_hub_email_code", {
        p_profile_id: profileId, p_token_hash: tokenHash, p_challenge_id: id,
        p_code_hash: await keyedHash(`hub-email-code:${profileId}:${id}:${code}`),
      });
      if (error) return databaseFailure(error);
      if (!data?.success) return failure("EMAIL_CODE_INVALID", "That code is incorrect or expired. Check your email or request a new code.", 400);
      return accessJson({ success: true, emailAlerts: data.emailAlerts });
    }

    if (body.action === "disable_email_alerts") {
      if (typeof body.requestId !== "string" || !UUID.test(body.requestId)) return failure("INVALID_REQUEST", "Refresh your conversation and try again.", 400);
      const { data, error } = await db.rpc("disable_profile_hub_email", {
        p_profile_id: profileId, p_token_hash: tokenHash, p_request_id: body.requestId,
      });
      if (error) return databaseFailure(error);
      return data?.success ? accessJson({ success: true, emailAlerts: data.emailAlerts })
        : failure("SAVE_UNAVAILABLE", "We couldn’t save your email preference. Please try again.", 503);
    }
    if (body.action === "session") {
      const { data, error } = await db.rpc("get_profile_review_session", { p_profile_id: profileId, p_token_hash: tokenHash });
      if (error) return databaseFailure(error);
      if (!data) return failure("SESSION_EXPIRED", "Verify your phone again to manage your review.", 401);
      return accessJson({ success: true, ...data });
    }

    if (["conversation", "send_message", "message_preferences", "close_conversation"].includes(String(body.action))) {
      if (body.action !== "conversation" && (typeof body.requestId !== "string" || !UUID.test(body.requestId))) return failure("INVALID_REQUEST", "Please refresh the conversation.", 400);
      if (body.action === "send_message" || body.action === "message_preferences") {
        // Version 4 requires an explicit customer preference action. Sending a message
        // or opting into review follow-up never changes this separate preference.
        const independentChoice = body.action === "message_preferences" && body.notificationVersion === 4 && separateAlertPreference;
        const existingChoice = hubOnlyContact ? body.notificationVersion === 3 && body.notificationConsent === false : body.notificationVersion === 2;
        if (typeof body.notificationConsent !== "boolean" || !(independentChoice || existingChoice)) {
          return failure("INVALID_REQUEST", "Please check your reply alert preference.", 400);
        }
      }
      if (body.action === "send_message" && (typeof body.message !== "string" || !body.message.trim() || Array.from(body.message.trim()).length > 600)) return failure("INVALID_REQUEST", "Enter a message of 1 to 600 characters.", 400);
      const { data, error } = await db.rpc("profile_hub_customer_action", { p_profile_id: profileId, p_token_hash: tokenHash,
        p_action: body.action, p_body: typeof body.message === "string" ? body.message.trim() : null,
        p_request_id: typeof body.requestId === "string" ? body.requestId : null,
        p_notify: typeof body.notificationConsent === "boolean" ? body.notificationConsent : null,
        p_consent_version: [2, 3, 4].includes(Number(body.notificationVersion)) ? Number(body.notificationVersion) : null, p_user_agent: userAgent(req) });
      if (error) return databaseFailure(error);
      return data?.success ? accessJson(data) : failure("SAVE_UNAVAILABLE", "Your conversation couldn’t load. Please try again.", 503);
    }

    const comment = body.comment == null ? null : typeof body.comment === "string" ? body.comment.trim() : undefined;
    if (!Number.isInteger(body.rating) || Number(body.rating) < 1 || Number(body.rating) > 5 || comment === undefined || (comment !== null && Array.from(comment).length > 600)
      || typeof body.submissionId !== "string" || !UUID.test(body.submissionId)
      || (body.marketingConsent !== true && body.marketingConsent !== false)) return failure("INVALID_REQUEST", "Choose 1 to 5 stars and keep feedback to 600 characters.", 400);
    const consentVersion = Number.isInteger(body.consentVersion) && Number(body.consentVersion) > 0 ? Number(body.consentVersion) : null;
    if (body.contactConsent !== undefined && typeof body.contactConsent !== "boolean") return failure("INVALID_REQUEST", "Please check your contact preference.", 400);
    if ((hubOnlyContact && typeof body.contactConsent === "boolean" && body.contactVersion !== 3) || (!hubOnlyContact && body.contactConsent === true && ![1, 2].includes(Number(body.contactVersion)))) return failure("INVALID_REQUEST", "Refresh the review form before trying again.", 400);
    const contactConsent = typeof body.contactConsent === "boolean" ? body.contactConsent : null;
    const requestHash = await hashValue(JSON.stringify([profileId, body.rating, comment || null, body.marketingConsent, consentVersion, contactConsent, body.contactVersion ?? null]));
    const { data, error } = await db.rpc("save_verified_profile_review_with_contact", {
      p_profile_id: profileId, p_token_hash: tokenHash, p_rating: body.rating, p_comment: comment || null,
      p_submission_id: body.submissionId, p_request_hash: requestHash,
      p_marketing_consent: body.marketingConsent === true, p_consent_version: consentVersion, p_user_agent: userAgent(req),
      p_contact_consent: contactConsent, p_contact_version: [1, 2, 3].includes(Number(body.contactVersion)) ? Number(body.contactVersion) : null,
    });
    if (error) return databaseFailure(error);
    if (!data?.review) return failure("SAVE_UNAVAILABLE", "We couldn’t confirm your review. Please try again.", 503);
    return accessJson({ success: true, ...data });
  } catch {
    // Never log a phone, code, bearer token, or submitted feedback.
    return failure("SAVE_UNAVAILABLE", "We couldn’t complete this request. Please try again.", 503);
  }
});

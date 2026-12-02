import { normalizedEmail } from "./accountAccess.ts";
import { sendTemplatedEmail, type SendEmailResult } from "./email.ts";

/** These alerts use one confirmed mailbox per private conversation. */
export function replyAlertMailbox(raw: unknown): string {
  const email = normalizedEmail(raw);
  return /[\x00-\x20\x7f<>,;:"\\()]/.test(email) ? "" : email;
}

export function hubEmailReady(): boolean {
  return !!Deno.env.get("RESEND_API_KEY");
}

// An interrupted request may already have reached the provider.
export function emailSubmissionStatus(result: SendEmailResult): "accepted" | "failed" | "unconfirmed" {
  if (result.ok && result.resendId) return "accepted";
  if (result.httpStatus && result.httpStatus >= 400 && result.httpStatus < 500
    && result.httpStatus !== 408 && result.httpStatus !== 409) return "failed";
  return "unconfirmed";
}

export function sendHubEmailCode(profileId: string, challengeId: string, email: string, code: string) {
  return sendTemplatedEmail({ to: email, templateKey: "hub_email_confirmation", vars: { code },
    idempotencyKey: `hub-email-code:${challengeId}`, profileId });
}

export async function readHubReplyEmailStatus(db: any, messageId: string): Promise<string | null> {
  const { data, error } = await db.from("profile_hub_email_notifications").select("status,created_at")
    .eq("message_id", messageId).maybeSingle();
  if (error) return "unconfirmed";
  if (data?.status === "pending" && Date.parse(data.created_at) < Date.now() - 60_000) return "unconfirmed";
  return data?.status || null;
}

export async function deliverHubReplyEmail(db: any, profileId: string, messageId: string): Promise<string | null> {
  const args = { p_message_id: messageId };
  const { data: claim, error } = await db.rpc("claim_profile_hub_email_notification", args);
  if (error) return "unconfirmed";
  if (!claim?.claimed) return claim?.status || null;

  let status = "unconfirmed";
  const allowed = await db.rpc("profile_hub_email_notification_allowed", args);
  if (!allowed.error) {
    if (allowed.data !== true) {
      status = "suppressed";
    } else if (!hubEmailReady() || !replyAlertMailbox(claim.email)
      || typeof claim.username !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(claim.username)) {
      status = "failed";
    } else {
      // Only the public hub slug is in the link. The customer's verified phone session still guards access.
      const businessName = String(claim.brandName || "The business").replace(/[\r\n\t]/g, " ").slice(0, 80);
      const result = await sendTemplatedEmail({
        to: claim.email, profileId, templateKey: "hub_reply_notice",
        idempotencyKey: `hub-reply-email:${messageId}`,
        vars: { businessName, hubUrl: `https://tapaway.co/${encodeURIComponent(claim.username)}?messages=1` },
      });
      status = emailSubmissionStatus(result);
    }
  }
  const saved = await db.rpc("finish_profile_hub_email_notification", { ...args, p_status: status });
  return saved.error ? "unconfirmed" : status;
}

import { parsePhoneNumberFromString } from "npm:libphonenumber-js@1.13.17/max";

export function isUsReviewPhone(phone: string): boolean {
  const parsed = parsePhoneNumberFromString(phone);
  if (parsed?.country !== "US" || parsed.number !== phone) return false;
  // US mobile and geographic landline ranges share numbers. Twilio confirms SMS delivery.
  const type = parsed.getType();
  return type === "FIXED_LINE_OR_MOBILE" || type === "MOBILE";
}

export function verifyCredentials(accountSid: string, serviceSid: string) {
  const token = Deno.env.get("TWILIO_AUTH_TOKEN");
  if (!serviceSid || !/^VA[0-9a-f]{32}$/i.test(serviceSid) || !accountSid || !/^AC[0-9a-f]{32}$/i.test(accountSid) || !token) return null;
  return { serviceSid, accountSid, token };
}

type Credentials = NonNullable<ReturnType<typeof verifyCredentials>>;

async function verifyRequest(credentials: Credentials, resource: string, fields: Record<string,string>) {
  const response = await fetch(`https://verify.twilio.com/v2/Services/${credentials.serviceSid}/${resource}`, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Basic " + btoa(credentials.accountSid + ":" + credentials.token), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });
  return { response, receipt: await response.json().catch(() => null) };
}

export async function startManagedVerification(credentials: Credentials, phone: string) {
  const { response, receipt } = await verifyRequest(credentials, "Verifications", { To: phone, Channel: "sms" });
  if (response.status === 429) return { limited: true } as const;
  if (response.ok && receipt?.status === "pending" && receipt.channel === "sms" && receipt.to === phone &&
      receipt.service_sid === credentials.serviceSid && receipt.account_sid === credentials.accountSid &&
      typeof receipt.sid === "string" && /^VE[0-9a-f]{32}$/i.test(receipt.sid)) return { sid: receipt.sid as string } as const;
  return { unavailable: true } as const;
}

export async function checkManagedVerification(credentials: Credentials, verificationSid: string, phone: string, code: string) {
  const { response, receipt } = await verifyRequest(credentials, "VerificationCheck", { VerificationSid: verificationSid, Code: code });
  if (response.status === 404 || (response.ok && receipt?.status === "pending")) return "invalid";
  if (response.status === 429) return "limited";
  return response.ok && receipt?.status === "approved" && receipt.sid === verificationSid && receipt.to === phone &&
    receipt.service_sid === credentials.serviceSid && receipt.account_sid === credentials.accountSid && receipt.channel === "sms" ? "approved" : "unavailable";
}

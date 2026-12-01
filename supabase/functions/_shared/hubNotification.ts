/** Platform notification only: never includes private conversation text or bearer links. */
export function hubNotificationSender(): string | null {
  if (Deno.env.get("TAPAWAY_SMS_SENDER_MODE") !== "platform_only") return null;
  const from = Deno.env.get("TWILIO_FROM_NUMBER") || "";
  return Deno.env.get("HUB_REPLY_NOTIFICATIONS_ENABLED") === "true" && /^\+[1-9]\d{7,14}$/.test(from)
    && Deno.env.get("LOVABLE_API_KEY") && Deno.env.get("TWILIO_API_KEY") && Deno.env.get("TWILIO_AUTH_TOKEN") ? from : null;
}
export async function deliverProfileHubNotification(db: any, messageId: string): Promise<string> {
  const from = hubNotificationSender();
  const { data: claim, error } = await db.rpc("claim_profile_hub_notification", { p_message_id: messageId, p_transport_ready: !!from });
  if (error || !claim) return "unconfirmed";
  if (!claim.claimed || !from) return claim.status || "unconfirmed";
  const record = async (status: string, sid?: string) => {
    const result = await db.from("profile_hub_notifications").update({ status, ...(sid ? { provider_sid: sid } : {}) }).eq("message_id", messageId).eq("status", "pending");
    return result.error ? "unconfirmed" : status;
  };
  try {
    const allowed = await db.rpc("profile_hub_notification_allowed", { p_message_id: messageId });
    if (allowed.error || allowed.data !== true) return await record("suppressed");
    if (typeof claim.phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(claim.phone)
      || typeof claim.username !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(claim.username)) return await record("failed");
    const brand = String(claim.brandName || "Your business").replace(/[\r\n\t]/g, " ").slice(0, 60);
    const response = await fetch("https://connector-gateway.lovable.dev/twilio/Messages.json", {
      method: "POST", signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "X-Connection-Api-Key": Deno.env.get("TWILIO_API_KEY")!, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ From: from, To: claim.phone,
        Body: `TapAway: ${brand} replied to your private conversation. Read and reply: https://tapaway.co/${encodeURIComponent(claim.username)}?messages=1\nReply STOP to stop texts. HELP for help.`,
        StatusCallback: Deno.env.get("TWILIO_WEBHOOK_URL") || `${Deno.env.get("SUPABASE_URL")}/functions/v1/twilio-webhook` }),
    });
    const receipt = await response.json().catch(() => null);
    if (!response.ok || typeof receipt?.sid !== "string" || !/^SM[0-9a-fA-F]{32}$/.test(receipt.sid)) {
      if (Number(receipt?.code) === 21610) await db.rpc("set_profile_platform_sms_stop", { p_phone: claim.phone, p_stop: true });
      return await record(response.status >= 400 && response.status < 500 ? "failed" : "unconfirmed");
    }
    return await record("accepted", receipt.sid);
  } catch { return await record("unconfirmed"); }
}

/** Unset preserves the existing sender. Set platform_only before campaign cutover. */
export function legacySharedSmsAllowed(): boolean {
  const mode = Deno.env.get("TAPAWAY_SMS_SENDER_MODE");
  // Unknown values fail closed instead of allowing unrelated messages after a typo.
  return mode === undefined || mode === "legacy";
}

export const PLATFORM_SMS_ONLY_REASON = "TapAway's texting number is reserved for verification codes and private reply alerts.";

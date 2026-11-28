# AV Meals customer conversations

The AV Meals pickup cards now use the supplied Bakersfield and Lamont addresses, retaining their existing location IDs and opening Google Maps directions. Review follow-up and promotional SMS use separate, unchecked, full-width controls with optional details. Review scores never change the consent flow or public visibility.

The customer dashboard's Messages tab contains a private customer inbox plus the existing Updates & offers tab. Approved review follow-up is linked to the verified review identity; an inbound customer question grants permission for customer service replies only. Neither creates marketing consent. A verified review session can revoke review follow-up; STOP suppresses customer service and all marketing topics. START restores service conversation permission only.

## Release and verification

- Migration `0054_profile_customer_inbox.sql` is mirrored in the Supabase migrations directory. It adds private tables and scoped RPCs; no public feed exposes customer phone numbers or conversation content.
- The SQL migration was applied transactionally and recorded in `drizzle.__drizzle_migrations` at `1795892400000`. Separate guarded ops scripts update the two pickup rows and enable AV Meals' inbox preferences.
- Deploy `profile-review`, `profile-customer-message`, and `twilio-webhook` with the frontend. The new message endpoint validates the JWT and uses the authenticated caller for owner-scoped reservation. Dispatch independently rechecks consent and sender readiness.
- Replies are idempotent and capped per conversation and hub. Provider timeouts produce an unconfirmed status, never an automatic resend. Signed delivery callbacks update status without regressing delivered/failed messages.
- Offline checks exercise the actual handlers and SQL for permission isolation, private projection, consent revocation, STOP before signup, duplicate inbound events, sender collisions, provider failures, and delivery receipts. No customer SMS or production reviews were sent during testing.

## Activation still required

As inspected November 28, 2026, AV Meals has no assigned sender number or registration reference; its sender status is pending. `two_way_verified_at` is unset. Review OTP availability is also disabled in production. This release does not claim those external steps are complete.

Connect a dedicated SMS-capable AV Meals number, confirm its approved messaging registration and use cases, and configure the signed inbound/status webhook. Store the provider auth secret only in backend secrets. Verify STOP/HELP/START and inbound delivery, then record sender verification and `two_way_verified_at`; only then mark the sender ready. Never use the client's personal phone or the global TapAway OTP/marketing sender as the AV Meals sender.

The public “Ask a question by text” link appears only when the dedicated sender and two-way setup are ready. Until then the hub and dashboard show the pending state. Actual OTP verification, review posting, and business texting must be validated with an explicitly authorized test number after activation.

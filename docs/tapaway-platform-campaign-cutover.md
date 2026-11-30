# TapAway platform SMS campaign cutover

## Preparation status — November 30, 2026

- New Messaging Service: `MGfe9691dc617e498c74e5492c0b9b0e34`.
- Existing TapAway number: `+19788272929`. It has **not** moved to the new service, and the new service has no sender attached.
- Existing campaign: `C250SB5`, previously verified for loyalty, promotional messages, and review reminders.
- New Low Volume Mixed campaign: draft undergoing precheck. No new campaign ID, submission, approval, or number association is confirmed in this record.
- Intended new uses: user-requested verification codes and optional platform alerts linking to private replies in TapAway hubs. Merchant-specific marketing is excluded and requires the merchant's own approved brand/campaign setup.
- Keep `REVIEW_OTP_ENABLED`, `HUB_REPLY_NOTIFICATIONS_ENABLED`, and `TAPAWAY_PROFILE_UPDATES_ENABLED` off until the corresponding release conditions below are satisfied. Do not interpret this document as evidence that a secret, flag, campaign, or sender is active.

## Saved new-service opt-out settings

Advanced Opt-Out is enabled. Inbound handling currently defers to the individual sender's webhook. Before attaching the number, verify its existing incoming-message webhook remains the exact URL expected by `twilio-webhook`.

| Event | Keywords | Saved response |
| --- | --- | --- |
| STOP | STOP, CANCEL, END, OPTOUT, QUIT, REVOKE, STOPALL, UNSUBSCRIBE | TapAway: You are unsubscribed and will receive no further texts from this number. Reply START to allow texts again. Your private hub messages remain available. |
| START | START, UNSTOP, YES | TapAway: Text delivery is enabled again. Request a code or choose reply alerts in your hub. Msg&data rates may apply. HELP for help; STOP to stop. |
| HELP | HELP, INFO, SUPPORT | TapAway verification and reply alerts: Help at tap@tapaway.co or https://tapaway.co. Msg frequency varies. Msg&data rates may apply. Reply STOP to stop texts. |

The webhook accepts Twilio's signed `OptOutType` so provider-recognized variants such as YES and SUPPORT are classified correctly even when not explicitly present in the fallback keyword arrays. START permits future verification and new explicit alert choices; it does not restore marketing or reply-alert consent automatically.

## Proposed registration content

Description:

> TapAway sends non-promotional platform messages to people using its web-based business hubs. Messages include one-time phone verification codes requested by users before submitting a review or accessing a private conversation, and optional notifications when a business replies to a user's private conversation. Notifications identify TapAway and the business and link back to the secure hub; they do not include private message content. Customers read and respond inside TapAway. This campaign excludes merchant promotions, discounts, loyalty advertising, restock announcements, and marketing review requests.

Consent flow:

> Users visit a TapAway hub such as https://tapaway.co/avmeals, enter their mobile number, and select Send code beneath a disclosure agreeing to a one-time verification text. This action does not enroll them in marketing. Optional reply notifications require an affirmative choice: the unchecked review-follow-up control explicitly describing private replies and TapAway alerts, or Text me when they reply inside a verified conversation. Marketing has a separate unchecked control and is excluded from this campaign. Consent wording/version and preference events are recorded. Frequency varies; message/data rates may apply. Users can turn off alerts or close conversations in the hub, reply STOP to stop texts, or HELP for assistance. Terms and Privacy links appear with the consent controls.

Message samples matching the deployed handlers:

> TapAway: Your verification code is 123456. Expires in 10 minutes. Do not share it. Reply STOP to unsubscribe. Help: tap@tapaway.co

> TapAway: A.V. Meal Preps replied to your private conversation. Read and reply: https://tapaway.co/avmeals?messages=1
> Reply STOP to stop texts. HELP for help.

The app's visible summaries now include HELP alongside frequency, rates, and STOP disclosures. The verification form also shows STOP and HELP outside optional expanded details. These are copy changes only; consent choices, stored consent versions, API calls, and review behavior remain unchanged.

## Existing shared-number traffic blocks cutover

Moving this number affects every function using `TWILIO_FROM_NUMBER`, not only AV Meals. Audit and resolve these paths before moving it to a campaign registered only for verification and private-reply alerts:

| Function | Other traffic currently using the shared number | Required decision before cutover |
| --- | --- | --- |
| `send-mass-sms` | Legacy personal-profile and restaurant bulk messages, including merchant marketing and review requests | Block or route through separately approved merchant sender registrations. Keeping `TAPAWAY_PROFILE_UPDATES_ENABLED=false` blocks managed hub marketing only; it does not disable these legacy paths. |
| `trial-followup` | Trial nurture/follow-up messages to business owners | Pause SMS or obtain appropriate documented coverage and consent. |
| `send-hub-ready` | Hub-ready/account onboarding notifications | Pause SMS or obtain appropriate documented coverage and consent. |
| `send-payment-recovery` | Billing recovery messages | Pause SMS or obtain appropriate documented coverage and consent. |
| `send-van-handoff` | Owner account setup/recovery link | Pause SMS or obtain appropriate documented coverage and consent. |

Do not silently expand the new campaign description to cover those paths without checking their actual opt-in flows. Their existence in code does not prove they have active schedules or recent traffic; production scheduling and usage were not inspected for this document.

## Prepared sender-mode guard

The `TAPAWAY_SMS_SENDER_MODE` backend setting makes the cutover explicit:

| Value | Behavior |
| --- | --- |
| Unset or `legacy` | Preserves existing shared-number behavior. |
| `platform_only` | Allows the OTP/private-reply handlers, blocks all shared-number bulk campaigns and trial nurture, and keeps hub-ready, billing-recovery, and van-handoff email delivery while skipping their SMS. Approved dedicated merchant senders remain independent. |
| Any other value | Restricts the unrelated shared-number paths, rather than failing open after a configuration typo. |

Deploy `send-mass-sms`, `trial-followup`, `send-hub-ready`, `send-payment-recovery`, and `send-van-handoff` with the shared `platformSmsMode.ts` helper before setting `TAPAWAY_SMS_SENDER_MODE=platform_only`. No migration or client rebuild is needed for this guard. Setting this mode does not enable verification or reply notifications, prove campaign approval, or move a number.

Set the mode and verify the deployed guard before reassigning the number. Allow existing legacy requests to finish and confirm no in-flight sends remain; a flag change cannot retroactively stop requests already running on an old deployment. Bulk sends may process up to 500 recipients in batches of ten with per-request provider timeouts, so do not move the number immediately after flipping the setting. Do not invoke production sending endpoints merely to check the guard; use offline handler tests and supported configuration/deployment evidence.

Blocked bulk/trial requests make no campaign, quota, or send-log writes. Hub-ready records success only if its email succeeds. Billing recovery and van handoff stop before portal/claim/auth writes when no usable email delivery path exists; successful email delivery retains its normal recording behavior. Twelve isolated handler checks cover these guarantees, legacy behavior, dedicated senders, and unaffected OTP/reply notifications in `scripts/check-platform-sms-mode.cjs`.

## Release conditions

1. Confirm the actual submitted campaign ID and approved status. Preserve the existing registration and number association until the replacement is approved.
2. Resolve every other shared-number traffic path above. Preserve merchant marketing as a separate registration requirement.
3. Verify `TWILIO_AUTH_TOKEN` is available to the backend for the same Twilio account as the connector/sender, without displaying its value. Retain the existing connector credentials and number.
4. Verify incoming webhook and alert status callback URLs match `TWILIO_WEBHOOK_URL`, or the fallback `${SUPABASE_URL}/functions/v1/twilio-webhook`, exactly. Keep signature verification enabled.
5. Preserve the same Twilio account and sender number and retain all local suppression records. Twilio documents sender-level and Messaging-Service-level opt-out records; the handlers continue sending with the exact `From` number. Do not clear suppression or reset recipients to opted-in during migration. Verify provider-level continuity separately, including the service change. References: https://www.twilio.com/docs/messaging/features/consent-api and https://help.twilio.com/hc/en-us/articles/223134027-Twilio-support-for-STOP-BLOCK-and-CANCEL-SMS-STOP-filtering- .
6. Associate the existing number with the approved new service only after the previous conditions pass. The OTP and alert handlers send `From: TWILIO_FROM_NUMBER`; they do not hardcode a Messaging Service SID.
7. Enable `REVIEW_OTP_ENABLED=true` and `HUB_REPLY_NOTIFICATIONS_ENABLED=true`, then verify the public configuration and signed webhook behavior. A real end-to-end SMS test requires an explicitly authorized test recipient.
8. Keep `TAPAWAY_PROFILE_UPDATES_ENABLED` off and AV Meals' platform marketing registration pending. This platform campaign is not evidence of merchant marketing approval.

An alert failure never discards an owner's saved hub reply. Private conversation content and access tokens are never included in the SMS notification link.

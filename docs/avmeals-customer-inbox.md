# AV Meals customer conversations

AV Meals uses private hub conversations. Customers verify their mobile number through TapAway, then read and answer in the AV Meals hub. The owner uses Dashboard → Messages → Customer inbox. No AV Meals business or personal sender number is required.

Review follow-up and updates/offers remain separate, unchecked choices with large buttons and optional expanded details. The review contact choice explicitly covers private replies and optional TapAway reply alerts. A customer can also ask a question without leaving a review. All review scores follow the same flow and remain public; phones, capabilities, and conversations never appear in the public feed.

A reply is saved to the private hub before any SMS attempt. Its optional SMS alert comes from TapAway and contains only the business name and `https://tapaway.co/avmeals?messages=1`. It contains neither the reply body nor an access token. The link restores the customer's existing verified session or asks them to verify the same phone again. A business cannot access another hub's conversations, and a customer cannot select another customer's thread.

## Release

Migration `0056_profile_hub_conversations.sql` is mirrored as `20261128230000_profile_hub_conversations.sql`. It introduces private hub threads, messages, consent evidence, and notification attempts, with revoked direct client access and caller-scoped RPCs. AV Meals alone switches to `inbox_channel='hub'`. Existing dedicated SMS programs retain their behavior. The new TapAway updates consent increments AV Meals' consent version; old grants are not silently reused.

Deploy the frontend and the existing edge functions `profile-review`, `profile-customer-message`, `twilio-webhook`, and `send-mass-sms`. Code and DB use the existing TapAway SMS connector; no new number purchase is part of this change.

Activation requires the existing `TWILIO_FROM_NUMBER`, `TWILIO_API_KEY`, `LOVABLE_API_KEY`, and `TWILIO_AUTH_TOKEN` backend secrets plus the correctly signed inbound/status webhook. Check the registered TapAway sender's coverage before enabling:

- `REVIEW_OTP_ENABLED=true`: one-time verification codes for reviews and private messages.
- `HUB_REPLY_NOTIFICATIONS_ENABLED=true`: fixed platform reply notifications, without customer service message content.
- `TAPAWAY_PROFILE_UPDATES_ENABLED=true`: optional updates/offers, additionally gated by AV Meals' `platform_sms_status='ready'`, verified registration reference and timestamp in `profile_sms_programs`. These attest actual provider setup and must not be filled speculatively.

The old dedicated `sender_number` and `sender_status` may stay empty/pending. They do not gate hub conversations. A pending or failed text alert never discards the saved hub reply. The dashboard shows hub status and SMS notification status separately.

## Consent, delivery, and limits

Reply alerts default off for new questions. Sending a question permits private service replies only, not marketing. Customers can turn alerts off, close a conversation, or revoke review contact. Closing blocks new owner replies; only a new customer message or explicit new review permission reopens it. Stale request retries cannot reopen a closed conversation.

A signed STOP to TapAway suppresses verification, reply alerts and all managed updates sent through that number. It leaves private hub messages readable. Signed START enables future verification and explicit new choices; it does not restore promotional subscriptions or reply alerts. Dedicated sender programs are independent.

Customer and owner writes are idempotent, scoped, and rate limited. Notification claims are durable and single-use. Alerts are grouped to at most one every five minutes and six per conversation per day. Unknown provider results are never automatically resent. Signed delivery callbacks cannot regress terminal states. No customer data, real messages or reviews are created by offline tests.

## Validation

The release checks run actual edge handlers and isolated PostgreSQL for authorization, consent, duplicate requests, STOP/START, separate marketing permission, stale session recovery, notification failures, and private projections. Browser fixtures exercise mobile verification, private questions, saved-session reopening from notification links, optional alerts, replies and closing. Live verification checks must not send texts or create reviews without an explicitly authorized test recipient.

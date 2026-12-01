const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');

async function runHubOnlyConsent({ pg, profileId, tokenHash }) {
  const query = async (sql, args) => (await pg.query(sql, args)).rows[0];
  const session = async () => (await query('SELECT get_profile_review_session($1,$2) data', [profileId, tokenHash])).data;
  const review = async (consent, version, id = randomUUID()) => (await query(
    'SELECT save_verified_profile_review_with_contact($1,$2,4,$3,$4,$5,false,NULL,NULL,$6,$7) data',
    [profileId, tokenHash, 'Pickup question', id, createHash('sha256').update(id).digest('hex'), consent, version]
  )).data;
  const action = async (name, message, notify, version, id = randomUUID()) => (await query(
    'SELECT profile_hub_customer_action($1,$2,$3,$4,$5,$6,$7,NULL) data',
    [profileId, tokenHash, name, message, id, notify, version]
  )).data;
  const id = randomUUID();
  const saved = await review(true, 3, id);
  assert.equal(saved.contactStatus, 'allowed');
  assert.equal(saved.replyAlerts, false);
  assert.equal(saved.smsStatus, 'not_requested');
  await review(true, 3, id);
  const events = (await pg.query(
    'SELECT contact_allowed,notification_consent,consent_text,consent_version FROM profile_hub_contact_events WHERE request_id=$1', [id]
  )).rows;
  assert.equal(events.length, 1);
  assert.equal(events[0].contact_allowed, true);
  assert.equal(events[0].notification_consent, false);
  assert.equal(events[0].consent_version, 3);
  assert.match(events[0].consent_text, /private TapAway inbox/);
  assert.doesNotMatch(events[0].consent_text, /text|SMS/i);
  await review(null, null);
  const resumed = await session();
  assert.equal(resumed.contactConsent, true);
  assert.equal(resumed.replyAlerts, false);
  await assert.rejects(() => action('message_preferences', null, true, 3), /Refresh the conversation/);
  const conversation = await action('send_message', 'What time can I pick up?', false, 3);
  assert.equal(conversation.notifications, false);
  assert.equal(conversation.reviewContact, true);
  assert.equal(conversation.messages.at(-1).body, 'What time can I pick up?');
  await action('close_conversation', null, false, 3);
  assert.equal((await session()).contactConsent, false);
  await review(true, 3, id);
  assert.equal((await session()).contactConsent, false, 'A stale retry cannot reopen the conversation.');
}

module.exports = { runHubOnlyConsent };

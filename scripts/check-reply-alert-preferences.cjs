const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');

module.exports = async function checkReplyAlertPreferences({
  pg, profileId, otherProfileId, state, reviewer, legacyReviewer, hubThread, webSend, pass,
}) {
  const config = async id => (await state.call({ action: 'config', profileId: id })).body;
  const customer = (action, fields = {}) => state.call({ action, profileId, token: reviewer.token, ...fields });
  const choose = (notificationConsent, requestId = randomUUID()) => customer('message_preferences', {
    notificationVersion: 4, notificationConsent, requestId,
  });
  const tokenHash = createHash('sha256').update(reviewer.token).digest('hex');
  const staleMessage = notify => pg.query(
    "SELECT profile_hub_customer_action($1,$2,'send_message','Message from a prior client',$3,$4,2,NULL)",
    [profileId, tokenHash, randomUUID(), notify]
  );
  const setFeature = enabled => pg.query(
    'UPDATE profile_sms_programs SET reply_alert_preferences_enabled=$1 WHERE profile_id=$2', [enabled, profileId]
  );
  const checkPreference = async choice => {
    const result = await customer('conversation');
    assert.equal(result.status, 200);
    assert.equal(result.body.notifications, choice);
  };
  const setVerify = enabled => pg.query(
    'UPDATE profile_review_verify_settings SET enabled=$1 WHERE profile_id=$2', [enabled, profileId]
  );
  const claim = async (id, ready = true) => (await pg.query(
    'SELECT claim_profile_hub_notification($1,$2) result', [id, ready]
  )).rows[0].result;
  const stillAllowed = async id => (await pg.query(
    'SELECT profile_hub_notification_allowed($1) ok', [id]
  )).rows[0].ok;

  await pass('Enabling independent preferences preserves an earlier consenting customer’s original receipt across messages and review edits', async () => {
    assert.equal((await config(profileId)).replyAlerts ?? null, null);
    assert.equal((await choose(true)).status, 400);
    const submit = (action, fields) => state.call({profileId, action, token: legacyReviewer.token, ...fields});
    const old = await submit('message_preferences', {
      notificationConsent:true, notificationVersion:2, requestId:randomUUID(),
    });
    assert.equal(old.body.notifications, true);
    const before = await hubThread(legacyReviewer);
    assert.equal(before.notify_consent_version, 2);
    await setFeature(true);
    const message = await submit('send_message', {
      message: 'Pickup times?', notificationVersion: 3, notificationConsent:false, requestId:randomUUID(),
    });
    assert.equal(message.body.notifications, true);
    const edited = await submit('save', {
      submissionId: randomUUID(), rating:5, marketingConsent:false, contactConsent:true, contactVersion:3,
    });
    assert.equal(edited.body.replyAlerts, true);
    const after = await hubThread(legacyReviewer);
    assert.equal(after.notify_consent_version, 2);
    assert.deepEqual(after.notify_consent_at, before.notify_consent_at);
    assert.equal(after.notify_consent_text, before.notify_consent_text);
  });

  await pass('Reply alerts expose the same consent under managed and ordinary verification, independently of sender readiness', async () => {
    for (const managed of [true, false]) {
      await setVerify(managed);
      delete state.env.HUB_REPLY_NOTIFICATIONS_ENABLED;
      delete state.env.TAPAWAY_SMS_SENDER_MODE;
      const inactive = await config(profileId);
      assert.equal(inactive.verificationProvider, managed ? 'twilio_verify' : 'tapaway');
      assert.equal(inactive.contact.consentVersion, 3);
      assert.equal(inactive.replyAlerts?.consentVersion, 4);
      assert.equal(inactive.replyAlerts.deliveryAvailable, false);
      assert.match(inactive.replyAlerts.consentText, /A\.V\. Meal Preps/);
      assert.match(inactive.replyAlerts.consentText, /STOP/);
      assert.match(inactive.replyAlerts.consentText, /HELP/);
      state.env.HUB_REPLY_NOTIFICATIONS_ENABLED = 'true';
      assert.equal((await config(profileId)).replyAlerts.deliveryAvailable, false);
      state.env.TAPAWAY_SMS_SENDER_MODE = 'platform_only';
      assert.equal((await config(profileId)).replyAlerts.deliveryAvailable, true);
      assert.equal((await config(otherProfileId)).replyAlerts ?? null, null);
    }
    delete state.env.HUB_REPLY_NOTIFICATIONS_ENABLED;
    await setVerify(true);
  });

  await pass('An ordinary question never grants v4 SMS consent; an explicit preference records the disclosure and never backfills earlier owner replies', async () => {
    await checkPreference(false);
    assert.equal((await customer('send_message', {
      requestId: randomUUID(), message: 'Pickup question', notificationConsent: true, notificationVersion: 4,
    })).status, 400);
    assert.equal((await customer('send_message', {
      requestId: randomUUID(), message: 'Pickup question', notificationConsent: false, notificationVersion: 3,
    })).status, 200);
    const thread = await hubThread(reviewer);
    const earlier = await webSend(thread.id, 'Reply before customer opted in');
    const processed = await webSend(thread.id, 'Another reply before opt-in');
    assert.equal((await claim(processed.id)).status, 'not_requested');
    const requestId = randomUUID();
    assert.equal((await choose(true, requestId)).body.notifications, true);
    await choose(true, requestId);
    const audit = await pg.query(
      "SELECT consent_text, notification_consent FROM profile_hub_contact_events WHERE thread_id=$1 AND request_id=$2 AND consent_version=4",
      [thread.id, requestId]
    );
    assert.equal(audit.rows.length, 1);
    assert.equal(audit.rows[0].consent_text, (await config(profileId)).replyAlerts.consentText);
    assert.equal(audit.rows[0].notification_consent, true);
    assert.equal((await claim(processed.id)).claimed, false);
    assert.equal((await claim(earlier.id)).claimed, false);
    const pendingTransport = await webSend(thread.id, 'New reply while carrier route is off');
    assert.equal((await claim(pendingTransport.id, false)).status, 'unavailable');
    assert.equal((await claim(pendingTransport.id, true)).claimed, false);
    const eligible = await webSend(thread.id, 'Reply after opting in');
    const reserved = await claim(eligible.id);
    assert.equal(reserved.claimed, true);
    assert.equal(reserved.phone, reviewer.phone);
    assert.equal(await stillAllowed(eligible.id), true);
    await setFeature(false);
    assert.equal(await stillAllowed(eligible.id), false);
    await setFeature(true);
    assert.equal((await choose(false)).body.notifications, false);
    assert.equal(await stillAllowed(eligible.id), false);
    await choose(true, requestId);
    await checkPreference(false);
    await choose(true);
    assert.equal(await stillAllowed(eligible.id), false);
  });

  await pass('Ordinary messages and review edits preserve explicit v4 preferences through sender cutover; STOP and closing revoke them', async () => {
    const thread = await hubThread(reviewer);
    for (const managed of [true, false]) {
      await setVerify(managed);
      const version = (await config(profileId)).contact.consentVersion;
      const before = (await hubThread(reviewer)).notify_consent_at;
      assert.equal((await customer('send_message', {
        message: 'A follow-up question', requestId: randomUUID(), notificationConsent: false, notificationVersion: version,
      })).status, 200);
      assert.equal((await customer('save', {
        submissionId: randomUUID(), rating: 4, marketingConsent: false, contactConsent: true, contactVersion: version,
      })).status, 200);
      await checkPreference(true);
      assert.deepEqual((await hubThread(reviewer)).notify_consent_at, before);
    }
    await staleMessage(false);
    await checkPreference(true);
    await choose(false);
    assert.equal((await customer('send_message', {
      message: 'Sent from another open tab', requestId: randomUUID(), notificationConsent: true, notificationVersion: 2,
    })).status, 400);
    await staleMessage(true);
    await checkPreference(false);
    await choose(true);
    await pg.query('SELECT set_profile_platform_sms_stop($1,true)', [reviewer.phone]);
    await checkPreference(false);
    const suppressed = await webSend(thread.id, 'Hub reply while opted out');
    assert.equal((await claim(suppressed.id)).claimed, false);
    await choose(true);
    await pg.query('SELECT set_profile_platform_sms_stop($1,false)', [reviewer.phone]);
    await checkPreference(false);
    assert.equal((await choose(true)).body.notifications, true);
    assert.equal((await customer('close_conversation', { requestId: randomUUID() })).body.closed, true);
    await checkPreference(false);
    const closedOptIn = await choose(true);
    assert.ok(closedOptIn.status !== 200 || !closedOptIn.body.notifications);
  });
};

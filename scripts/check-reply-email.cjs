// Email transport is isolated; the customer and owner handlers run against the actual migrations.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { environment, load, request } = require('./check-personal-commerce.cjs');

const mailbox = label => label + '@example.invalid';

module.exports = async function checkReplyEmail({ pg, makeState, identity, asOwner, owner, profileId, otherProfileId, pass }) {
  const sqlRpcs = new Set([
    'request_profile_hub_email_code', 'confirm_profile_hub_email_code', 'disable_profile_hub_email',
    'fail_profile_hub_email_code', 'claim_profile_hub_email_notification',
    'profile_hub_email_notification_allowed', 'finish_profile_hub_email_notification',
    'reserve_profile_customer_reply', 'claim_profile_hub_notification', 'profile_hub_notification_allowed',
  ]);
  async function rpc(name, args) {
    assert.ok(sqlRpcs.has(name));
    const params = Object.keys(args);
    for (const key of params) assert.match(key, /^p_[a-z_]+$/);
    const sqlArgs = params.map((key, i) => key + ' => $' + (i + 1));
    try {
      const { rows } = await pg.query('SELECT public.' + name + '(' + sqlArgs.join(',') + ') AS result', Object.values(args));
      return { data: rows[0].result, error: null };
    } catch (error) {
      return { data: null, error: { code: error.code, message: error.message } };
    }
  }

  const deliveries = [];
  let providerFailure;
  function useFixtureMail(state) {
    state.env.RESEND_API_KEY = 'fixture-resend';
    const fallbackRpc = state.db.rpc.bind(state.db);
    state.db.rpc = (name, args) => sqlRpcs.has(name) ? rpc(name, args) : fallbackRpc(name, args);
    state.context.fetch = async (url, init) => {
      // No SMS or external fetch is allowed once the verified fixture identity exists.
      assert.equal(url, 'https://api.resend.com/emails');
      assert.equal(init.method, 'POST');
      const key = new Headers(init.headers).get('Idempotency-Key');
      const payload = JSON.parse(init.body);
      deliveries.push({ key, payload });
      if (providerFailure === 'timeout') throw new Error('Simulated provider timeout');
      if (providerFailure === 'rejected') return Response.json({ message: 'Test rejection' }, { status: 422 });
      return Response.json({ id: randomUUID() });
    };
  }

  const ownerState = environment();
  Object.assign(ownerState.env, { SUPABASE_URL: 'https://database.invalid', SUPABASE_ANON_KEY: 'fixture-anon' });
  ownerState.context.__user = { id: owner };
  useFixtureMail(ownerState);
  const ownerTable = ownerState.db.from.bind(ownerState.db);
  ownerState.db.from = table => {
    if (table !== 'profile_hub_email_notifications') return ownerTable(table);
    return { select: () => ({ eq: (column, id) => ({ maybeSingle: async () => {
      assert.equal(column, 'message_id');
      const { rows } = await pg.query('SELECT status,created_at FROM profile_hub_email_notifications WHERE message_id=$1', [id]);
      return { data: rows[0] || null, error: null };
    } }) }) };
  };
  ownerState.context.__createClient = (_url, key, options) => {
    if (key === ownerState.env.SUPABASE_SERVICE_ROLE_KEY) return ownerState.db;
    assert.equal(options.global.headers.Authorization, 'Bearer fixture-owner');
    return { rpc: (name, args) => asOwner(owner, () => rpc(name, args)) };
  };
  const sendOwnerReply = await load('supabase/functions/profile-customer-message/index.ts', ownerState);
  const privateReply = 'Customer-specific pickup details only visible inside this conversation.';
  async function reply(threadId, requestId = randomUUID(), message = privateReply) {
    const req = request({ profileId, threadId, requestId, message, to: mailbox('forged') });
    req.headers.set('Authorization', 'Bearer fixture-owner');
    const res = await sendOwnerReply(req);
    return { status: res.status, body: await res.json() };
  }

  async function customerFixture() {
    const state = await makeState();
    const customer = await identity(state, profileId);
    useFixtureMail(state);
    const call = (action, fields = {}) => state.call({ profileId, token: customer.token, action, ...fields });
    const result = await call('send_message', {
      message: 'A private question', notificationVersion: 3, notificationConsent: false, requestId: randomUUID(),
    });
    assert.equal(result.status, 200);
    const { rows } = await pg.query(`SELECT t.id FROM profile_hub_threads t
      JOIN profile_review_identities i ON i.id=t.identity_id WHERE t.profile_id=$1 AND i.phone=$2`,
    [profileId, customer.phone]);
    const ask = (email, extra = {}) => call('request_email_alerts', {
      email, consent: true, emailConsentVersion: 1, requestId: randomUUID(), ...extra,
    });
    const confirm = (challengeId, code, extra = {}) => call('confirm_email_alerts', { challengeId, code, ...extra });
    return { state, customer, call, ask, confirm, threadId: rows[0].id };
  }
  function confirmationCode(delivery) {
    const { text, html } = delivery.payload;
    const match = (text || html.replace(/<[^>]*>/g, ' ')).match(/\b\d{6}\b/);
    assert.ok(match, 'Email contains its six-digit confirmation code');
    return match[0];
  }
  async function enroll(person, email) {
    const index = deliveries.length;
    const pending = await person.ask(email);
    assert.equal(pending.status, 200);
    assert.equal(pending.body.emailAlerts.status, 'pending');
    assert.equal(deliveries.length, index + 1);
    const challenge = pending.body.emailAlerts.challengeId;
    const code = confirmationCode(deliveries[index]);
    const confirmed = await person.confirm(challenge, code);
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.body.emailAlerts.status, 'on');
    return challenge;
  }

  const person = await customerFixture();
  const other = await customerFixture();
  const address = mailbox('verified.customer');
  let activeChallenge;
  await pass('Email enrollment requires a verified conversation, an enabled hub and explicit channel consent', async () => {
    const config = await person.call('config');
    assert.equal(config.body.emailReplyAlerts.available, true);
    assert.equal(config.body.emailReplyAlerts.consentVersion, 1);
    const otherHub = await person.call('config', { profileId: otherProfileId });
    assert.equal(otherHub.body.emailReplyAlerts ?? null, null);
    assert.equal((await person.call('conversation')).body.emailAlerts.status, 'off');
    const initial = deliveries.length;
    assert.ok((await person.ask(address, { token: '' })).status >= 400);
    assert.ok((await person.ask(address, { token: 'f'.repeat(64) })).status >= 400);
    assert.ok((await person.ask(address, { profileId: otherProfileId })).status >= 400);
    assert.ok((await person.ask(address, { consent: false })).status >= 400);
    assert.ok((await person.ask(address, { emailConsentVersion: 999 })).status >= 400);
    assert.equal(deliveries.length, initial);
    for (const role of ['anon', 'authenticated']) {
      await pg.exec('SET ROLE ' + role);
      try {
        await assert.rejects(() => pg.query('SELECT * FROM profile_hub_email_enrollments'), /permission denied/);
        await assert.rejects(() => pg.query('SELECT claim_profile_hub_email_notification($1)', [randomUUID()]), /permission denied/);
      } finally { await pg.exec('RESET ROLE'); }
    }
  });

  const oldKey = randomUUID();
  await pass('Only the customer who requested the code can confirm; retries and mistyped codes never send duplicate emails', async () => {
    const before = deliveries.length;
    const requestId = randomUUID();
    const pending = await person.ask(address, { requestId });
    assert.equal(pending.status, 200);
    assert.equal(pending.body.emailAlerts.status, 'pending');
    activeChallenge = pending.body.emailAlerts.challengeId;
    assert.equal(deliveries.length, before + 1);
    assert.deepEqual(deliveries[before].payload.to, [address]);
    assert.ok(deliveries[before].key);
    assert.ok(!JSON.stringify(pending.body).includes(address));
    assert.deepEqual(Object.keys(pending.body.emailAlerts).sort(), ['challengeId', 'maskedEmail', 'status']);
    assert.equal((await person.ask(address, { requestId })).status, 200);
    assert.ok((await person.ask(address)).status >= 400);
    const oldReply = await reply(person.threadId, oldKey);
    assert.equal(oldReply.status, 200);
    assert.equal(oldReply.body.status, 'sent');
    assert.equal(deliveries.length, before + 1);
    const code = confirmationCode(deliveries[before]);
    assert.ok((await other.confirm(activeChallenge, code)).status >= 400);
    assert.ok((await person.confirm(activeChallenge, code === '000000' ? '111111' : '000000')).status >= 400);
    const confirmed = await person.confirm(activeChallenge, code);
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.body.emailAlerts.status, 'on');
    assert.ok(!JSON.stringify(confirmed.body).includes(address));
    const reloaded = await person.call('conversation');
    assert.equal(reloaded.body.emailAlerts.status, 'on');
    assert.equal(reloaded.body.notifications, false);
    assert.ok(reloaded.body.emailAlerts.maskedEmail);
    assert.equal(deliveries.length, before + 1);
  });

  await pass('The owner sees the selected conversation’s email preference without the mailbox or its confirmation identifiers', async () => {
    const inbox = (who, thread, hub = profileId) => asOwner(who, async () => {
      const { rows } = await pg.query('SELECT get_profile_customer_inbox($1,$2,0) AS result', [hub, thread]);
      return rows[0].result;
    });
    const selected = await inbox(owner, person.threadId);
    assert.equal(selected.email_alert_preference, 'on');
    for (const secret of [address, activeChallenge]) assert.equal(JSON.stringify(selected).includes(secret), false);
    assert.equal((await inbox(owner, other.threadId)).email_alert_preference, 'off');
    assert.equal((await inbox(owner, null)).email_alert_preference, undefined);
    assert.notEqual((await inbox(owner, person.threadId, otherProfileId)).email_alert_preference, 'on');
    await assert.rejects(() => inbox(randomUUID(), person.threadId), /Forbidden/);
  });

  await pass('The owner sends one link to the confirmed mailbox with SMS disabled; historical replies and retries produce no email', async () => {
    const before = deliveries.length;
    assert.equal((await reply(person.threadId, oldKey)).body.duplicate, true);
    assert.equal(deliveries.length, before);
    const newKey = randomUUID();
    const current = await reply(person.threadId, newKey);
    assert.equal(current.status, 200);
    assert.equal(current.body.status, 'sent');
    assert.equal(current.body.emailNotificationStatus, 'accepted');
    assert.equal(deliveries.length, before + 1);
    const sent = deliveries[before];
    assert.ok(sent.key);
    assert.deepEqual(sent.payload.to, [address]);
    const contents = [sent.payload.html, sent.payload.text, sent.payload.subject].join('\n');
    assert.match(contents, /https:\/\/tapaway\.co\/avmeals\?messages=1/);
    for (const value of [privateReply, 'A private question', person.customer.phone, person.customer.token, person.threadId, activeChallenge]) {
      assert.equal(contents.includes(value), false);
    }
    const duplicate = await reply(person.threadId, newKey);
    assert.equal(duplicate.body.duplicate, true);
    assert.equal(duplicate.body.emailNotificationStatus, 'accepted');
    assert.equal(deliveries.length, before + 1);
    assert.equal((await person.call('conversation')).body.messages.at(-1).body, privateReply);
    const disabled = await person.call('disable_email_alerts', { requestId: activeChallenge });
    assert.equal(disabled.status, 200);
    assert.equal(disabled.body.emailAlerts.status, 'off');
    assert.equal((await reply(person.threadId)).body.status, 'sent');
    assert.equal(deliveries.length, before + 1);
    assert.equal((await person.call('conversation')).body.emailAlerts.status, 'off');
  });

  await pass('Carrier STOP affects only texts; no email sends to a mailbox with a recorded bounce or complaint', async () => {
    const suppressed = await customerFixture();
    const cleanEmail = mailbox('complained');
    const blockedEmail = mailbox('has-bounced');
    await pg.query("INSERT INTO email_sends(to_email,status,delivery_status) VALUES($1,'bounced','bounced')", [blockedEmail]);
    const before = deliveries.length;
    assert.ok((await suppressed.ask(blockedEmail)).status >= 400);
    assert.equal(deliveries.length, before);
    await pg.query('SELECT set_profile_platform_sms_stop($1,true)', [suppressed.customer.phone]);
    await enroll(suppressed, cleanEmail);
    assert.equal((await reply(suppressed.threadId)).body.emailNotificationStatus, 'accepted');
    assert.equal(deliveries.length, before + 2);
    await pg.query("INSERT INTO email_sends(to_email,status,delivery_status) VALUES($1,'sent','complained')", [cleanEmail]);
    const stopped = await reply(suppressed.threadId);
    assert.equal(stopped.body.status, 'sent');
    assert.equal(stopped.body.emailNotificationStatus, 'suppressed');
    assert.equal(deliveries.length, before + 2);
  });

  await pass('Old unclaimed replies cannot be backfilled and revocation invalidates a reserved but unsent alert', async () => {
    const guarded = await customerFixture();
    const reserve = async () => {
      const { rows } = await asOwner(owner, () => pg.query(
        'SELECT reserve_profile_customer_reply($1,$2,$3,$4) AS reply', [profileId, guarded.threadId, randomUUID(), privateReply]
      ));
      return rows[0].reply.id;
    };
    const claim = async id => (await pg.query('SELECT claim_profile_hub_email_notification($1) AS result', [id])).rows[0].result;
    const allowed = async id => (await pg.query('SELECT profile_hub_email_notification_allowed($1) AS ok', [id])).rows[0].ok;
    const earlier = await reserve();
    const approvedId = await enroll(guarded, mailbox('race'));
    assert.ok(!(await claim(earlier))?.claimed);
    const subsequent = await reserve();
    assert.equal((await claim(subsequent)).claimed, true);
    assert.equal((await claim(subsequent)).claimed, false);
    assert.equal(await allowed(subsequent), true);
    await guarded.call('disable_email_alerts', { requestId: approvedId });
    assert.equal(await allowed(subsequent), false);
  });

  await pass('Closing a confirmed conversation cancels email and a new message cannot restore old consent', async () => {
    await enroll(other, mailbox('close'));
    const before = deliveries.length;
    assert.equal((await other.call('close_conversation', { requestId: randomUUID() })).body.closed, true);
    assert.ok((await reply(other.threadId)).status >= 400);
    const reopened = await other.call('send_message', {
      message: 'A new conversation', notificationVersion: 3, notificationConsent: false, requestId: randomUUID(),
    });
    assert.equal(reopened.body.emailAlerts.status, 'off');
    assert.equal((await reply(other.threadId)).body.status, 'sent');
    assert.equal(deliveries.length, before);
  });

  await pass('Expired, provider-rejected and brute-forced email codes cannot enroll a customer', async () => {
    const expired = await customerFixture();
    const challenge = (await expired.ask(mailbox('expired'))).body.emailAlerts.challengeId;
    const code = confirmationCode(deliveries.at(-1));
    await pg.query("UPDATE profile_hub_email_enrollments SET expires_at=now()-interval '1 second' WHERE id=$1", [challenge]);
    assert.ok((await expired.confirm(challenge, code)).status >= 400);
    const rejected = await customerFixture();
    providerFailure = 'rejected';
    assert.ok((await rejected.ask(mailbox('rejected'))).status >= 400);
    providerFailure = undefined;
    assert.equal((await rejected.call('conversation')).body.emailAlerts.status, 'off');
    const locked = await customerFixture();
    const pending = await locked.ask(mailbox('locked'));
    const id = pending.body.emailAlerts.challengeId, actual = confirmationCode(deliveries.at(-1));
    for (let i = 0; i < 5; i++) assert.ok((await locked.confirm(id, actual === '000000' ? '111111' : '000000')).status >= 400);
    assert.ok((await locked.confirm(id, actual)).status >= 400);
  });

  await pass('An ambiguous email delivery still saves the owner reply and retry never re-sends it', async () => {
    const timeout = await customerFixture();
    await enroll(timeout, mailbox('timeout'));
    const before = deliveries.length, key = randomUUID();
    providerFailure = 'timeout';
    const first = await reply(timeout.threadId, key);
    providerFailure = undefined;
    assert.equal(first.status, 200);
    assert.equal(first.body.status, 'sent');
    assert.equal(first.body.emailNotificationStatus, 'unconfirmed');
    assert.equal(deliveries.length, before + 1);
    const retry = await reply(timeout.threadId, key);
    assert.equal(retry.body.duplicate, true);
    assert.equal(deliveries.length, before + 1);
  });
};

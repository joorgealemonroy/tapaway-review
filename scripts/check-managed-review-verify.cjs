// Exercises the same HTTP entry point and PostgreSQL RPCs as the live hub.
// Only the Twilio connection is replaced with a six-digit test provider.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

exports.runManagedVerify = async function ({ pg, profileId, otherProfile, makeState, nextPhone, pass }) {
  const accountSid = 'AC' + '1'.repeat(32);
  const serviceSid = 'VA' + '2'.repeat(32);
  const state = await makeState();
  const records = new Map();
  let starts = 0, checks = 0, mode = '';
  function providerReply(object, status = 200) { return new Response(JSON.stringify(object), { status }); }
  state.context.fetch = async (url, options) => {
    const form = new URLSearchParams(options.body);
    assert.equal(options.headers.Authorization, 'Basic ' + Buffer.from(accountSid + ':' + state.env.TWILIO_AUTH_TOKEN).toString('base64'));
    const base = 'https://verify.twilio.com/v2/Services/' + serviceSid;
    if (url === base + '/Verifications') {
      starts++;
      assert.equal(form.get('Channel'), 'sms');
      assert.equal(form.has('CustomCode'), false);
      const sid = 'VE' + randomUUID().replaceAll('-', '');
      const row = { account_sid: accountSid, service_sid: serviceSid, sid, channel:'sms', to:form.get('To'), status:'pending' };
      records.set(sid,row);
      return mode === 'reject' ? providerReply({},503) : providerReply(row,201);
    }
    assert.equal(url, base + '/VerificationCheck');
    assert.equal(form.has('To'), false);
    const row = records.get(form.get('VerificationSid'));
    assert.ok(row);
    checks++;
    if (form.get('Code') !== '854392') return providerReply(row);
    if (mode === 'mismatch') return providerReply({...row, sid:'VE' + '9'.repeat(32), status:'approved'});
    records.delete(row.sid);
    return providerReply({...row,status:'approved'});
  };
  const config = (profile = profileId) => state.call({action:'config', profileId:profile});
  const enabled = setting => pg.query('UPDATE profile_review_verify_settings SET enabled=$1 WHERE profile_id=$2',[setting,profileId]);
  const ask = phone => state.call({action:'request_code', phone, profileId, otpConsent:true, otpConsentVersion:2});
  const verify = (id, verificationId=randomUUID(), code='854392', profile=profileId) => state.call({action:'verify_code', profileId:profile, challengeId:id, verificationId, code});
  await pg.query('INSERT INTO profile_review_verify_settings(profile_id,account_sid,service_sid,enabled) VALUES ($1,$2,$3,true)',[profileId,accountSid,serviceSid]);
  state.env.REVIEW_OTP_ENABLED='false';

  await pass('Verify settings are restricted to service role and explicitly enabled hubs',async()=>{
    for(const role of ['anon','authenticated']){
      await pg.exec('SET ROLE '+role);
      try {
        await assert.rejects(()=>pg.query('SELECT * FROM profile_review_verify_settings'),/permission denied/);
        await assert.rejects(()=>pg.query('SELECT get_profile_review_verify_settings($1)',[profileId]),/permission denied/);
        await assert.rejects(()=>pg.query('SELECT complete_managed_review_code($1,$1,NULL,NULL,$1,NULL)',[profileId]),/permission denied/);
      } finally { await pg.exec('RESET ROLE'); }
    }
    const cfg=(await config()).body;
    assert.equal(cfg.verificationAvailable,true);
    assert.equal(cfg.verificationProvider,'twilio_verify');
    assert.equal(cfg.contact.consentVersion,3);
    assert.ok(!JSON.stringify(cfg).includes(serviceSid));
    assert.equal((await config(otherProfile)).body.verificationAvailable,false);
    delete state.env.TWILIO_AUTH_TOKEN;
    assert.equal((await config()).body.verificationAvailable,false);
    assert.equal((await ask(nextPhone())).status,503);assert.equal(starts,0);
    state.env.TWILIO_AUTH_TOKEN='fixture-signing';
    // Canada, Jamaica, the UK and shared toll-free numbers must never cause a provider request.
    for (const phone of ['+14165550123', '+18765550123', '+442071838750', '+18005550123']) {
      assert.equal((await ask(phone)).status, 400);
    }
    assert.equal(starts, 0);
  });
  await pass('Verify is bound to hub, phone, provider SID, approval, and one verification action',async()=>{
    const phone=nextPhone(), sent=await ask(phone);assert.equal(sent.status,200);
    const id=sent.body.challengeId, key=randomUUID();
    assert.equal((await verify(id,key,'854392',otherProfile)).status,400);assert.equal(checks,0);
    assert.equal((await verify(id,key,'111111')).status,400);
    mode='mismatch';assert.equal((await verify(id,key)).status,503);mode='';
    const success=await verify(id,key), priorChecks=checks;assert.equal(success.status,200);assert.equal(success.body.maskedPhone.slice(-4),phone.slice(-4));
    const replay=await verify(id,key);assert.equal(replay.body.token,success.body.token);assert.equal(checks,priorChecks);
    assert.equal((await verify(id,randomUUID())).status,400);
    assert.equal((await verify(id,key,'111111')).status,400);assert.equal(checks,priorChecks);
    const threadArgs={action:'send_message',profileId,token:success.body.token,message:'Question',notificationConsent:true,notificationVersion:2,requestId:randomUUID()};
    assert.equal((await state.call(threadArgs)).status,400);
    assert.equal((await state.call({...threadArgs,notificationVersion:3})).status,400);
    assert.equal((await state.call({action:'save',profileId,token:success.body.token,rating:5,contactConsent:true,contactVersion:2,marketingConsent:false,submissionId:randomUUID()})).status,400);
  });
  await pass('Five wrong guesses exhaust a Verify challenge before additional provider requests',async()=>{
    const sent=await ask(nextPhone()),before=checks;
    for(let i=0;i<5;i++)assert.equal((await verify(sent.body.challengeId,randomUUID(),'111111')).status,400);
    assert.equal((await verify(sent.body.challengeId)).status,400);
    assert.equal(checks,before+5);
  });
  await pass('STOP, expiry and provider unavailability grant no verification and never fall back',async()=>{
    const phone=nextPhone(),sent=await ask(phone),before=checks;
    await pg.query('SELECT set_profile_platform_sms_stop($1,true)',[phone]);
    assert.equal((await verify(sent.body.challengeId)).status,400);
    assert.equal(checks,before);
    const expired=await ask(nextPhone());
    await pg.query("UPDATE profile_review_challenges SET expires_at=now()-interval '1 second' WHERE id=$1",[expired.body.challengeId]);
    assert.equal((await verify(expired.body.challengeId)).status,400);assert.equal(checks,before);
    const beforeStarts=starts;mode='reject';state.env.REVIEW_OTP_ENABLED='true';
    assert.equal((await ask(nextPhone())).status,503);assert.equal(starts,beforeStarts+1);mode='';
  });
  await pass('Switching new requests back preserves outstanding Verify checks and existing identities',async()=>{
    const phone=nextPhone(),start=await ask(phone);assert.equal(start.status,200);
    const before=starts;assert.equal((await ask(phone)).status,429);assert.equal(starts,before);
    await enabled(false);assert.equal((await config()).body.verificationProvider,'tapaway');
    assert.equal((await verify(start.body.challengeId)).status,200);
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM profile_review_identities WHERE profile_id=$1 AND phone=$2',[profileId,phone])).rows[0].n,1);
  });
};

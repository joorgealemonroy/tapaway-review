// Actual review edge handler plus isolated PostgreSQL; all SMS traffic is mocked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { PGlite } = require(path.join(process.env.QA_MODULES, '@electric-sql/pglite'));
const { environment, load, request } = require('./check-personal-commerce.cjs');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const uid = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hash = value => createHash('sha256').update(value).digest('hex');
let checks = 0;
const pass = async (name, work) => { await work(); console.log('PASS ' + name); checks++; };

(async () => {
  const pg = new PGlite();
  try {
    await pg.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role',true) $$;
      CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
      CREATE TABLE personal_profiles(id uuid PRIMARY KEY,username text,user_id uuid NOT NULL,subscription_status text DEFAULT 'active',is_approved boolean DEFAULT true,payment_state text DEFAULT 'paying',trial_ends_at timestamptz,created_at timestamptz DEFAULT now(),stripe_subscription_id text);
      CREATE TABLE personal_email_captures(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),profile_id uuid NOT NULL REFERENCES personal_profiles(id),name text,phone text,email text,message text,created_at timestamptz DEFAULT now(),sms_opt_in boolean DEFAULT false,sms_opt_in_at timestamptz,sms_marketing_opt_in boolean DEFAULT false,sms_marketing_opt_in_at timestamptz,sms_transactional_opt_in boolean DEFAULT false,sms_transactional_opt_in_at timestamptz);
      CREATE TABLE sms_campaigns(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),profile_id uuid NOT NULL REFERENCES personal_profiles(id),message text,recipient_count integer DEFAULT 0,success_count integer DEFAULT 0,failure_count integer DEFAULT 0,created_at timestamptz DEFAULT now());
      CREATE TABLE email_sends(to_email text NOT NULL, status text, delivery_status text);
      CREATE TABLE restaurant_sms_subscribers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),phone text,sms_opt_in boolean DEFAULT false,sms_opt_in_at timestamptz);
    `);
    for (const [file, name] of [
      ['supabase/migrations/20261021190000_hub_payment_requests.sql', 'hub_access_allowed'],
      ['supabase/migrations/20261021120000_launch_hardening.sql', 'personal_profile_is_active'],
      ['supabase/migrations/20261028031359_public_access_and_reservations.sql', 'guard_public_intake_authority'],
      ['supabase/migrations/20260920130000_intake_velocity_throttles.sql', 'throttle_public_intake'],
    ]) {
      const source = read(file), start = source.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
      assert.ok(start >= 0); await pg.exec(source.slice(start, source.indexOf('$$;', start) + 3));
      if (name.startsWith('guard_') || name.startsWith('throttle_')) await pg.exec(`CREATE TRIGGER fixture_${name} BEFORE INSERT ON personal_email_captures FOR EACH ROW EXECUTE FUNCTION ${name}()`);
    }
    for (const file of ['20261112060000_profile_locations_and_sms.sql', '20261123050000_profile_reviews.sql', '20261123060000_verified_profile_reviews.sql', '20261128190000_profile_customer_inbox.sql', '20261128190100_preserve_prior_sms_stop.sql','20261128230000_profile_hub_conversations.sql','20261201000100_profile_review_verify.sql','20261201000200_hub_only_review_consent.sql','20261201000300_hub_reply_alert_preferences.sql']) await pg.exec(read('supabase/migrations/' + file));
    const replyEmailMigration = read('supabase/migrations/20261202000100_hub_reply_email.sql');
    assert.equal(replyEmailMigration, read('drizzle/migrations/0061_hub_reply_email.sql'));
    // Rehearse the production upgrade with the existing AV Meals program already present.
    const avMeals = '45f38528-6c08-4d86-a095-54e1cdef73d9';
    await pg.query("INSERT INTO personal_profiles(id,username,user_id) VALUES($1,'avmeals',$2)", [avMeals, uid(1)]);
    await pg.query('INSERT INTO profile_review_settings(profile_id,enabled) VALUES($1,true)', [avMeals]);
    await pg.query(`INSERT INTO profile_sms_programs
      (profile_id,brand_name,frequency_text,terms_url,privacy_url,inbox_channel,inbox_enabled,reply_alert_preferences_enabled)
      VALUES ($1,'A.V. Meal Preps','Varies','https://example.invalid/terms','https://example.invalid/privacy','hub',true,true)`, [avMeals]);
    await pg.exec(replyEmailMigration);
    assert.equal(read('supabase/migrations/20261123060000_verified_profile_reviews.sql'), read('drizzle/migrations/0053_verified_profile_reviews.sql'));
    const a = uid(10), b = uid(11), off = uid(12), noSms = uid(13), owner = uid(1);
    for (const id of [a, b, off, noSms]) {
      await pg.query('INSERT INTO personal_profiles(id,user_id) VALUES($1,$2)', [id, owner]);
      await pg.query('INSERT INTO profile_review_settings(profile_id,enabled) VALUES($1,$2)', [id, id !== off]);
      if (id !== noSms) await pg.query("INSERT INTO profile_sms_programs(profile_id,brand_name,frequency_text,terms_url,privacy_url) VALUES($1,'A.V. Meal Preps','Message frequency varies.','https://example.invalid/terms','https://example.invalid/privacy')", [id]);
    }

    const parameters = {
      get_profile_review_delivery_settings: ['p_profile_id'],
      prepare_profile_review_code_check: ['p_profile_id','p_challenge_id','p_code_hash','p_verification_id','p_token_hash'],
      complete_managed_review_code: ['p_profile_id','p_challenge_id','p_verify_sid','p_code_hash','p_verification_id','p_token_hash'],
      mark_managed_review_code_sent: ['p_profile_id','p_challenge_id','p_account_sid','p_service_sid','p_verify_sid'],
      get_profile_review_config: ['p_profile_id'],
      profile_hub_customer_action: ['p_profile_id','p_token_hash','p_action','p_body','p_request_id','p_notify','p_consent_version','p_user_agent'],
      create_profile_review_challenge: ['p_profile_id','p_phone','p_challenge_id','p_code_hash','p_otp_consent','p_otp_consent_version','p_user_agent'],
      mark_profile_review_code_sent: ['p_profile_id','p_challenge_id'],
      profile_review_otp_allowed: ['p_phone'], suppress_profile_review_otp: ['p_phone'], set_profile_platform_sms_stop: ['p_phone','p_stop'],
      verify_profile_review_challenge: ['p_profile_id','p_challenge_id','p_code_hash','p_verification_id','p_token_hash'],
      get_profile_review_session: ['p_profile_id','p_token_hash'],
      save_verified_profile_review_with_contact: ['p_profile_id','p_token_hash','p_rating','p_comment','p_submission_id','p_request_hash','p_marketing_consent','p_consent_version','p_user_agent','p_contact_consent','p_contact_version'],
    };
    async function makeState() {
      const s = environment();
      Object.assign(s.env, { SUPABASE_URL:'https://database.invalid', TWILIO_API_KEY:'fixture', TWILIO_AUTH_TOKEN:'fixture-signing', TWILIO_FROM_NUMBER:'+12025550180', REVIEW_OTP_ENABLED:'true' });
      const original = s.db.rpc.bind(s.db);
      s.db.rpc = async (name, args) => {
        if (!parameters[name]) return original(name, args);
        try {
          const values = parameters[name].map(key => args[key]);
          const data = (await pg.query(`SELECT public.${name}(${values.map((_, i) => '$' + (i+1)).join(',')}) data`, values)).rows[0].data;
          return { data, error:null };
        } catch (error) { return { data:null, error:{ code:error.code, message:error.message } }; }
      };
      s.messages = [];
      s.context.fetch = async (url, init) => {
        assert.equal(url, 'https://connector-gateway.lovable.dev/twilio/Messages.json');
        const form = new URLSearchParams(init.body); s.messages.push(form);
        if (s.providerStop) return new Response(JSON.stringify({code:21610}), {status:400});
        if (s.providerFailure) return new Response('{}', {status:503});
        return new Response(JSON.stringify({sid:'SM00000000000000000000000000000001'}), {status:201});
      };
      const handler = await load('supabase/functions/profile-review/index.ts', s);
      s.call = async body => { const response = await handler(request(body)); return {status:response.status, body:await response.json()}; };
      return s;
    }
    const s = await makeState();
    let phoneCounter = 1000;
    const nextPhone = () => '+1661555' + String(phoneCounter++);
    const ask = (state, phone, profileId = a) => state.call({action:'request_code',profileId,phone,otpConsent:true,otpConsentVersion:1});
    const codeFor = (state, phone) => state.messages.filter(m => m.get('To') === phone).at(-1).get('Body').match(/\b\d{6}\b/)[0];
    const verify = (state, sent, phone, profileId = a, verificationId = randomUUID(), code = codeFor(state, phone)) => state.call({action:'verify_code',profileId,challengeId:sent.body.challengeId,code,verificationId});
    async function identity(state = s, profileId = a) { const phone = nextPhone(); const sent = await ask(state,phone,profileId); assert.equal(sent.status,200); const verified = await verify(state,sent,phone,profileId); assert.equal(verified.status,200); return {phone,sent,...verified.body}; }
    const save = (reviewer, extra = {}, profileId = a, state = s) => state.call({action:'save',profileId,token:reviewer.token,rating:4,comment:'Helpful feedback',submissionId:randomUUID(),marketingConsent:false,...extra});
    const feed = profile => pg.query('SELECT get_public_profile_reviews($1,20,0) data',[profile]).then(r=>r.rows[0].data);
    const count = async table => (await pg.query(`SELECT count(*)::int n FROM ${table}`)).rows[0].n;

    await pass('New schema locks private phone proofs and disables the old anonymous submission path', async () => {
      for (const role of ['anon','authenticated']) {
        await pg.exec(`SET ROLE ${role}`);
        try {
          for (const table of ['profile_review_identities','profile_review_challenges','profile_review_sessions','profile_review_writes','profile_review_otp_suppressions']) await assert.rejects(()=>pg.query(`SELECT * FROM ${table}`),/permission denied/);
          await assert.rejects(()=>pg.query('SELECT submit_profile_review($1,5,NULL,$2,$3)',[a,uid(30),uid(31)]),/permission denied/);
          await assert.rejects(()=>pg.query('SELECT get_profile_review_session($1,$2)',[a,'a'.repeat(64)]),/permission denied/);
          await assert.rejects(()=>pg.query('SELECT get_profile_review_delivery_settings($1)',[a]),/permission denied/);
        } finally { await pg.exec('RESET ROLE'); }
      }
      await assert.rejects(()=>pg.query('SELECT submit_profile_review($1,5,NULL,$2,$3)',[a,uid(30),uid(31)]),/Verify your phone/);
    });

    await pass('Read-only config and disabled OTP sender never send texts or create accounts', async () => {
      const cfg = await s.call({action:'config',profileId:a});
      assert.equal(cfg.status,200); assert.equal(cfg.body.verificationAvailable,true); assert.match(cfg.body.sms.consentText,/offers/); assert.match(cfg.body.sms.consentText,/HELP/);
      assert.match(cfg.body.otpConsentText,/Standard message and data rates/);
      s.env.REVIEW_OTP_ENABLED='false';
      assert.equal((await s.call({action:'config',profileId:a})).body.verificationAvailable,false);
      assert.equal((await ask(s,nextPhone())).status,503); assert.equal(s.messages.length,0); assert.equal(s.db.users.size,0);
      s.env.REVIEW_OTP_ENABLED='true';
      assert.equal((await s.call({action:'request_code',profileId:a,phone:nextPhone(),otpConsent:false,otpConsentVersion:1})).status,400);
      assert.equal((await ask(s,nextPhone(),off)).status,404); assert.equal(s.messages.length,0);
    });

    let reviewer;
    await pass('Verified phone access stores consent evidence and private hashes without enrolling anyone in marketing', async () => {
      reviewer = await identity();
      assert.match(reviewer.token,/^[a-f0-9]{64}$/); assert.equal(reviewer.review,null);
      const message = s.messages.at(-1); assert.equal(message.get('From'),s.env.TWILIO_FROM_NUMBER); assert.match(message.get('Body'),/^TapAway:/); assert.match(message.get('Body'),/Reply STOP/);
      const challenge = (await pg.query('SELECT * FROM profile_review_challenges WHERE id=$1',[reviewer.sent.body.challengeId])).rows[0];
      const cfg = (await s.call({action:'config',profileId:a})).body;
      assert.equal(challenge.otp_consent_text,cfg.otpConsentText); assert.equal(challenge.otp_consent_version,1); assert.ok(challenge.otp_consented_at); assert.ok(challenge.sent_at); assert.ok(challenge.consumed_at);
      assert.equal(challenge.code_hash.includes(codeFor(s,reviewer.phone)),false);
      assert.equal(challenge.session_hash,hash(reviewer.token)); assert.notEqual(challenge.session_hash,reviewer.token);
      assert.equal(await count('personal_email_captures'),0); assert.equal(await count('profile_sms_consent_events'),0); assert.equal(s.db.users.size,0);
    });

    await pass('One verified phone owns one review; session edits persist and public projections never contain its phone', async () => {
      const first = await save(reviewer,{rating:1,comment:null}); assert.equal(first.status,200); assert.equal(first.body.smsStatus,'not_requested'); assert.equal(first.body.review.phone_verified,true);
      const edited = await save(reviewer,{rating:5,comment:'🍲'.repeat(600)}); assert.equal(edited.status,200); assert.equal(edited.body.review.id,first.body.review.id);
      const publicFeed = await feed(a); assert.equal(publicFeed.total,1); assert.equal(publicFeed.average,5); assert.equal(publicFeed.reviews[0].phone_verified,true);
      assert.ok(!JSON.stringify(publicFeed).includes(reviewer.phone)); assert.ok(!JSON.stringify(publicFeed).includes(reviewer.token));
      assert.deepEqual(Object.keys(publicFeed.reviews[0]).sort(),['comment','created_at','id','phone_verified','rating','updated_at']);
      const own = await s.call({action:'session',profileId:a,token:reviewer.token}); assert.equal(own.status,200); assert.equal(own.body.review.id,first.body.review.id);
      assert.equal((await s.call({action:'session',profileId:b,token:reviewer.token})).status,401);
      assert.equal((await save(reviewer,{},b)).status,401);
      assert.equal((await save({...reviewer,token:'f'.repeat(64)})).status,401);
      assert.equal((await save(reviewer,{rating:6})).status,400);
      assert.equal((await save(reviewer,{comment:'🍲'.repeat(601)})).status,400);
    });

    await pass('Idempotent saves do not duplicate consent or replay an older edit over a newer one', async () => {
      const submissionId=randomUUID();
      const first=await save(reviewer,{submissionId,rating:2,comment:'First edit'});
      const second=await save(reviewer,{rating:4,comment:'Latest edit'}); assert.equal(second.status,200);
      const retry=await save(reviewer,{submissionId,rating:2,comment:'First edit'}); assert.equal(retry.status,200); assert.equal(retry.body.review.rating,4); assert.equal(retry.body.review.comment,'Latest edit');
      assert.equal((await save(reviewer,{submissionId,rating:3,comment:'Changed request'})).status,400); assert.equal((await feed(a)).total,1);
      assert.equal(first.body.review.id,retry.body.review.id);
    });

    await pass('Fresh OTP recovers the same review and revokes old tokens; verification retries reuse only their original request', async () => {
      await pg.query("UPDATE profile_review_challenges SET created_at=now()-interval '61 seconds' WHERE phone=$1",[reviewer.phone]);
      const sent=await ask(s,reviewer.phone); assert.equal(sent.status,200);
      const verificationId=randomUUID();
      const fresh=await verify(s,sent,reviewer.phone,a,verificationId); assert.equal(fresh.status,200); assert.equal(fresh.body.review.comment,'Latest edit');
      const retry=await verify(s,sent,reviewer.phone,a,verificationId); assert.equal(retry.status,200); assert.equal(retry.body.token,fresh.body.token);
      assert.equal((await verify(s,sent,reviewer.phone,a,randomUUID())).status,400);
      assert.equal((await s.call({action:'session',profileId:a,token:reviewer.token})).status,401);
      reviewer.token=fresh.body.token;
      await pg.query("UPDATE profile_review_sessions SET expires_at=now()-interval '1 second' WHERE token_hash=$1",[hash(reviewer.token)]);
      assert.equal((await save(reviewer)).status,401);
    });

    await pass('Wrong codes persist a five-attempt lock, expiry prevents reuse, and unconfirmed provider sends cannot verify', async () => {
      const state=await makeState(), phone=nextPhone(), sent=await ask(state,phone); assert.equal(sent.status,200);
      for(let i=0;i<5;i++)assert.equal((await verify(state,sent,phone,a,randomUUID(),'000000')).status,400);
      assert.equal((await verify(state,sent,phone)).status,400);
      assert.equal((await pg.query('SELECT attempts FROM profile_review_challenges WHERE id=$1',[sent.body.challengeId])).rows[0].attempts,5);
      const phone2=nextPhone(), sent2=await ask(state,phone2);
      await pg.query("UPDATE profile_review_challenges SET expires_at=now()-interval '1 second' WHERE id=$1",[sent2.body.challengeId]);
      assert.equal((await verify(state,sent2,phone2)).status,400);
      state.providerFailure=true; const phone3=nextPhone(); assert.equal((await ask(state,phone3)).status,503);
      assert.equal((await pg.query('SELECT sent_at FROM profile_review_challenges WHERE phone=$1',[phone3])).rows[0].sent_at,null);
    });

    await pass('OTP limits survive a new worker and rotating challenges; recorded global STOP and provider STOP prevent resend', async () => {
      const state=await makeState(), phone=nextPhone(); assert.equal((await ask(state,phone)).status,200);
      const replacement=await makeState(); assert.equal((await ask(replacement,phone)).status,429); assert.equal(replacement.messages.length,0);
      const stopped=nextPhone(); await pg.query('SELECT suppress_profile_review_otp($1)',[stopped]);
      assert.equal((await ask(state,stopped)).status,400);
      const legacy=nextPhone(); await pg.query('INSERT INTO personal_email_captures(profile_id,phone,sms_opt_in,sms_opt_in_at) VALUES($1,$2,false,now())',[noSms,legacy]);
      assert.equal((await ask(state,legacy)).status,400);
      const carrier=nextPhone(); state.providerStop=true; assert.equal((await ask(state,carrier)).status,503);
      assert.equal((await pg.query('SELECT profile_review_otp_allowed($1) ok',[carrier])).rows[0].ok,false);
    });

    await pass('Optional offers signup is a separate auditable grant and works while merchant sending is pending', async () => {
      reviewer=await identity(); const initial=await save(reviewer,{marketingConsent:false}); assert.equal(initial.status,200);
      const before=await count('profile_sms_consent_events'); const messages=s.messages.length;
      const opted=await save(reviewer,{marketingConsent:true,consentVersion:1}); assert.equal(opted.status,200); assert.equal(opted.body.smsStatus,'subscribed');
      assert.equal(s.messages.length,messages,'A review opt-in must never send a promotion');
      const contact=(await pg.query('SELECT * FROM profile_sms_contacts WHERE profile_id=$1 AND phone=$2',[a,reviewer.phone])).rows[0];
      assert.equal(contact.offers_opt_in,true); assert.equal(contact.ordering_opt_in,false); assert.equal(contact.offers_consent_version,1);
      const event=(await pg.query("SELECT * FROM profile_sms_consent_events WHERE contact_id=$1 AND topic='offers'",[contact.id])).rows[0];
      assert.equal(event.consent_text,(await s.call({action:'config',profileId:a})).body.sms.consentText); assert.equal(event.consent_terms_url,'https://example.invalid/terms'); assert.equal(event.consent_privacy_url,'https://example.invalid/privacy');
      assert.match(event.source,/^verified-review:/); assert.equal(await count('profile_sms_consent_events'),before+1);
      assert.equal((await pg.query("SELECT count(*)::int n FROM get_profile_location_sms_recipients($1,'offers',NULL)",[a])).rows[0].n,1);
      assert.equal((await pg.query("SELECT count(*)::int n FROM get_profile_location_sms_recipients($1,'ordering',NULL)",[a])).rows[0].n,0);
      assert.equal((await pg.query("SELECT profile_location_sms_recipient_allowed($1,$2,'offers',NULL,'+16615550999') ok",[a,reviewer.phone])).rows[0].ok,false,'Pending merchant sender cannot send');
      const same=await save(reviewer,{marketingConsent:true,consentVersion:1}); assert.equal(same.body.smsStatus,'already_subscribed');
      assert.equal(await count('profile_sms_consent_events'),before+1);
    });

    await pass('Optional signup failure or stale consent cannot block the review and STOP is never silently undone', async () => {
      const noProgram=await identity(s,noSms); const absent=await save(noProgram,{marketingConsent:true,consentVersion:1},noSms); assert.equal(absent.status,200); assert.equal(absent.body.smsStatus,'unavailable');
      const stale=await save(reviewer,{marketingConsent:true,consentVersion:999}); assert.equal(stale.status,200); assert.equal(stale.body.smsStatus,'consent_changed');
      await pg.query("UPDATE profile_sms_programs SET sender_number='+16615550999' WHERE profile_id=$1",[a]);
      await pg.query('SELECT revoke_profile_location_sms($1,$2)',['+16615550999',reviewer.phone]);
      const stopped=await save(reviewer,{rating:3,marketingConsent:true,consentVersion:1}); assert.equal(stopped.status,200); assert.equal(stopped.body.smsStatus,'suppressed');
      const contact=(await pg.query('SELECT * FROM profile_sms_contacts WHERE profile_id=$1 AND phone=$2',[a,reviewer.phone])).rows[0]; assert.ok(contact.opted_out_at); assert.equal(contact.offers_opt_in,false);
      assert.equal((await pg.query("SELECT count(*)::int n FROM get_profile_location_sms_recipients($1,'offers',NULL)",[a])).rows[0].n,0);
      assert.equal((await pg.query('SELECT profile_review_otp_allowed($1) ok',[reviewer.phone])).rows[0].ok,true,'Dedicated merchant STOP does not revoke a distinct TapAway OTP sender');
      const unchanged=await save(reviewer,{marketingConsent:false}); assert.equal(unchanged.status,200); assert.equal(unchanged.body.smsStatus,'not_requested');
      assert.ok((await pg.query('SELECT opted_out_at FROM profile_sms_contacts WHERE id=$1',[contact.id])).rows[0].opted_out_at);
    });

    await pass('Durable hourly, daily, and whole-hub OTP budgets reject rotating requests before any provider send', async () => {
      const hourly=nextPhone(), daily=nextPhone();
      const seed=async(phone,profile,age)=>pg.query(`INSERT INTO profile_review_challenges
        (id,profile_id,phone,code_hash,expires_at,otp_consent_version,otp_consent_text,created_at)
        VALUES($1,$2,$3,$4,now()+interval '5 minutes',1,'Fixture consent',now()-$5::interval)`,[randomUUID(),profile,phone,'c'.repeat(64),age]);
      for(let i=0;i<5;i++)await seed(hourly,a,'2 minutes');
      for(let i=0;i<10;i++)await seed(daily,a,'2 hours');
      const issue=(phone,profile)=>pg.query('SELECT create_profile_review_challenge($1,$2,$3,$4,true,1,NULL)',[profile,phone,randomUUID(),'d'.repeat(64)]);
      await assert.rejects(()=>issue(hourly,a),error=>error.code==='P0001');
      await assert.rejects(()=>issue(daily,a),error=>error.code==='P0001');
      for(let i=0;i<100;i++)await seed(nextPhone(),b,'2 minutes');
      await assert.rejects(()=>issue(nextPhone(),b),error=>error.code==='P0001');
    });
    const asOwner = async (user, fn) => {
      await pg.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[user]);
      await pg.exec('SET ROLE authenticated');
      try { return await fn(); } finally { await pg.exec('RESET ROLE'); }
    };
    const threadFor = async phone => (await pg.query('SELECT * FROM profile_customer_threads WHERE profile_id=$1 AND phone=$2',[a,phone])).rows[0];
    let contactReviewer, contactThread;
    await pass('Review follow-up requires separate consent, stays private, and never enrolls marketing', async () => {
      assert.equal(read('supabase/migrations/20261128190000_profile_customer_inbox.sql'),read('drizzle/migrations/0054_profile_customer_inbox.sql'));
      await pg.query('UPDATE profile_sms_programs SET inbox_enabled=true WHERE profile_id=$1',[a]);
      contactReviewer=await identity();
      await save(contactReviewer,{contactConsent:false});
      assert.equal(await threadFor(contactReviewer.phone),undefined);
      const result=await save(contactReviewer,{rating:1,contactConsent:true,contactVersion:1});
      assert.equal(result.status,200); assert.equal(result.body.contactStatus,'allowed');
      contactThread=await threadFor(contactReviewer.phone);
      assert.ok(contactThread.review_contact_consent_at);
      assert.equal((await pg.query('SELECT * FROM profile_sms_contacts WHERE profile_id=$1 AND phone=$2',[a,contactReviewer.phone])).rows.length,0);
      assert.ok(!JSON.stringify(await feed(a)).includes(contactReviewer.phone));
      const session=await s.call({action:'session',profileId:a,token:contactReviewer.token}); assert.equal(session.body.contactConsent,true);
      assert.equal((await save(contactReviewer,{contactConsent:true,contactVersion:2})).status,400);
      for(const role of ['anon','authenticated']) { await pg.exec('SET ROLE '+role); try {
        for(const table of ['profile_customer_threads','profile_customer_messages','profile_review_contact_events']) await assert.rejects(()=>pg.query('SELECT * FROM '+table),/permission denied/);
      } finally {await pg.exec('RESET ROLE');} }
    });
    await pass('Only the hub owner can read conversations; pending senders cannot send',async()=>{
      await assert.rejects(()=>asOwner(uid(999),()=>pg.query('SELECT get_profile_customer_inbox($1,$2,0)',[a,contactThread.id])),/Forbidden/);
      const inbox=await asOwner(owner,()=>pg.query('SELECT get_profile_customer_inbox($1,$2,0) data',[a,contactThread.id]));
      assert.equal(inbox.rows[0].data.senderReady,false);
      assert.equal(inbox.rows[0].data.threads.find(t=>t.id===contactThread.id).review.rating,1);
      await assert.rejects(()=>asOwner(owner,()=>pg.query('SELECT reserve_profile_customer_reply($1,$2,$3,$4)',[a,contactThread.id,randomUUID(),'How can we help?'])),/setup is pending/);
      await pg.query("UPDATE profile_sms_programs SET sender_status='ready',registration_reference='test-registration',sender_verified_at=now(),opt_out_webhook_verified_at=now(),two_way_verified_at=now() WHERE profile_id=$1",[a]);
    });
    await pass('Replies are scoped and idempotent; revoked review permission is enforced at dispatch',async()=>{
      const key=randomUUID();
      const reserve=()=>asOwner(owner,()=>pg.query('SELECT reserve_profile_customer_reply($1,$2,$3,$4) data',[a,contactThread.id,key,'How can we help?'])).then(r=>r.rows[0].data);
      const first=await reserve(), retry=await reserve(); assert.equal(first.created,true);assert.equal(retry.created,false);assert.equal(first.id,retry.id);assert.equal(first.to,contactReviewer.phone);assert.match(first.body,/^A.V. Meal Preps:/);
      assert.equal((await pg.query('SELECT profile_customer_send_allowed($1,$2) allowed',[first.id,'+16615550999'])).rows[0].allowed,true);
      await assert.rejects(()=>asOwner(owner,()=>pg.query('SELECT reserve_profile_customer_reply($1,$2,$3,$4)',[b,contactThread.id,randomUUID(),'Wrong hub'])),/Conversation unavailable/);
      const revoked=await save(contactReviewer,{contactConsent:false,contactVersion:1});assert.equal(revoked.body.contactStatus,'off');
      assert.equal((await pg.query('SELECT profile_customer_send_allowed($1,$2) allowed',[first.id,'+16615550999'])).rows[0].allowed,false);
      assert.equal((await s.call({action:'session',profileId:a,token:contactReviewer.token})).body.contactConsent,false);
    });
    const inbound=(phone,sid,body,event='message',sender='+16615550999')=>pg.query('SELECT receive_profile_customer_message($1,$2,$3,$4,$5) result',[sender,phone,sid,body,event]);
    await pass('Inbound questions deduplicate by provider ID; STOP and START affect service permission only',async()=>{
      const phone=nextPhone(),sid='SM'+'c'.repeat(32);
      await inbound(phone,sid,'Is pickup available?'); await inbound(phone,sid,'Is pickup available?');
      const t=await threadFor(phone);assert.ok(t.support_consent_at);
      assert.equal((await pg.query('SELECT count(*)::int n FROM profile_customer_messages WHERE thread_id=$1',[t.id])).rows[0].n,1);
      await inbound(phone,'','STOP','stop');await inbound(phone,'SM'+'d'.repeat(32),'Hi');
      assert.ok((await threadFor(phone)).opted_out_at);
      await assert.rejects(()=>asOwner(owner,()=>pg.query('SELECT reserve_profile_customer_reply($1,$2,$3,$4)',[a,t.id,randomUUID(),'Hello'])),/not allowed contact or has opted out/);
      await inbound(phone,'','START','start');const restarted=await threadFor(phone);assert.equal(restarted.opted_out_at,null);assert.ok(restarted.support_consent_at);
      assert.equal((await pg.query('SELECT count(*)::int n FROM profile_sms_contacts WHERE profile_id=$1 AND phone=$2',[a,phone])).rows[0].n,0);
      assert.equal((await inbound(phone,'SM'+'e'.repeat(32),'wrong destination','message','+16615550000')).rows[0].result,false);
    });
    await pass('STOP before any review consent is durable and cannot be cleared by saving or editing a review',async()=>{
      await inbound(contactReviewer.phone,'','STOP','stop');
      const blocked=await save(contactReviewer,{contactConsent:true,contactVersion:1});assert.equal(blocked.body.contactStatus,'suppressed');
      assert.ok((await threadFor(contactReviewer.phone)).opted_out_at);
    });
    await pass('A pre-inbox marketing STOP is inherited by incoming questions until signed START',async()=>{
      const reviewer=await identity();await save(reviewer,{marketingConsent:true,consentVersion:1});
      await pg.query("SELECT revoke_profile_location_sms('+16615550999',$1)",[reviewer.phone]);
      assert.equal(await threadFor(reviewer.phone),undefined);
      await inbound(reviewer.phone,'SM'+'8'.repeat(32),'A question after old STOP');assert.ok((await threadFor(reviewer.phone)).opted_out_at);
      await inbound(reviewer.phone,'','START','start');await inbound(reviewer.phone,'SM'+'9'.repeat(32),'Thanks');assert.equal((await threadFor(reviewer.phone)).opted_out_at,null);
    });
    await pass('Delivery receipts are sender/recipient scoped and terminal states cannot regress',async()=>{
      const row=(await pg.query("SELECT * FROM profile_customer_messages WHERE direction='outbound' LIMIT 1")).rows[0];
      const sid='SM'+'f'.repeat(32);await pg.query("UPDATE profile_customer_messages SET provider_sid=$1,status='accepted' WHERE id=$2",[sid,row.id]);
      assert.equal((await pg.query("SELECT update_profile_customer_delivery('+16615550000',$1,$2,'delivered') ok",[contactReviewer.phone,sid])).rows[0].ok,false);
      assert.equal((await pg.query("SELECT update_profile_customer_delivery('+16615550999',$1,$2,'delivered') ok",[contactReviewer.phone,sid])).rows[0].ok,true);
      await pg.query("SELECT update_profile_customer_delivery('+16615550999',$1,$2,'sent')",[contactReviewer.phone,sid]);
      assert.equal((await pg.query('SELECT status FROM profile_customer_messages WHERE id=$1',[row.id])).rows[0].status,'delivered');
    });

    let webReviewer, webThread, webReply;
    const customer = (who,action,extra={}) => s.call({action,profileId:a,token:who.token,...extra});
    const hubThread = async who => (await pg.query('SELECT t.* FROM profile_hub_threads t JOIN profile_review_identities i ON i.id=t.identity_id WHERE t.profile_id=$1 AND i.phone=$2',[a,who.phone])).rows[0];
    const webSend = (thread,body='We can help!',key=randomUUID(),user=owner,profile=a) => asOwner(user,()=>pg.query('SELECT reserve_profile_customer_reply($1,$2,$3,$4) data',[profile,thread,key,body])).then(r=>r.rows[0].data);
    await pass('Hub conversations require verified capabilities; no business number or marketing permission is required',async()=>{
      assert.equal(read('drizzle/migrations/0056_profile_hub_conversations.sql'),read('supabase/migrations/20261128230000_profile_hub_conversations.sql'));
      await pg.query("UPDATE profile_sms_programs SET inbox_channel='hub',sender_status='pending',sender_number=NULL WHERE profile_id=$1",[a]);
      await pg.query("UPDATE personal_profiles SET username='avmeals' WHERE id=$1",[a]);
      webReviewer=await identity();
      assert.equal((await customer(webReviewer,'conversation')).body.messages.length,0);
      assert.equal((await customer({token:'0'.repeat(64)},'conversation')).status,401);
      assert.equal((await s.call({action:'conversation',profileId:b,token:webReviewer.token})).status,503);
      const cfg=(await s.call({action:'config',profileId:a})).body;assert.equal(cfg.contact.channel,'hub');assert.equal(cfg.contact.consentVersion,2);
      assert.equal((await save(webReviewer,{contactConsent:true,contactVersion:1})).status,400);
      assert.equal((await save(webReviewer,{contactConsent:true,contactVersion:2})).body.contactStatus,'allowed');
      webThread=await hubThread(webReviewer);assert.equal(webThread.review_contact_allowed,true);
      assert.equal((await pg.query('SELECT count(*)::int n FROM profile_sms_contacts WHERE profile_id=$1 AND phone=$2',[a,webReviewer.phone])).rows[0].n,0);
      webReply=await webSend(webThread.id);assert.equal(webReply.channel,'hub');assert.equal(webReply.status,'sent');
      const messages=(await customer(webReviewer,'conversation')).body.messages;assert.equal(messages.length,1);assert.equal(messages[0].body,'We can help!');
      assert.ok(!JSON.stringify(await feed(a)).includes('We can help!'));
      for(const role of ['anon','authenticated']){await pg.exec('SET ROLE '+role);try{for(const table of ['profile_hub_threads','profile_hub_messages','profile_hub_contact_events','profile_hub_notifications'])await assert.rejects(()=>pg.query('SELECT * FROM '+table),/permission denied/);await assert.rejects(()=>pg.query("SELECT profile_hub_customer_action($1,$2,'conversation')",[a,hash(webReviewer.token)]),/permission denied/);}finally{await pg.exec('RESET ROLE');}}
    });
    await pass('Hub replies and questions are scoped, idempotent and recover after reconnecting',async()=>{
      await assert.rejects(()=>webSend(webThread.id,'Wrong owner',randomUUID(),uid(999)),/Forbidden/);
      await assert.rejects(()=>webSend(webThread.id,'Wrong profile',randomUUID(),owner,b),/Conversation unavailable/);
      const key=randomUUID();const first=await webSend(webThread.id,'Another reply',key),retry=await webSend(webThread.id,'Another reply',key);assert.equal(first.id,retry.id);assert.equal(retry.created,false);
      await assert.rejects(()=>webSend(webThread.id,'Changed body',key),/already submitted/);
      const question={requestId:randomUUID(),message:'Can I pick up tomorrow?',notificationConsent:true,notificationVersion:2};
      assert.equal((await customer(webReviewer,'send_message',question)).status,200);assert.equal((await customer(webReviewer,'send_message',question)).status,200);
      assert.equal((await pg.query("SELECT count(*)::int n FROM profile_hub_messages WHERE thread_id=$1 AND direction='inbound'",[webThread.id])).rows[0].n,1);
      const inbox=(await asOwner(owner,()=>pg.query('SELECT get_profile_customer_inbox($1,$2,0) data',[a,webThread.id]))).rows[0].data;
      assert.equal(inbox.channel,'hub');assert.equal(inbox.senderReady,true);assert.equal(inbox.threads[0].unread,true);
      await asOwner(owner,()=>pg.query('SELECT mark_profile_customer_thread_read($1,$2)',[a,webThread.id]));
      assert.equal((await customer(webReviewer,'conversation')).body.messages.at(-1).status,'read');
      const stranger=await identity();assert.equal((await customer(stranger,'conversation')).body.messages.length,0);
    });
    await pass('Reply alerts have separate consent, single claims, rate limits, and global STOP protection',async()=>{
      const first=(await pg.query('SELECT claim_profile_hub_notification($1,true) data',[webReply.id])).rows[0].data;assert.equal(first.claimed,true);assert.equal(first.phone,webReviewer.phone);
      assert.equal((await pg.query('SELECT claim_profile_hub_notification($1,true) data',[webReply.id])).rows[0].data.claimed,false);
      const second=await webSend(webThread.id,'A quick detail');assert.equal((await pg.query('SELECT claim_profile_hub_notification($1,true) data',[second.id])).rows[0].data.status,'throttled');
      await pg.query('SELECT set_profile_platform_sms_stop($1,true)',[webReviewer.phone]);
      assert.equal((await pg.query('SELECT profile_hub_notification_allowed($1) ok',[webReply.id])).rows[0].ok,false);
      const afterStop=await customer(webReviewer,'conversation');assert.equal(afterStop.body.notifications,false);assert.equal(afterStop.body.closed,false);assert.ok(afterStop.body.messages.length>0);
      const id=randomUUID();await customer(webReviewer,'message_preferences',{requestId:id,notificationConsent:true,notificationVersion:2});assert.equal((await customer(webReviewer,'conversation')).body.notifications,false);
      assert.equal((await webSend(webThread.id,'You can still read this here')).status,'sent');
      await pg.query('SELECT set_profile_platform_sms_stop($1,false)',[webReviewer.phone]);assert.equal((await customer(webReviewer,'conversation')).body.notifications,false);
      await customer(webReviewer,'message_preferences',{requestId:randomUUID(),notificationConsent:true,notificationVersion:2});assert.equal((await customer(webReviewer,'conversation')).body.notifications,true);
    });
    await pass('Closing prevents owner replies and stale requests never reopen a conversation',async()=>{
      const key=randomUUID(),question={requestId:key,message:'Thanks',notificationConsent:true,notificationVersion:2};await customer(webReviewer,'send_message',question);
      await customer(webReviewer,'close_conversation',{requestId:randomUUID()});
      await assert.rejects(()=>webSend(webThread.id,'Closed'),/not allowed contact/);
      await customer(webReviewer,'send_message',question);assert.equal((await customer(webReviewer,'conversation')).body.closed,true);
      await customer(webReviewer,'send_message',{...question,requestId:randomUUID(),message:'A new question'});assert.equal((await customer(webReviewer,'conversation')).body.closed,false);
      assert.equal((await webSend(webThread.id,'Welcome back')).status,'sent');
    });
    await pass('TapAway updates remain gated by registration, exact marketing consent, and shared STOP',async()=>{
      assert.equal((await pg.query("SELECT profile_location_sms_recipient_allowed($1,$2,'offers',NULL,'+12025550180') ok",[a,webReviewer.phone])).rows[0].ok,false);
      await save(webReviewer,{marketingConsent:true,consentVersion:1});
      await pg.query("UPDATE profile_sms_programs SET platform_sms_status='ready',platform_registration_reference='isolated-test',platform_sms_verified_at=now() WHERE profile_id=$1",[a]);
      assert.equal((await pg.query("SELECT profile_location_sms_recipient_allowed($1,$2,'offers',NULL,'+12025550180') ok",[a,webReviewer.phone])).rows[0].ok,true);
      await pg.query('SELECT set_profile_platform_sms_stop($1,true)',[webReviewer.phone]);
      assert.equal((await pg.query("SELECT profile_location_sms_recipient_allowed($1,$2,'offers',NULL,'+12025550180') ok",[a,webReviewer.phone])).rows[0].ok,false);
    });
    await require('./check-managed-review-verify.cjs').runManagedVerify({pg,profileId:a,otherProfile:b,makeState,nextPhone,pass});
    await pass('Hub-only contact permission supports private replies without enrolling in SMS', async () => {
      const reviewer = await identity();
      await require('./check-hub-only-consent.cjs').runHubOnlyConsent({pg, profileId:a, tokenHash:hash(reviewer.token)});
    });
    assert.equal(read('drizzle/migrations/0059_hub_reply_alert_preferences.sql'), read('supabase/migrations/20261201000300_hub_reply_alert_preferences.sql'));
    const replyAlertReviewer = await identity();
    const legacyAlertReviewer = await identity(await makeState());
    await require('./check-reply-alert-preferences.cjs')({
      pg, profileId:a, otherProfileId:b, state:s, reviewer:replyAlertReviewer,
      legacyReviewer:legacyAlertReviewer, hubThread, webSend, pass,
    });
    await require('./check-reply-email.cjs')({ pg, makeState, identity, asOwner, owner, profileId: avMeals, otherProfileId: b, pass });
    console.log(`${checks} verified-review checks passed. No real messages or network access.`);
  } finally { await pg.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });

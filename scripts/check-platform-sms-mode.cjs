// Actual handlers and sender-mode guard; all database/provider boundaries are isolated.
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { build } = require('esbuild');
const { environment, request } = require('./check-personal-commerce.cjs');
const root = path.resolve(__dirname, '..');
const PROFILE = '55555555-5555-4555-8555-555555555555';
const PHONE = '+12025550180';
let checks = 0;
const pass = async (name, run) => { await run(); checks++; console.log('PASS ' + name); };

function state(mode = 'platform_only') {
  const s = environment();
  Object.assign(s.env, { SUPABASE_URL:'https://database.invalid', SUPABASE_ANON_KEY:'fixture', TWILIO_API_KEY:'fixture', TWILIO_AUTH_TOKEN:'fixture', TWILIO_FROM_NUMBER:PHONE, RESEND_API_KEY:'fixture', STRIPE_SECRET_KEY:'fixture', TAPAWAY_SMS_SENDER_MODE:mode });
  if (mode === undefined) delete s.env.TAPAWAY_SMS_SENDER_MODE;
  s.provider=[]; s.mail=[]; s.portal=[]; s.writes=[]; s.reads=[];
  s.context.Deno.serve=h=>s.context.__handler=h;
  s.context.console={log(){},warn(){},error(){}};
  s.context.__sendMail=async input=>{s.mail.push(input);return{ok:true};};
  s.context.__portal=async input=>{s.portal.push(input);return{url:'https://billing.invalid/fixture'};};
  s.context.fetch=async (url,init)=>{assert.equal(url,'https://connector-gateway.lovable.dev/twilio/Messages.json');s.provider.push(new URLSearchParams(init.body));return new Response(JSON.stringify({sid:'SM'+'a'.repeat(32)}),{status:201});};
  const from=s.db.from.bind(s.db);
  s.db.from=name=>{s.reads.push(name);const q=from(name);for(const action of ['insert','update','delete','upsert']){const original=q[action].bind(q);q[action]=(...args)=>{s.writes.push({name,action});return original(...args);};}return q;};
  s.db.auth.getUser=async()=>({data:{user:{id:'owner'}},error:null});
  s.db.auth.admin.listUsers=async()=>({data:{users:[{email:'owner@example.invalid'}]},error:null});
  const rpc=s.db.rpc.bind(s.db);
  s.db.rpc=async(name,args)=>{
    if(name==='has_role')return{data:true,error:null};
    if(name==='get_profile_location_sms_recipients')return{data:[{phone:'+12025550123'}],error:null};
    if(name==='profile_location_sms_recipient_allowed')return{data:true,error:null};
    return rpc(name,args);
  };
  s.db.rows('personal_profiles').push({id:PROFILE,user_id:'owner',full_name:'Fixture Business',email:'owner@example.invalid',business_phone:'+12025550123',billing_phone:'+12025550123',stripe_customer_id:'cus_fixture',subscription_status:'active'});
  s.db.rows('restaurants').push({id:PROFILE,owner_id:'owner',restaurant_name:'Fixture Restaurant',email:'owner@example.invalid',phone:'+12025550123',stripe_customer_id:'cus_fixture',subscription_status:'active'});
  for(const table of ['personal_email_captures','restaurant_sms_subscribers'])s.db.rows(table).push({profile_id:PROFILE,restaurant_id:PROFILE,phone:'+12025550123',sms_opt_in:true,sms_marketing_opt_in:true,sms_transactional_opt_in:true});
  return s;
}
async function load(file,s) {
  const result=await build({entryPoints:[path.join(root,file)],bundle:true,platform:'node',format:'cjs',write:false,plugins:[{name:'isolated-sms-cutover',setup(b){
    b.onResolve({filter:/^npm:libphonenumber-js@1\.13\.17\/max$/}, () => ({path:require.resolve('libphonenumber-js/max')}));
    b.onResolve({filter:/^https:\/\/esm.sh\/@supabase\/supabase-js/},()=>({path:'db',namespace:'fixture'}));
    b.onResolve({filter:/^https:\/\/deno.land\/.*\/http\/server.ts$/},()=>({path:'serve',namespace:'fixture'}));
    b.onResolve({filter:/^https:\/\/esm.sh\/stripe@/},()=>({path:'stripe',namespace:'fixture'}));
    b.onResolve({filter:/\/security.ts$/},()=>({path:'security',namespace:'fixture'}));
    b.onResolve({filter:/\/email.ts$/},()=>({path:'email',namespace:'fixture'}));
    b.onResolve({filter:/\/paymentFirst.ts$/},()=>({path:'payment',namespace:'fixture'}));
    b.onLoad({filter:/.*/,namespace:'fixture'},({path:p})=>({loader:'js',contents:{
      db:'export const createClient=()=>globalThis.__db;',
      serve:'export const serve=h=>globalThis.__handler=h;',
      stripe:'export default class Stripe { billingPortal={sessions:{create:input=>globalThis.__portal(input)}}; }',
      security:'export const requireUser=async()=>({user:{id:"owner"}}); export const isAdmin=async()=>true; export const adminClient=()=>globalThis.__db; export const jsonResponse=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers});',
      email:'export const sendTemplatedEmail=input=>globalThis.__sendMail(input);',
      payment:'export const admin=()=>globalThis.__db;',
    }[p]}));
  }}]});
  s.context.module={exports:{}};s.context.exports=s.context.module.exports;delete s.context.__handler;
  new vm.Script(result.outputFiles[0].text,{filename:file}).runInContext(s.context);
  return s.context.__handler||s.context.module.exports;
}
const handler=(name,s)=>load(`supabase/functions/${name}/index.ts`,s);
function req(body, internal=false, s) {const r=request(body);r.headers.set('Authorization','Bearer '+(internal?s.env.SUPABASE_SERVICE_ROLE_KEY:'fixture'));return r;}
function managed(s,hub=false){s.db.rows('profile_sms_programs').push({profile_id:PROFILE,brand_name:'Fixture Business',inbox_channel:hub?'hub':'sms',sender_status:'ready',sender_number:'+12025550999',registration_reference:'fixture',sender_verified_at:'2026-11-01',opt_out_webhook_verified_at:'2026-11-01',platform_sms_status:'ready',platform_registration_reference:'fixture',platform_sms_verified_at:'2026-11-01'});s.env.TAPAWAY_PROFILE_UPDATES_ENABLED='true';}

(async()=>{
  await pass('Unset or legacy mode preserves sends; explicit platform-only and unknown values restrict them',async()=>{
    for(const [mode,expected] of [[undefined,true],['legacy',true],['platform_only',false],['typo',false],['',false]]){
      const s=state();if(mode===undefined)delete s.env.TAPAWAY_SMS_SENDER_MODE;else s.env.TAPAWAY_SMS_SENDER_MODE=mode;
      const m=await load('supabase/functions/_shared/platformSmsMode.ts',s);assert.equal(m.legacySharedSmsAllowed(),expected);
    }
  });
  await pass('Legacy shared profile and restaurant campaigns stop before quota, send, or database writes',async()=>{
    for(const key of ['profile_id','restaurant_id']){const s=state(),h=await handler('send-mass-sms',s);const r=await h(req({[key]:PROFILE,message:'Fixture announcement'}));assert.equal(r.status,409);assert.equal((await r.json()).code,'PLATFORM_SMS_ONLY');assert.equal(s.provider.length,0);assert.equal(s.writes.length,0);assert.equal(s.db.quota.size,0);}
  });
  await pass('Managed shared updates cannot override platform-only mode with their old registration flag',async()=>{
    const s=state();managed(s,true);const h=await handler('send-mass-sms',s);assert.equal((await h(req({profile_id:PROFILE,message:'Fixture offers',campaign_type:'offers'}))).status,409);assert.equal(s.provider.length,0);assert.equal(s.writes.length,0);
  });
  await pass('Dedicated merchant senders remain available in platform-only mode',async()=>{
    const s=state();managed(s);const h=await handler('send-mass-sms',s);assert.equal((await h(req({profile_id:PROFILE,message:'Fixture offers',campaign_type:'offers'}))).status,200);assert.equal(s.provider.length,1);assert.equal(s.provider[0].get('From'),'+12025550999');
  });
  await pass('Explicit legacy mode preserves existing shared campaign behavior',async()=>{
    const s=state('legacy'),h=await handler('send-mass-sms',s);assert.equal((await h(req({profile_id:PROFILE,message:'Fixture announcement'}))).status,200);assert.equal(s.provider.length,1);assert.equal(s.provider[0].get('From'),PHONE);assert.ok(s.writes.length);
  });
  await pass('Trial nurture pauses before customer reads, writes, or provider calls',async()=>{
    const s=state(),h=await handler('trial-followup',s);const r=await h(req({},true,s));assert.equal(r.status,200);assert.equal((await r.json()).skipped,'PLATFORM_SMS_ONLY');assert.equal(s.reads.length,0);assert.equal(s.writes.length,0);assert.equal(s.provider.length,0);
  });
  await pass('Hub-ready and billing notifications keep email while skipping shared SMS',async()=>{
    for(const name of ['send-hub-ready','send-payment-recovery']){const s=state(),h=await handler(name,s);const r=await h(req({account_id:PROFILE,kind:'personal'}));assert.equal(r.status,200);const b=await r.json();assert.equal(b.email.ok,true);assert.match(b.sms.skipped,/reserved/);assert.equal(s.mail.length,1);assert.equal(s.provider.length,0);}
  });
  await pass('Hub-ready with no email does not mark a skipped SMS as sent',async()=>{
    const s=state();s.db.rows('personal_profiles')[0].email=null;const h=await handler('send-hub-ready',s);assert.equal((await h(req({account_id:PROFILE,kind:'personal'}))).status,200);assert.equal(s.mail.length,0);assert.equal(s.provider.length,0);assert.equal(s.writes.length,0);
  });
  await pass('Billing without email delivery stops before creating a payment portal',async()=>{
    for(const missing of ['recipient','provider','invalid','whitespace']){const s=state();if(missing==='recipient')s.db.rows('personal_profiles')[0].email=null;else if(missing==='invalid')s.db.rows('personal_profiles')[0].email='not-an-email';else if(missing==='whitespace')s.db.rows('personal_profiles')[0].email='   ';else delete s.env.RESEND_API_KEY;const h=await handler('send-payment-recovery',s);assert.equal((await h(req({account_id:PROFILE,kind:'personal'}))).status,409);assert.equal(s.portal.length,0);assert.equal(s.mail.length,0);assert.equal(s.provider.length,0);assert.equal(s.writes.length,0);}
  });
  await pass('Van handoff uses email in platform-only mode and preserves SMS in legacy mode',async()=>{
    for(const mode of ['platform_only','legacy']){const s=state(mode),h=await handler('send-van-handoff',s);const r=await h(req({profile_id:PROFILE},true,s));assert.equal(r.status,200);assert.equal((await r.json()).channel,mode==='legacy'?'sms':'email');assert.equal(s.provider.length,mode==='legacy'?1:0);assert.equal(s.mail.length,mode==='legacy'?0:1);assert.equal(s.db.rows('personal_profiles')[0].van_handoff_channel,mode==='legacy'?'sms':'email');}
  });
  await pass('Van handoff without an email route stops before claims or account writes',async()=>{
    for(const missing of ['recipient','provider']){const s=state();if(missing==='recipient')s.db.rows('personal_profiles')[0].email=null;else delete s.env.RESEND_API_KEY;const h=await handler('send-van-handoff',s);assert.equal((await h(req({profile_id:PROFILE},true,s))).status,409);assert.equal(s.writes.length,0);assert.equal(s.db.users.size,0);assert.equal(s.provider.length,0);assert.equal(s.mail.length,0);}
  });
  await pass('User-requested OTP and private reply alerts still send in platform-only mode',async()=>{
    const s=state();Object.assign(s.env,{REVIEW_OTP_ENABLED:'true',HUB_REPLY_NOTIFICATIONS_ENABLED:'true'});const rpc=s.db.rpc.bind(s.db);
    s.db.rpc=async(name,args)=>{
      if(name==='get_profile_review_delivery_settings')return{data:{verify:null,replyAlertConsentText:null},error:null};
      if(['create_profile_review_challenge','profile_review_otp_allowed','mark_profile_review_code_sent','profile_hub_notification_allowed'].includes(name))return{data:true,error:null};
      if(name==='claim_profile_hub_notification')return{data:{claimed:true,phone:'+12025550123',username:'avmeals',brandName:'A.V. Meal Preps'},error:null};
      return rpc(name,args);
    };
    const otp=await handler('profile-review',s);assert.equal((await otp(req({action:'request_code',profileId:PROFILE,phone:'+12025550123',otpConsent:true,otpConsentVersion:2}))).status,200);assert.equal(s.provider.length,1);assert.match(s.provider[0].get('Body'),/verification code/);
    const alerts=await load('supabase/functions/_shared/hubNotification.ts',s);assert.equal(await alerts.deliverProfileHubNotification(s.db,'fixture-message'),'accepted');assert.equal(s.provider.length,2);assert.match(s.provider[1].get('Body'),/replied to your private conversation/);
  });
  console.log(`${checks} platform SMS cutover checks passed. No external traffic.`);
})().catch(error=>{console.error(error);process.exitCode=1;});

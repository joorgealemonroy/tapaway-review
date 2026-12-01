// Exercise real edge entry points with mocked auth, storage and SMS transport.
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');
const {environment,load,request}=require('./check-personal-commerce.cjs');
const profile='10000000-0000-4000-8000-000000000010',thread='10000000-0000-4000-8000-000000000011',key='10000000-0000-4000-8000-000000000012',id='10000000-0000-4000-8000-000000000013';
let checks=0;const pass=async(name,fn)=>{await fn();console.log('PASS '+name);checks++;};
async function fixture(){
 const s=environment();Object.assign(s.env,{SUPABASE_URL:'https://database.invalid',SUPABASE_ANON_KEY:'fixture-public',TWILIO_API_KEY:'fixture',TWILIO_AUTH_TOKEN:'fixture-secret',TWILIO_FROM_NUMBER:'+12025550180'});
 s.context.__user={id:'owner'};s.sends=[];s.rpcCalls=[];s.created=true;s.allowed=true;s.scoped=[];
 s.db.rows('profile_customer_messages').push({id,status:'pending'});s.db.rows('profile_hub_notifications').push({message_id:id,status:'pending'});
 const original=s.db.rpc.bind(s.db);
 s.db.rpc=async(name,args)=>{s.rpcCalls.push({name,args});if(name==='claim_profile_hub_notification')return{data:{claimed:args.p_transport_ready,status:args.p_transport_ready?'pending':'unavailable',phone:'+16615550123',brandName:'A.V. Meal Preps',username:'avmeals'},error:null};if(name==='profile_hub_notification_allowed')return{data:s.allowed,error:null};if(name==='set_profile_platform_sms_stop')return{data:null,error:null};if(name==='profile_customer_send_allowed')return{data:s.allowed,error:null};if(['receive_profile_customer_message','revoke_profile_location_sms'].includes(name))return{data:true,error:null};return original(name,args);};
 s.context.__createClient=(url,api,options)=>{s.scoped.push(options);return{rpc:async(name,args)=>{
  assert.equal(name,'reserve_profile_customer_reply');assert.equal(args.p_profile_id,profile);assert.equal(args.p_thread_id,thread);
  if(s.forbidden)return{error:{code:'42501',message:'Forbidden'}};
  const data={...(s.hub?{channel:'hub',notificationStatus:s.priorNotification||'accepted'}:{}),created:s.created,id,status:s.priorStatus||'accepted',from:s.sender||'+16615550999',to:'+16615550123',body:'A.V. Meal Preps: Reply\nReply STOP to opt out.'};s.created=false;return{data,error:null};
 }}};
 s.context.fetch=async(url,init)=>{assert.equal(url,'https://connector-gateway.lovable.dev/twilio/Messages.json');s.sends.push(new URLSearchParams(init.body));if(s.timeout)throw new Error('timeout');if(s.providerStop)return new Response(JSON.stringify({code:21610}),{status:400});return new Response(JSON.stringify({sid:'SM'+'a'.repeat(32)}),{status:201});};
 const handler=await load('supabase/functions/profile-customer-message/index.ts',s);
 s.call=async extra=>{const r=await handler(new Request('https://functions.invalid/profile-customer-message',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer fixture-owner'},body:JSON.stringify({profileId:profile,threadId:thread,requestId:key,message:'Reply',...extra})}));return{status:r.status,body:await r.json()};};return s;
}
(async()=>{
 await pass('Anonymous, foreign-owner and unconfigured requests cannot send',async()=>{
  const s=await fixture();s.context.__user=null;assert.equal((await s.call()).status,401);s.context.__user={id:'owner'};s.forbidden=true;assert.equal((await s.call()).status,403);s.forbidden=false;delete s.env.TWILIO_AUTH_TOKEN;assert.equal((await s.call()).status,503);assert.equal(s.sends.length,0);
 });
 await pass('Replies forward verified user authorization, use reserved recipients, and never send a duplicate retry',async()=>{
  const s=await fixture();const r=await s.call({to:'+12025559999',from:'+12025559999'});assert.equal(r.body.status,'accepted');assert.equal(s.scoped[0].global.headers.Authorization,'Bearer fixture-owner');assert.equal(s.sends[0].get('From'),'+16615550999');assert.equal(s.sends[0].get('To'),'+16615550123');assert.match(s.sends[0].get('Body'),/Reply STOP/);assert.ok(s.sends[0].get('StatusCallback'));assert.equal((await s.call()).body.duplicate,true);assert.equal(s.sends.length,1);
 });
 await pass('Last-moment STOP and shared-number collision fail before provider calls',async()=>{
  for(const mode of ['revoke','shared']){const s=await fixture();if(mode==='revoke')s.allowed=false;else s.sender=s.env.TWILIO_FROM_NUMBER;assert.equal((await s.call()).status,409);assert.equal(s.sends.length,0);assert.equal(s.db.rows('profile_customer_messages')[0].status,'failed');}
 });
 await pass('Provider opt-out suppresses follow-up and marketing; uncertain delivery never automatically retries',async()=>{
  const s=await fixture();s.providerStop=true;assert.equal((await s.call()).body.status,'failed');assert.ok(s.rpcCalls.some(c=>c.name==='receive_profile_customer_message'&&c.args.p_event==='stop'));assert.ok(s.rpcCalls.some(c=>c.name==='revoke_profile_location_sms'));
  const timed=await fixture();timed.timeout=true;assert.equal((await timed.call()).body.status,'unconfirmed');assert.equal(timed.db.rows('profile_customer_messages')[0].status,'unconfirmed');timed.priorStatus='unconfirmed';assert.equal((await timed.call()).body.status,'unconfirmed');assert.equal(timed.sends.length,1);
 });
 await pass('Signed inbound questions and receipts are routed by provider numbers; forged events cannot write',async()=>{
  const s=environment(),url='https://functions.invalid/twilio-webhook';Object.assign(s.env,{SUPABASE_URL:'https://database.invalid',TWILIO_AUTH_TOKEN:'fixture-secret',TWILIO_WEBHOOK_URL:url});s.context.Deno.serve=h=>s.context.__handler=h;const calls=[];s.db.rpc=async(name,args)=>{calls.push({name,args});return{data:true,error:null};};
  const handler=await load('supabase/functions/twilio-webhook/index.ts',s);
  const call=async(fields,valid=true)=>{const params=new URLSearchParams(fields),signed=url+[...params.keys()].sort().map(k=>k+params.get(k)).join('');const sig=createHmac('sha1','fixture-secret').update(signed).digest('base64');return handler(new Request(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','x-twilio-signature':valid?sig:'bad'},body:params.toString()}));};
  const inbound={From:'+16615550123',To:'+16615550999',MessageSid:'SM'+'b'.repeat(32),Body:'When is pickup?',MessageStatus:'received'};
  await call(inbound,false);assert.equal(calls.length,0);await call(inbound);assert.equal(calls[0].name,'receive_profile_customer_message');assert.equal(calls[0].args.p_event,'message');assert.equal(calls[0].args.p_sender_number,inbound.To);assert.equal(calls[0].args.p_body,'When is pickup?');
  await call({From:inbound.To,To:inbound.From,MessageSid:inbound.MessageSid,MessageStatus:'delivered'});assert.equal(calls[1].name,'update_profile_customer_delivery');assert.equal(calls[1].args.p_sender_number,inbound.To);
 });

 await pass('Hub reply persists without SMS setup; alerts only use TapAway and omit private message content',async()=>{
  const offline=await fixture();offline.hub=true;delete offline.env.TWILIO_AUTH_TOKEN;
  const saved=await offline.call({message:'Private customer detail'});assert.equal(saved.status,200);assert.equal(saved.body.status,'sent');assert.equal(saved.body.notificationStatus,'unavailable');assert.equal(offline.sends.length,0);
  const s=await fixture();s.hub=true;s.env.TAPAWAY_SMS_SENDER_MODE='platform_only';s.env.HUB_REPLY_NOTIFICATIONS_ENABLED='true';
  const result=await s.call({message:'Private customer detail',to:'+12025559999',from:'+12025559999'});assert.equal(result.body.notificationStatus,'accepted');assert.equal(s.sends.length,1);assert.equal(s.sends[0].get('From'),s.env.TWILIO_FROM_NUMBER);assert.equal(s.sends[0].get('To'),'+16615550123');
  assert.match(s.sends[0].get('Body'),/^TapAway:/);assert.match(s.sends[0].get('Body'),/https:\/\/tapaway.co\/avmeals\?messages=1/);assert.ok(!s.sends[0].get('Body').includes('Private customer detail'));
  assert.equal((await s.call()).body.duplicate,true);assert.equal(s.sends.length,1);
 });
 await pass('A reply saved during legacy operation cannot use the unprepared shared sender', async () => {
   for (const mode of [undefined, 'legacy', 'unknown']) {
     const s = await fixture();
     s.hub = true;
     s.env.HUB_REPLY_NOTIFICATIONS_ENABLED = 'true';
     if (mode !== undefined) s.env.TAPAWAY_SMS_SENDER_MODE = mode;
     const result = await s.call();
     assert.equal(result.body.status, 'sent');
     assert.equal(result.body.notificationStatus, 'unavailable');
     assert.equal(s.sends.length, 0);
   }
 });
 await pass('Failed or uncertain reply alerts never lose the hub reply or automatically resend',async()=>{
  for(const mode of ['timeout','providerStop','revoked']){
    const s=await fixture();s.hub=true;s.env.TAPAWAY_SMS_SENDER_MODE='platform_only';s.env.HUB_REPLY_NOTIFICATIONS_ENABLED='true';s.timeout=mode==='timeout';s.providerStop=mode==='providerStop';s.allowed=mode!=='revoked';
    const result=await s.call();assert.equal(result.body.status,'sent');assert.equal(result.body.notificationStatus,mode==='timeout'?'unconfirmed':mode==='providerStop'?'failed':'suppressed');
    if(mode==='providerStop')assert.ok(s.rpcCalls.some(c=>c.name==='set_profile_platform_sms_stop'&&c.args.p_stop===true));
    const sent=s.sends.length;await s.call();assert.equal(s.sends.length,sent);
  }
 });
 console.log(`${checks} customer inbox handler checks passed. No real texts sent.`);
})().catch(error=>{console.error(error);process.exitCode=1;});

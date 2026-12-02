// Offline checks against the real phone-review components and request client.
// Controlled hook/RPC lifecycle, plus React SSR for public-text escaping.
// No provider traffic, OTP texts, accounts, or live review writes.
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { build } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..');
const profileId = '45f38528-6c08-4d86-a095-54e1cdef73d9';
const reviewId = '00000000-0000-4000-8000-000000000099';
const token = 'fixture-review-capability-'.repeat(3);
const expiresAt = '2099-01-01T00:00:00Z';
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const plain = value => JSON.parse(JSON.stringify(value));
let checks = 0;
const pass = async (name, work) => { await work(); console.log(`PASS ${name}`); checks++; };
const review = (rating = 4, comment = null) => ({ id: reviewId, rating, comment, created_at: '2026-11-22T12:00:00Z', updated_at: '2026-11-22T12:00:00Z', phone_verified: true });
const config = { enabled: true, phoneVerification: true, verificationAvailable: true, otpConsentVersion: 1,
  otpConsentText: 'By tapping Send code, I agree to receive a one-time verification text. This does not sign me up for offers.',
  sms: { available: true, brandName: 'A.V. Meal Preps', consentVersion: 2,
    consentText: 'I agree to receive recurring automated updates and offers from A.V. Meal Preps. Optional; not required to review or buy. Msg & data rates may apply. Reply STOP to opt out.',
    termsUrl: 'https://example.invalid/terms', privacyUrl: 'https://example.invalid/privacy', frequencyText: 'Frequency varies.' } };

function lifecycle() {
  const slots = []; let cursor = 0; let current; let effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    useId: () => 'fixture-review',
    useState(initial) { const i = cursor++; if (!slots[i]) slots[i] = { value: typeof initial === 'function' ? initial() : initial }; return [slots[i].value, next => { slots[i].value = typeof next === 'function' ? next(slots[i].value) : next; }]; },
    useRef(initial) { const i = cursor++; return slots[i] ||= { current: initial }; },
    useEffect(fn, deps) { const i = cursor++; if (!slots[i] || !same(slots[i].deps, deps)) { const old = slots[i]; slots[i] = { deps, cleanup: old?.cleanup }; effects.push(() => { old?.cleanup?.(); slots[i].cleanup = fn(); }); } },
    Fragment: 'fragment', createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
  };
  return { react, render(fn) { current = fn; cursor = 0; return fn(); }, read() { cursor = 0; return current(); },
    effects() { const pending = effects; effects = []; pending.forEach(fn => fn()); } };
}
function walk(node) { if (Array.isArray(node)) return node.flatMap(walk); if (!node || typeof node !== 'object') return []; if (typeof node.type === 'function') return walk(node.type(node.props)); return [node, ...walk(node.props?.children || [])]; }
function text(node) { if (Array.isArray(node)) return node.map(text).join(''); if (node == null || typeof node === 'boolean') return ''; if (typeof node !== 'object') return String(node); if (typeof node.type === 'function') return text(node.type(node.props)); return text(node.props?.children || []); }
function asReact(node) { if (Array.isArray(node)) return node.map(asReact); if (!node || typeof node !== 'object') return node; if (typeof node.type === 'function') return asReact(node.type(node.props)); const { children, ...props } = node.props; return React.createElement(node.type === 'fragment' ? React.Fragment : node.type, props, ...(children || []).flat(Infinity).map(asReact)); }
const find = (tree, type, predicate = () => true) => walk(tree).find(node => node.type === type && predicate(node.props, node));
const button = (f, label) => find(f.life.read(), 'button', (props, node) => (props['aria-label'] || text(node)).replace(/\s+/g, ' ').trim() === label);
const input = (f, type) => find(f.life.read(), 'input', props => props.type === type);
const select = (f, score) => find(f.life.read(), 'input', props => props.type === 'radio' && props.value === score).props.onChange();
const submit = f => find(f.life.read(), 'form').props.onSubmit({ preventDefault() {} });
const continueReview = f => button(f, 'Continue')?.props.onClick();
const openNote = f => {
  if (!find(f.life.read(), 'textarea')) {
    const trigger = button(f, 'Add a note (optional)') || button(f, 'Edit note (optional)');
    assert.ok(trigger, 'The note can be opened without leaving the review');
    trigger.props.onClick();
  }
  return find(f.life.read(), 'textarea');
};
const comment = (f, value) => openNote(f).props.onChange({ target: { value } });
const offerChoice = f => button(f, 'Opt in for messages');
const openOffers = f => {
  const trigger = button(f, 'Show more about messages');
  if (trigger) { assert.equal(trigger.props.type,'button'); trigger.props.onClick(); }
  const choice=offerChoice(f);
  return {props:{checked:choice.props['aria-checked'],onChange:()=>choice.props.onClick()}};
};
const answer = async (request, value, error = null) => { assert.ok(request, 'Expected a controlled request'); request.resolve({ data: value, error }); await flush(); };

async function compile(file, feed = false) {
  const mocks = {
    react: 'module.exports=globalThis.__react;',
    '@tanstack/react-query': 'export const useQuery=()=>globalThis.__config;export const useInfiniteQuery=()=>globalThis.__feed;export const useQueryClient=()=>({setQueryData:(_key,data)=>{globalThis.__config.data=data;}});',
    '@/integrations/supabase/client': 'export const supabase=globalThis.__db;',
    'lucide-react': 'export const CheckCircle2="svg",ChevronDown="svg",Loader2="svg",Star="svg",ShieldCheck="svg",MessageSquare="svg",Check="svg",ArrowLeft="svg",Send="svg",MoreHorizontal="svg",Mail="svg",ChevronRight="svg";',
    ...(feed ? { './PhoneVerifiedReviewForm': 'export const PhoneVerifiedReviewForm="review-form";' } : {}),
  };
  const output = await build({ entryPoints: [path.join(root, file)], bundle: true, write: false, format: 'cjs', jsx: 'transform',
    plugins: [{ name: 'review-fixtures', setup(b) {
      b.onResolve({ filter: /.*/ }, a => a.path in mocks ? { path: a.path, namespace: 'fixture' } : a.path.startsWith('@/') ? { path: path.join(root, 'src', a.path.slice(2) + '.ts') } : null);
      b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: mocks[a.path], loader: 'js' }));
    } }] }); return output.outputFiles[0].text;
}
function fixture(source, options = {}) {
  const life = lifecycle(); const requests = []; const storage = new Map(options.storage || []); let saved = 0;
  const configQuery = { data: options.config || config, isPending: false, isError: false, async refetch() {} };
  const feedQuery = { data: { pages: [options.page || { enabled: true, total: 0, average: null, reviews: [], has_more: false }] }, isPending: false, isFetching: false, hasNextPage: false, async refetch() { return { isError: false }; } };
  const db = { functions: { invoke(name, { body }) { const request = { name, body: plain(body), ...deferred() }; requests.push(request); return request.promise; } } };
  const context = vm.createContext({ console, Promise, Set, Date, URLSearchParams, URL, crypto, __react: life.react, React: life.react, __db: db, __config: configQuery, __feed: feedQuery,
    window: { location: {search:""}, setInterval: () => 1, clearInterval() {}, localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) } } });
  context.module = { exports: {} }; context.exports = context.module.exports; new vm.Script(source).runInContext(context);
  const Component = options.conversation ? context.module.exports.default : options.feed ? context.module.exports.CustomerReviews : context.module.exports.PhoneVerifiedReviewForm;
  let messageMode = false;
  const onMessageModeChange = value => { messageMode = value; };
  life.render(() => Component({ profileId, token, messageMode, onMessageModeChange, onChangeNumber() {}, hubOnly: !!options.hubOnly, replyAlerts: options.replyAlerts, onExpired() {}, onBack() {}, isPreview: !!options.isPreview, onSaved: async () => { saved++; return true; } }));
  return { life, requests, storage, configQuery, get saved() { return saved; } };
}
async function verify(f, own = null) {
  continueReview(f);
  input(f, 'tel').props.onChange({ target: { value: '(661) 555-0123' } }); submit(f);
  const send = f.requests.at(-1); assert.equal(send.body.action, 'request_code'); assert.equal(send.body.otpConsent, true); assert.equal(send.body.otpConsentVersion, f.configQuery.data.otpConsentVersion);
  await answer(send, { success: true, challengeId: '00000000-0000-4000-8000-000000000088', maskedPhone: '••• ••• 0123', expiresIn: 600, retryAfter: 60 });
  input(f, 'text').props.onChange({ target: { value: '123456' } }); submit(f);
  const check = f.requests.at(-1); assert.equal(check.body.action, 'verify_code');
  await answer(check, { success: true, token, expiresAt, maskedPhone: '••• ••• 0123', review: own });
}

(async () => {
  const formSource = await compile('src/components/personal/PhoneVerifiedReviewForm.tsx');
  const feedSource = await compile('src/components/personal/CustomerReviews.tsx', true);
  await pass('Preview cannot send codes, verify phones, save reviews, or restore a stored capability', async () => {
    const f = fixture(formSource, { isPreview: true, storage: [[`tapaway:review-session:${profileId}`, JSON.stringify({ token, expiresAt })]] });
    f.life.effects(); select(f, 5); continueReview(f); await flush();
    assert.equal(f.requests.length, 0); assert.equal(find(f.life.read(), 'fieldset').props.disabled, true);
    assert.equal(input(f, 'tel'), undefined); assert.equal(button(f, 'Post review'), undefined);
  });
  await pass('A star opens only a compact note option and Continue; rating-only verification does not subscribe', async () => {
    const f = fixture(formSource); select(f, 4);
    assert.ok(button(f, 'Add a note (optional)')); assert.ok(button(f, 'Continue'));
    assert.equal(find(f.life.read(), 'textarea'), undefined);
    assert.equal(input(f, 'tel'), undefined); assert.equal(input(f, 'checkbox'), undefined);
    assert.equal(button(f, 'Post review'), undefined);
    assert.ok(!text(f.life.read()).includes(config.otpConsentText));
    assert.ok(!text(f.life.read()).includes(config.sms.consentText));
    assert.equal(walk(f.life.read()).filter(n => n.type === 'a').length, 0);
    continueReview(f);
    assert.equal(input(f, 'radio'), undefined); assert.equal(find(f.life.read(), 'textarea'), undefined);
    assert.equal(input(f, 'checkbox'), undefined);
    assert.equal(openOffers(f).props.checked, false);
    assert.equal(f.requests.length, 0, 'Opening the phone and offers panels sends nothing');
    assert.ok(text(f.life.read()).includes('not required to review or buy'));
    assert.deepEqual(walk(f.life.read()).filter(n => n.type === 'a').map(n => n.props.href), ['https://example.invalid/terms', 'https://example.invalid/privacy', '/terms#review-verification', '/privacy#review-verification']);
    await verify(f);
    assert.ok(text(f.life.read()).includes('Phone verified'));
    submit(f); submit(f); assert.equal(f.requests.length, 3);
    const request = f.requests.at(-1); assert.equal(request.body.action, 'save'); assert.equal(request.body.rating, 4); assert.equal(request.body.comment, null);
    assert.equal(request.body.marketingConsent, false); assert.ok(!('consentVersion' in request.body));
    await answer(request, { success: true, review: review(), smsStatus: 'not_requested' });
    assert.ok(text(f.life.read()).includes('Thanks for your review!')); assert.equal(f.saved, 1);
  });
  await pass('Returning phone verification loads the existing review and edits it without creating a new identity', async () => {
    const f = fixture(formSource); button(f, 'Edit my review').props.onClick(); await verify(f, review(2, 'My previous review'));
    assert.equal(find(f.life.read(), 'textarea').props.value, 'My previous review');
    assert.equal(openOffers(f).props.checked, false); assert.ok(button(f, 'Save changes'));
    select(f, 5); comment(f, 'Pickup improved.'); submit(f);
    assert.equal(f.requests.at(-1).body.token, token);
    await answer(f.requests.at(-1), { success: true, review: review(5, 'Pickup improved.'), smsStatus: 'not_requested' });
    assert.ok(text(f.life.read()).includes('Your review has been updated.'));
    button(f, 'Edit my review').props.onClick(); assert.equal(openOffers(f).props.checked, false);
    assert.equal(find(f.life.read(), 'textarea').props.value, 'Pickup improved.');
  });
  await pass('A fresh composed update survives verification that discovers an earlier review', async () => {
    const f = fixture(formSource); select(f, 5); comment(f, 'My new feedback'); await verify(f, review(2, 'My old feedback'));
    assert.equal(find(f.life.read(), 'textarea').props.value, 'My new feedback');
    assert.equal(find(f.life.read(), 'input', p => p.type === 'radio' && p.value === 5).props.checked, true);
    assert.ok(text(f.life.read()).includes('Saving will update your review.'));
    assert.ok(button(f, 'Save changes'));
  });
  await pass('Editing a draft during verification resumes its existing code and cooldown without another text', async () => {
    const f = fixture(formSource); select(f, 4); comment(f, 'A short note');
    assert.equal(find(f.life.read(), 'textarea').props.rows, 2);
    continueReview(f); input(f, 'tel').props.onChange({ target: { value: '6615550123' } }); submit(f);
    const challengeId = '00000000-0000-4000-8000-000000000088';
    await answer(f.requests[0], { success: true, challengeId, maskedPhone: '••• ••• 0123', expiresIn: 600, retryAfter: 60 });
    assert.ok(!text(f.life.read()).includes(config.otpConsentText), 'The code screen does not repeat the full phone disclosure');
    button(f, 'Edit rating or note').props.onClick();
    assert.equal(openNote(f).props.value, 'A short note');
    select(f, 5); comment(f, 'Updated while the code is active'); continueReview(f);
    assert.equal(f.requests.length, 1); assert.ok(input(f, 'text')); assert.equal(input(f, 'tel'), undefined);
    const resend = find(f.life.read(), 'button', (_props, node) => text(node).startsWith('Resend code'));
    assert.equal(resend.props.disabled, true, 'Editing must not reset the resend cooldown');
    input(f, 'text').props.onChange({ target: { value: '123456' } }); submit(f);
    assert.equal(f.requests.length, 2); assert.equal(f.requests[1].body.challengeId, challengeId);
    await answer(f.requests[1], { success: true, token, expiresAt, maskedPhone: '••• ••• 0123', review: null });
    assert.equal(openNote(f).props.value, 'Updated while the code is active');
    assert.equal(find(f.life.read(), 'input', p => p.type === 'radio' && p.value === 5).props.checked, true);
  });
  await pass('Unavailable verification keeps the compact form and offers inspectable without enabling a send', async () => {
    const f = fixture(formSource, { config: { ...config, verificationAvailable: false } }); select(f, 5);
    assert.ok(!text(f.life.read()).includes('Text verification is currently unavailable.'));
    continueReview(f);
    assert.ok(text(f.life.read()).includes('Text verification is currently unavailable.'));
    input(f, 'tel').props.onChange({ target: { value: '6615550123' } });
    assert.equal(button(f, 'Send code').props.disabled, true);
    assert.equal(openOffers(f).props.checked, false);
    assert.ok(text(f.life.read()).includes(config.sms.consentText));
    submit(f); await flush(); assert.equal(f.requests.length, 0);
  });
  await pass('Consent is explicit, separate from verification, and SMS failure does not turn a saved review into a failure', async () => {
    const f = fixture(formSource); select(f, 3); continueReview(f);
    assert.equal(openOffers(f).props.checked, false);
    button(f, 'Show less about messages').props.onClick();
    assert.ok(!text(f.life.read()).includes(config.sms.consentText), 'Long details can be collapsed');
    assert.equal(openOffers(f).props.checked, false, 'Opening or closing details never opts in');
    offerChoice(f).props.onClick();
    assert.equal(offerChoice(f).props['aria-checked'],true);
    assert.equal(f.requests.length, 0); await verify(f);
    assert.ok(f.requests.every(r => r.body.action !== 'save'));
    submit(f); assert.equal(f.requests.at(-1).body.marketingConsent, true); assert.equal(f.requests.at(-1).body.consentVersion, 2);
    await answer(f.requests.at(-1), { success: true, review: review(3), smsStatus: 'suppressed' });
    assert.ok(text(f.life.read()).includes('Your review is saved.'));
    assert.ok(!text(f.life.read()).includes('preference is saved'));
  });
  await pass('Failed saves preserve the draft and same-request id; expired sessions reverify without overwriting edits', async () => {
    const f = fixture(formSource); select(f, 4); await verify(f, review()); comment(f, 'Unsaved change'); submit(f);
    const first = f.requests.at(-1); await answer(first, { error: 'Temporary failure', code: 'SAVE_UNAVAILABLE' });
    assert.equal(find(f.life.read(), 'textarea').props.value, 'Unsaved change'); submit(f);
    const retry = f.requests.at(-1); assert.equal(retry.body.submissionId, first.body.submissionId);
    await answer(retry, { error: 'Session expired', code: 'SESSION_EXPIRED' });
    assert.ok(text(f.life.read()).includes('verify your phone again'));
    assert.equal(find(f.life.read(), 'textarea'), undefined);
    button(f, 'Edit rating or note').props.onClick();
    assert.equal(openNote(f).props.value, 'Unsaved change');
    comment(f, 'Unsaved change after expiry');
    await verify(f, review(4, 'Older saved version'));
    assert.equal(find(f.life.read(), 'textarea').props.value, 'Unsaved change after expiry');
  });
  await pass('Stored capability is checked server-side before reuse and never renders in public markup', async () => {
    const f = fixture(formSource, { storage: [[`tapaway:review-session:${profileId}`, JSON.stringify({ token, expiresAt })]] });
    f.life.effects(); assert.equal(f.requests[0].body.action, 'session');
    assert.ok(!text(f.life.read()).includes('Phone verified'));
    await answer(f.requests[0], { success: true, expiresAt, maskedPhone: '••• ••• 0123', review: review(4, 'Saved review') });
    assert.ok(text(f.life.read()).includes('Phone verified')); assert.ok(button(f, 'Edit my review'));
    assert.ok(!renderToStaticMarkup(asReact(f.life.read())).includes(token));
  });
  await pass('Public feed includes low scores, escapes comments, and only labels phone-verified rows', async () => {
    const hostile = '<script>window.badReview=true</script> Improve seasoning.';
    const f = fixture(feedSource, { feed: true, page: { enabled: true, total: 2, average: 3, has_more: false,
      reviews: [review(1, hostile), { ...review(5), id: '00000000-0000-4000-8000-000000000098', phone_verified: false }] } });
    button(f, 'Read all 2 reviews').props.onClick(); const html = renderToStaticMarkup(asReact(f.life.read()));
    assert.ok(text(f.life.read()).includes('1/5')); assert.ok(text(f.life.read()).includes('5/5'));
    assert.equal((text(f.life.read()).match(/Phone verified/g) || []).length, 1);
    assert.ok(html.includes('&lt;script&gt;window.badReview=true&lt;/script&gt;')); assert.ok(!html.includes('<script>'));
    assert.ok(!html.includes('6615550123'));
  });
  await pass('Unavailable marketing never blocks a verified review, and comment limit counts Unicode characters', async () => {
    const f = fixture(formSource, { config: { ...config, sms: null } }); select(f, 5);
    continueReview(f);
    assert.deepEqual(walk(f.life.read()).filter(n => n.type === 'a').map(n => n.props.href), ['/terms#review-verification', '/privacy#review-verification']);
    await verify(f);
    assert.equal(input(f, 'checkbox'), undefined); comment(f, '🥗'.repeat(601)); assert.equal(button(f, 'Post review').props.disabled, true);
    submit(f); assert.equal(f.requests.length, 2); comment(f, '🥗'.repeat(600)); submit(f); assert.equal(f.requests.length, 3);
    assert.equal(f.requests.at(-1).body.marketingConsent, false);
    await answer(f.requests.at(-1), { success: true, review: review(5, '🥗'.repeat(600)), smsStatus: 'not_requested' });
  });
  await pass('Large contact and offers buttons are independent, optional, and expose details without requiring expansion',async()=>{
    const contact={available:true,brandName:'A.V. Meal Preps',consentVersion:1,consentText:'Review follow-up only.',smsAvailable:false,senderNumber:null,termsUrl:'https://example.invalid/terms',privacyUrl:'https://example.invalid/privacy'};
    const f=fixture(formSource,{config:{...config,contact}});select(f,1);continueReview(f);
    const choice=button(f,'Yes, you may text me');assert.equal(choice.props['aria-checked'],false);assert.match(choice.props.className,/min-h-12 w-full/);
    assert.equal(offerChoice(f).props['aria-checked'],false);
    button(f,'Show more about review contact').props.onClick();assert.equal(button(f,'Yes, you may text me').props['aria-checked'],false);
    button(f,'Yes, you may text me').props.onClick();assert.equal(offerChoice(f).props['aria-checked'],false);
    await verify(f);submit(f);const request=f.requests.at(-1);assert.equal(request.body.contactConsent,true);assert.equal(request.body.contactVersion,1);assert.equal(request.body.marketingConsent,false);
    await answer(request,{success:true,review:review(1),smsStatus:'not_requested',contactStatus:'allowed'});
    button(f,'Edit my review').props.onClick();assert.equal(button(f,'Yes, you may text me').props['aria-checked'],true);
    button(f,'Yes, you may text me').props.onClick();submit(f);assert.equal(f.requests.at(-1).body.contactConsent,false);
  });
  await pass('Inbox follow-up remains independent of promotions and never upgrades to SMS on cutover', async () => {
    const contact = { ...config.sms, channel: 'hub', consentVersion: 3, consentText: 'A private reply in your TapAway inbox.' };
    const temporary = { ...config, otpConsentVersion: 2, verificationProvider: 'twilio_verify', contact };
    const f = fixture(formSource, { config: temporary });
    select(f, 1); continueReview(f);
    assert.ok(text(f.life.read()).includes('US mobile number'));
    input(f, 'tel').props.onChange({ target: { value: '+442071234567' } });
    assert.equal(button(f, 'Send code').props.disabled, true);
    button(f, 'Show more about review contact').props.onClick();
    assert.ok(text(f.life.read()).includes(contact.consentText));
    assert.equal(button(f, 'Yes, you may contact me').props['aria-checked'], false);
    button(f, 'Yes, you may contact me').props.onClick();
    assert.equal(offerChoice(f).props['aria-checked'], false);
    await verify(f); submit(f);
    let req = f.requests.at(-1);
    assert.equal(req.body.marketingConsent, false);
    assert.equal(req.body.contactConsent, true);
    assert.equal(req.body.contactVersion, 3);
    await answer(req, { success: true, review: review(1), smsStatus: 'not_requested', contactStatus: 'allowed', replyAlerts: false });
    assert.match(text(f.life.read()), /Return to My messages/);
    f.configQuery.data = { ...config, verificationProvider: 'tapaway', contact: { ...contact, consentVersion: 2 } };
    button(f, 'Edit my review').props.onClick();
    assert.equal(button(f, 'Yes, you may contact me').props['aria-checked'], false);
    submit(f);
    req = f.requests.at(-1);
    assert.equal(Object.hasOwn(req.body, 'contactConsent'), false);
    await answer(req, { success: true, review: review(1), smsStatus: 'not_requested' });
    assert.match(text(f.life.read()), /Text alerts are off/);
    button(f, 'Edit my review').props.onClick();
    button(f, 'Yes, you may contact me').props.onClick();
    submit(f);
    assert.equal(f.requests.at(-1).body.contactVersion, 2);
    assert.equal(f.requests.at(-1).body.contactConsent, true);
  });
  await pass('Temporary questions submit only inbox permission and offer a return path to replies', async () => {
    const source = await compile('src/components/personal/HubConversation.tsx');
    const data = { success: true, brandName: 'AV Meals', messages: [], notifications: false, reviewContact: true, closed: false };
    const f = fixture(source, { config: data, conversation: true, hubOnly: true });
    assert.equal(button(f, 'Text me when they reply'), undefined);
    assert.equal(button(f, 'Close conversation'), undefined);
    assert.match(text(f.life.read()), /Replies will appear here/);
    assert.ok(button(f, 'Back to reviews'));
    assert.equal(button(f, 'Conversation options').props['aria-expanded'], false);
    button(f, 'Conversation options').props.onClick();
    assert.ok(button(f, 'Close conversation'));
    assert.ok(button(f, 'Use a different number'));
    assert.equal(button(f, 'Text me when they reply'), undefined);
    button(f, 'Conversation options').props.onClick();
    assert.equal(button(f, 'Send message').props.disabled, true);
    find(f.life.read(), 'textarea').props.onChange({ target: { value: 'x'.repeat(601) } });
    assert.equal(button(f, 'Send message').props.disabled, true);
    assert.match(text(f.life.read()), /601\/600/);
    find(f.life.read(), 'textarea').props.onChange({ target: { value: 'Can I pick up at noon?' } });
    submit(f);
    const req = f.requests.at(-1);
    assert.equal(req.body.action, 'send_message');
    assert.equal(req.body.notificationConsent, false);
    assert.equal(req.body.notificationVersion, 3);
    await answer(req, data);
  });
  await pass('Only an explicit reply-text choice sets v4, with a stable request on retry and a server-confirmed state', async () => {
    const source = await compile('src/components/personal/HubConversation.tsx');
    const data = { success: true, brandName: 'AV Meals', messages: [], notifications: false, smsSuppressed: false, closed: false };
    const replyAlerts = { consentVersion: 4, consentText: 'Optional reply texts from TapAway for this conversation.', deliveryAvailable: true };
    const f = fixture(source, { config: data, conversation: true, hubOnly: true, replyAlerts });
    const toggle = () => button(f, 'Text me when they reply');
    assert.equal(toggle().props['aria-checked'], false);
    assert.match(text(f.life.read()), /TapAway texts a link to this conversation/);
    assert.equal(f.requests.length, 0);
    toggle().props.onClick(); toggle().props.onClick();
    let req = f.requests.at(-1);
    assert.equal(f.requests.length, 1);
    assert.equal(req.body.action, 'message_preferences');
    assert.equal(req.body.notificationVersion, 4);
    assert.equal(req.body.notificationConsent, true);
    assert.equal(toggle().props['aria-checked'], false);
    const firstId = req.body.requestId;
    await answer(req, { error: 'Please try again.' }, {});
    assert.equal(toggle().props['aria-checked'], false);
    toggle().props.onClick();
    req = f.requests.at(-1);
    assert.equal(req.body.requestId, firstId);
    await answer(req, { ...data, notifications: true });
    assert.equal(toggle().props['aria-checked'], true);
    find(f.life.read(), 'textarea').props.onChange({ target: { value: 'A quick question' } });
    submit(f); req = f.requests.at(-1);
    assert.equal(req.body.action, 'send_message');
    assert.equal(req.body.notificationVersion, 3);
    assert.equal(req.body.notificationConsent, false);
    await answer(req, { ...data, notifications: true });
    for (const flag of ['closed', 'smsSuppressed']) {
      f.configQuery.data = { ...data, [flag]: true, notifications: false };
      assert.equal(toggle().props.disabled, true);
      const before = f.requests.length;
      toggle().props.onClick();
      assert.equal(f.requests.length, before);
      f.configQuery.data = { ...data, [flag]: true, notifications: true };
      assert.equal(toggle().props.disabled, false);
      toggle().props.onClick(); req = f.requests.at(-1);
      assert.equal(req.body.notificationVersion, 4);
      assert.equal(req.body.notificationConsent, false);
      assert.notEqual(req.body.requestId, firstId);
      await answer(req, { ...data, [flag]: true });
      assert.equal(toggle().props['aria-checked'], false);
    }
  });
  await pass('AV Meals keeps review contact independent of SMS after changing verification providers', async () => {
    const contact = { ...config.sms, channel: 'hub', consentVersion: 3, consentText: 'A private review reply in your TapAway inbox.' };
    const f = fixture(formSource, { config: { ...config, verificationProvider: 'tapaway', contact,
      replyAlerts: { deliveryAvailable: true, consentVersion: 4, consentText: 'Optional reply text alerts.' } } });
    select(f, 2); continueReview(f);
    assert.equal(button(f, 'Text me when they reply'), undefined);
    assert.equal(text(f.life.read()).includes('US mobile number'), false);
    button(f, 'Yes, you may contact me').props.onClick();
    await verify(f); submit(f);
    const req = f.requests.at(-1);
    assert.equal(req.body.contactVersion, 3);
    assert.equal(req.body.marketingConsent, false);
    assert.equal(Object.hasOwn(req.body, 'notificationConsent'), false);
  });
  console.log(`${checks} offline phone-review component checks passed. No external traffic.`);
})().catch(error => { console.error(error); process.exitCode = 1; });

"""Offline hub behavior checks. All remote traffic is intercepted; no live reviews."""
import asyncio
import copy
import re
from datetime import datetime, timedelta, timezone
import json
import os
import shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright, expect

BASE = os.environ.get('QA_BASE_URL', 'http://127.0.0.1:8083')
SNAPSHOT = Path(os.environ['QA_HUB_SNAPSHOT']) if os.environ.get('QA_HUB_SNAPSHOT') else None
OUTPUT = Path(os.environ.get('QA_OUTPUT', '/tmp/tapaway-review-qa'))
ROOT = Path(__file__).resolve().parents[1]
PID = '45f38528-6c08-4d86-a095-54e1cdef73d9'
REPLY_ALERT_DISCLOSURE = 'TapAway may text my verified number when A.V. Meal Preps replies to this conversation. Message and data rates may apply. Reply STOP to opt out or HELP for help.'


def fixture():
    data = json.loads(SNAPSHOT.read_text()) if SNAPSHOT else {
        'profile': {'id': PID, 'username': 'avmeals', 'full_name': 'A.V. Meal Preps',
            'profile_photo_url': '/avmeals/avm-logo-transparent.png', 'header_type': 'logo',
            'background_color': '#ffffff', 'logo_bg_color': '#ffffff', 'logo_scale': 'sm',
            'text_color': '#15251b', 'button_theme': '#005b32', 'show_username': False,
            'plan_type': 'solo_pro', 'is_approved': True, 'subscription_status': 'active',
            'headline': '', 'bio': '', 'contact_enabled': False, 'show_shop_section': False},
        'blocks': [
            {'id': 'fixture-cutoff', 'block_type': 'text', 'content': {'variant': 'weekly_cutoff',
                'title': 'Order cutoff', 'weekday': '5', 'hour': '23', 'minute': '0',
                'timeZone': 'America/Los_Angeles', 'deliveryLabel': 'Sunday delivery'}, 'sort_order': 5, 'is_active': True},
            {'id': 'fixture-locations', 'block_type': 'locations', 'content': {'managed': 'true'}, 'sort_order': 30, 'is_active': True},
            {'id': 'fixture-website', 'block_type': 'button', 'content': {'label': 'Visit AV’s website',
                'style': 'plain', 'url': 'https://example.invalid/'}, 'sort_order': 41, 'is_active': True}],
        'links': [{'id': 'fixture-menu', 'label': 'View menu', 'link_type': 'website', 'url': 'https://example.invalid/menu',
            'sort_order': 10, 'is_active': True, 'is_featured': False, 'display_style': 'button', 'grid_size': 'half'}],
        'locations': [{'id': f'22222222-2222-4222-8222-{index:012d}', 'name': f'Location {index}',
            'is_placeholder': True, 'is_active': True, 'sort_order': index * 10, 'address': None,
            'directions_url': None, 'subtitle': '', 'image_url': None} for index in range(1, 4)]}
    data['blocks'] = [block for block in data['blocks'] if block.get('content', {}).get('variant') != 'customer_reviews']
    data['blocks'].append({'id': '00000000-0000-4000-8000-000000000001', 'profile_id': PID,
        'block_type': 'text', 'content': {'variant': 'customer_reviews', 'title': 'Customer reviews'},
        'alignment': 'center', 'sort_order': 0, 'is_active': True})
    for block in data['blocks']:
        if block['block_type'] == 'locations':
            block['content'].update({'mode': 'pickup', 'title': 'Pickup locations', 'subtitle': '',
                'ctaLabel': 'Get directions', 'maxLocations': '2'})
            block['sort_order'] = 50
        if block['block_type'] == 'sms_subscribe':
            block['content'].update({'mode': 'pickup', 'description': 'Choose pickup updates and weekly ordering reminders.'})
    data['locations'] = data['locations'][:2]
    for index, location in enumerate(data['locations'], 1):
        location['name'] = f'Pickup location {index}'
    return data


async def mount(browser, data, width=390, reviews=None, own_review=None, fail_once=False,
                suffix='', sms_available=True, verification_available=True, hub_chat=False,
                managed_verify=False, reply_alert_delivery=None, email_available=False):
    context = await browser.new_context(viewport={'width': width, 'height': 844})
    state = {'reviews': copy.deepcopy(reviews or []), 'own_review': copy.deepcopy(own_review),
        'writes': [], 'code_requests': [], 'verify_requests': [], 'marketing_subscriptions': [],
        'fail_once': fail_once, 'expire_save_once': False, 'errors': [], 'unexpected_writes': [],
        'valid_tokens': set(), 'session_calls': 0, 'sms_available': sms_available,
        'verification_available': verification_available, 'chat_messages': [], 'notifications': False,
        'chat_closed': False, 'sms_suppressed': False, 'chat_writes': [], 'preferences': [],
        'email_alerts': {'status': 'off'}, 'email_actions': []}
    expires_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    config = {'enabled': True, 'phoneVerification': True, 'verificationAvailable': verification_available,
        'otpConsentVersion': 1, 'otpConsentText': 'By choosing Send code, I agree to receive a text with a verification code. Message and data rates may apply.',
        'sms': {'available': sms_available, 'brandName': 'A.V. Meal Preps', 'consentVersion': 2,
            'consentText': 'I agree to receive recurring automated marketing texts from A.V. Meal Preps about offers and announcements. Message frequency varies. Consent is not a condition of purchase. Message and data rates may apply. Reply STOP to unsubscribe or HELP for help.',
            'termsUrl': 'https://tapaway.co/terms', 'privacyUrl': 'https://tapaway.co/privacy',
            'frequencyText': 'Message frequency varies.'} if sms_available else None,
        'contact': {'available': True, 'brandName': 'A.V. Meal Preps', 'consentVersion': 1,
            'consentText': 'Optional review follow-up only. No promotional signup.',
            'smsAvailable': False, 'senderNumber': None, 'termsUrl': 'https://tapaway.co/terms',
            'privacyUrl': 'https://tapaway.co/privacy'}}

    if hub_chat:
        config['contact'].update({'channel': 'hub', 'consentVersion': 3 if managed_verify else 2})
    if managed_verify:
        config['verificationProvider'] = 'twilio_verify'
    if reply_alert_delivery is not None:
        config['replyAlerts'] = {'deliveryAvailable': reply_alert_delivery, 'consentVersion': 4,
            'consentText': REPLY_ALERT_DISCLOSURE}

    if email_available:
        config['emailReplyAlerts'] = {'available': True, 'consentVersion': 1}

    async def handle(route):
        request = route.request
        url = request.url
        if url.startswith(BASE):
            return await route.continue_()
        async def reply(value, status=200):
            await route.fulfill(status=status, content_type='application/json', body=json.dumps(value))
        pathname = urlparse(url).path
        if '/rpc/get_public_personal_profile' in pathname:
            return await reply([data['profile']])
        if '/rpc/get_public_profile_locations' in pathname:
            return await reply(data['locations'])
        if '/rpc/get_public_profile_sms_program' in pathname:
            return await reply(None)
        if '/rpc/get_public_profile_reviews' in pathname:
            body = request.post_data_json
            values = state['reviews']
            offset = body.get('p_offset', 0)
            limit = body.get('p_limit', 3)
            page = values[offset:offset + limit]
            return await reply({'enabled': True, 'total': len(values),
                'average': round(sum(row['rating'] for row in values) / len(values), 1) if values else None,
                'reviews': page, 'has_more': offset + len(page) < len(values)})
        if '/rpc/submit_profile_review' in pathname:
            state['unexpected_writes'].append('obsolete guest review RPC')
            return await reply({'code': '42501', 'message': 'Phone verification is required.'}, 403)
        if pathname.endswith('/functions/v1/profile-review'):
            body = request.post_data_json
            action = body.get('action')
            assert body.get('profileId') == PID, body
            if action == 'config':
                return await reply(config)
            if action == 'request_code':
                state['code_requests'].append(body)
                if not verification_available:
                    return await reply({'code': 'VERIFICATION_UNAVAILABLE', 'error': 'Phone verification is temporarily unavailable.'}, 503)
                assert body.get('otpConsent') is True and body.get('otpConsentVersion') == 1
                return await reply({'success': True, 'challengeId': '33333333-3333-4333-8333-333333333333',
                    'maskedPhone': '••• ••• 0123', 'expiresIn': 600, 'retryAfter': 60})
            if action == 'verify_code':
                state['verify_requests'].append(body)
                if body.get('code') != '123456':
                    return await reply({'code': 'OTP_INVALID', 'error': 'Invalid or expired code. Please try again.'}, 400)
                token = f'{len(state["verify_requests"]):064x}'
                state['valid_tokens'].add(token)
                return await reply({'success': True, 'token': token, 'expiresAt': expires_at,
                    'maskedPhone': '••• ••• 0123', 'review': state['own_review']})
            if action == 'session':
                state['session_calls'] += 1
                if body.get('token') not in state['valid_tokens']:
                    return await reply({'code': 'SESSION_EXPIRED', 'error': 'Verify your phone again to continue.'}, 401)
                return await reply({'success': True, 'expiresAt': expires_at,
                    'maskedPhone': '••• ••• 0123', 'review': state['own_review']})
            if action in ['request_email_alerts', 'confirm_email_alerts', 'disable_email_alerts']:
                assert email_available and body.get('token') in state['valid_tokens']
                state['email_actions'].append(action)
                challenge_id = '44444444-4444-4444-8444-444444444444'
                if action == 'request_email_alerts':
                    assert body['email'] == 'guest@example.invalid' and body['emailConsentVersion'] == 1
                    assert body['consent'] is True and body['requestId']
                    state['email_alerts'] = {'status': 'pending', 'maskedEmail': 'g•••@example.invalid', 'challengeId': challenge_id}
                if action == 'confirm_email_alerts':
                    assert body['challengeId'] == challenge_id
                    if body['code'] != '280412':
                        return await reply({'code': 'EMAIL_CODE_INVALID', 'error': 'Invalid or expired email code.'}, 400)
                    state['email_alerts'] = {'status': 'on', 'maskedEmail': 'g•••@example.invalid', 'challengeId': challenge_id}
                if action == 'disable_email_alerts':
                    assert body['requestId'] == challenge_id
                    state['email_alerts'] = {'status': 'off'}
                return await reply({'success': True, 'emailAlerts': state['email_alerts']})
            if action in ['conversation', 'send_message', 'message_preferences', 'close_conversation']:
                assert hub_chat
                if body.get('token') not in state['valid_tokens']:
                    return await reply({'code': 'SESSION_EXPIRED', 'error': 'Verify your phone again to continue.'}, 401)
                if action == 'send_message':
                    assert body.get('notificationVersion') == (3 if managed_verify else 2)
                    if managed_verify:
                        assert body.get('notificationConsent') is False
                    state['chat_writes'].append(body)
                    state['chat_messages'].append({'id': body['requestId'], 'direction': 'inbound', 'body': body['message'], 'created_at': '2026-11-28T12:00:00Z', 'status': 'sent'})
                    if reply_alert_delivery is None:
                        state['notifications'] = body['notificationConsent']
                if action == 'message_preferences':
                    assert body.get('notificationVersion') == (4 if reply_alert_delivery is not None else 2)
                    assert isinstance(body.get('notificationConsent'), bool)
                    state['preferences'].append(body)
                    state['notifications'] = body['notificationConsent']
                if action == 'close_conversation':
                    state['chat_closed'] = True
                    state['notifications'] = False
                return await reply({'success': True, 'brandName': 'A.V. Meal Preps', 'closed': state['chat_closed'],
                    'notifications': state['notifications'], 'smsSuppressed': state['sms_suppressed'],
                    'consentVersion': config['contact']['consentVersion'], 'consentText': config['contact']['consentText'],
                    'messages': state['chat_messages'], **({'emailAlerts': state['email_alerts']} if email_available else {})})
            if action == 'save':
                state['writes'].append(body)
                if state['expire_save_once']:
                    state['expire_save_once'] = False
                    state['valid_tokens'].clear()
                    return await reply({'code': 'SESSION_EXPIRED', 'error': 'Verify your phone again to continue.'}, 401)
                if body.get('token') not in state['valid_tokens']:
                    return await reply({'code': 'SESSION_EXPIRED', 'error': 'Verify your phone again to continue.'}, 401)
                if state['fail_once']:
                    state['fail_once'] = False
                    return await reply({'code': 'SAVE_UNAVAILABLE', 'error': 'We couldn’t save your review. Please try again.'}, 503)
                assert isinstance(body.get('rating'), int) and 1 <= body['rating'] <= 5
                old = state['own_review']
                row = {'id': old['id'] if old else '77777777-7777-4777-8777-777777777777',
                    'rating': body['rating'], 'comment': body.get('comment') or None,
                    'created_at': old['created_at'] if old else '2026-11-23T06:00:00Z',
                    'updated_at': '2026-11-23T07:00:00Z', 'phone_verified': True}
                state['own_review'] = row
                if old:
                    state['reviews'] = [row if value['id'] == old['id'] else value for value in state['reviews']]
                else:
                    state['reviews'].insert(0, row)
                sms_status = 'not_requested'
                if body.get('marketingConsent') is True:
                    assert body.get('consentVersion') == config['sms']['consentVersion']
                    state['marketing_subscriptions'].append({'review': row['id'], 'version': body['consentVersion']})
                    sms_status = 'subscribed'
                return await reply({'success': True, 'review': row, 'smsStatus': sms_status, 'contactStatus': 'allowed' if body.get('contactConsent') else 'off'})
            raise AssertionError('Unknown review action: ' + str(action))
        if '/rest/v1/personal_links' in pathname:
            return await reply(data['links'])
        if '/rest/v1/personal_blocks' in pathname:
            return await reply(data['blocks'])
        if '/rpc/profile_has_active_card' in pathname or '/rpc/is_admin' in pathname:
            return await reply(False)
        if '/auth/v1/' in pathname:
            return await reply({'message': 'No fixture account'}, 401)
        if pathname.startswith('/avmeals/'):
            source = ROOT / 'public' / pathname.lstrip('/')
            if source.is_file():
                return await route.fulfill(path=str(source))
        if '/functions/v1/' in pathname:
            if pathname.rsplit('/', 1)[-1] in ['profile-customer-message', 'send-custom-otp', 'send-mass-sms', 'sms-opt-in']:
                state['unexpected_writes'].append(pathname)
            return await reply({'success': True})
        if '/rest/v1/' in pathname:
            if request.method not in ['GET', 'HEAD']:
                state['unexpected_writes'].append(pathname)
            return await reply([])
        return await route.fulfill(status=200, body='')

    await context.route('**/*', handle)
    page = await context.new_page()
    page.on('pageerror', lambda error: state['errors'].append(str(error)))
    await page.goto(BASE + '/avmeals' + suffix)
    await page.get_by_role('heading', name='My messages' if suffix == '?messages=1' else 'Customer reviews', exact=True).wait_for()
    await page.get_by_role('heading', name='Pickup locations', exact=True).wait_for()
    return context, page, state


def reviews_region(page):
    return page.get_by_role('region', name='Customer reviews', exact=True)


async def select_rating(page, score):
    radio = page.get_by_role('radio', name=f'{score} ' + ('star' if score == 1 else 'stars'), exact=True)
    await radio.locator('..').click()


async def open_note(page):
    note = reviews_region(page).get_by_role('textbox', name='Your feedback (optional)', exact=True)
    if not await note.count():
        await reviews_region(page).get_by_role('button', name=re.compile(r'^(Add a note|Edit note) \(optional\)$')).click()
    await note.wait_for()
    assert await note.get_attribute('rows') == '2', 'Optional feedback uses a compact input'
    return note


async def open_offers(page):
    region = reviews_region(page)
    checkbox = region.get_by_role('checkbox', name='Opt in for messages', exact=True)
    more = region.get_by_role('button', name='Show more about messages', exact=True)
    if await more.count():
        await more.click()
    await checkbox.wait_for()
    return checkbox


async def continue_review(page):
    next_step = reviews_region(page).get_by_role('button', name='Continue', exact=True)
    if await next_step.count():
        await next_step.click()


async def verify_phone(page, state, invalid_first=False, edit_during_code=None):
    subscription_count = len(state['marketing_subscriptions'])
    write_count = len(state['writes'])
    await continue_review(page)
    await page.get_by_role('textbox', name='Mobile number', exact=True).fill('(661) 555-0123')
    await page.get_by_role('button', name='Send code', exact=True).click()
    code = page.get_by_role('textbox', name='Verification code', exact=True)
    await code.wait_for()
    assert len(state['marketing_subscriptions']) == subscription_count, 'OTP send does not create marketing consent'
    assert state['code_requests'][-1]['phone'] == '+16615550123', 'Phone input is normalized for verification'
    if edit_during_code is not None:
        request_count = len(state['code_requests'])
        await code.fill('123')
        await reviews_region(page).get_by_role('button', name='Edit rating or note', exact=True).click()
        assert await (await open_note(page)).input_value() == edit_during_code
        await continue_review(page)
        await code.wait_for()
        assert await code.input_value() == '123', 'Returning to the draft retains the in-progress code'
        assert len(state['code_requests']) == request_count, 'Continue resumes an active challenge without another text'
    if invalid_first:
        await code.fill('000000')
        await page.get_by_role('button', name='Verify phone', exact=True).click()
        await page.get_by_role('alert').filter(has_text='Invalid or expired code').wait_for()
        assert len(state['writes']) == write_count, 'A failed OTP cannot post a review'
    await code.fill('123456')
    await page.get_by_role('button', name='Verify phone', exact=True).click()
    await page.get_by_role('button', name=re.compile(r'^(Post review|Save changes)$')).wait_for()


async def open_feed(page):
    region = reviews_region(page)
    button = region.get_by_role('button', name=re.compile(r'^Read (the review|all .* reviews)$'))
    if await button.count():
        await button.click()
    return region


async def assert_private_phone(page, state):
    region = reviews_region(page)
    feed_text = ' '.join(await region.locator('article').all_text_contents())
    for raw in ['+16615550123', '(661) 555-0123', '6615550123']:
        assert raw not in feed_text, 'Reviewer phone numbers never enter public review cards'
    assert not state['unexpected_writes'], state['unexpected_writes']
    assert not state['errors'], state['errors']


async def restore_conversation(page, state):
    # Resume a verified customer's fixture session, as on a return visit from the hub.
    token = 'a' * 64
    state['valid_tokens'].add(token)
    await page.evaluate('([key, session]) => localStorage.setItem(key, JSON.stringify(session))',
        [f'tapaway:review-session:{PID}', {'token': token, 'expiresAt': (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()}])
    await page.reload()
    chat = page.get_by_role('region', name='Private conversation', exact=True)
    await chat.get_by_role('textbox', name='Your message', exact=True).wait_for()
    return chat


async def check_managed_reply_alerts(browser, data, delivery):
    context, page, state = await mount(browser, data, width=320, suffix='?messages=1',
        hub_chat=True, managed_verify=True, reply_alert_delivery=delivery)
    chat = await restore_conversation(page, state)
    alerts = chat.get_by_role('checkbox', name='Text me when they reply', exact=True)
    if delivery is None:
        await chat.get_by_role('button', name='Conversation options').click()
        assert await alerts.count() == 0, 'An older managed server cannot save SMS preferences'
    else:
        await expect(alerts).to_be_visible()
        await expect(alerts).not_to_be_checked()
        ready_copy = 'TapAway texts a link to this conversation when the business replies.'
        await expect(chat.get_by_text(ready_copy if delivery else 'Text alerts aren’t active yet. You can opt in now for future replies.', exact=True)).to_be_visible()
        assert not state['preferences'], 'Opening the messenger grants no permission'
        assert not await chat.get_by_text(REPLY_ALERT_DISCLOSURE, exact=False).is_visible()
        await chat.get_by_text('Show more', exact=True).click()
        await expect(chat.get_by_text(REPLY_ALERT_DISCLOSURE, exact=False)).to_be_visible()
        assert not state['preferences'], 'Reading the terms does not opt the customer in'
        await alerts.click()
        await expect(alerts).to_be_checked()
        await expect(chat.get_by_text(ready_copy if delivery else 'Preference saved. Texts will start with new replies once alerts are active.', exact=True)).to_be_visible()
        assert [(item['notificationVersion'], item['notificationConsent']) for item in state['preferences']] == [(4, True)]
        await chat.get_by_role('textbox', name='Your message', exact=True).fill('Can I change my pickup time?')
        await chat.get_by_role('button', name='Send message', exact=True).click()
        await chat.get_by_role('log').get_by_text('Can I change my pickup time?', exact=True).wait_for()
        assert len(state['chat_writes']) == 1
        assert state['chat_writes'][0]['notificationVersion'] == 3 and state['chat_writes'][0]['notificationConsent'] is False
        await page.reload()
        await expect(alerts).to_be_checked()
        await alerts.click()
        await expect(alerts).not_to_be_checked()
        assert [(item['notificationVersion'], item['notificationConsent']) for item in state['preferences']] == [(4, True), (4, False)]
        state['sms_suppressed'] = True
        await page.reload()
        await chat.get_by_role('log').get_by_text('Can I change my pickup time?', exact=True).wait_for()
        assert not await alerts.count() or await alerts.is_disabled(), 'STOP prevents a new opt-in'
        assert len(state['preferences']) == 2
    assert not state['writes'] and not state['marketing_subscriptions']
    assert not state['code_requests'] and not state['verify_requests'], 'Reply alerts never trigger a verification text'
    await assert_private_phone(page, state)
    await context.close()


async def check_customer_email(browser, data, width):
    context, page, state = await mount(browser, data, width=width, suffix='?messages=1',
        hub_chat=True, managed_verify=True, reply_alert_delivery=False, email_available=True)
    opt_in_name = 'Email me when they reply'
    assert not await page.get_by_role('button', name=opt_in_name, exact=True).count(), 'Email preferences require phone verification'
    state['notifications'] = True  # A returning customer has already saved the separate SMS choice.
    state['chat_messages'] = [{'id': '22222222-2222-4444-8444-111111111111', 'direction': 'inbound',
        'body': 'Is pickup available in Bakersfield?', 'created_at': '2026-12-01T18:00:00Z', 'status': 'sent'}]
    chat = await restore_conversation(page, state)
    opt_in = chat.get_by_role('button', name=opt_in_name, exact=True)
    await expect(opt_in).to_be_visible()
    if width == 320:
        await chat.screenshot(path=str(OUTPUT / 'avmeals-email-choice-mobile.png'))
    await opt_in.click()
    assert not state['email_actions'], 'Opening the preference should not send a code'
    await chat.get_by_label('Email address', exact=True).fill('guest@example.invalid')
    await chat.get_by_role('button', name='Send confirmation code', exact=True).click()
    code = chat.get_by_label('Email confirmation code', exact=True)
    await expect(code).to_be_visible()
    await page.reload()
    await code.fill('000000')
    await chat.get_by_role('button', name='Confirm email', exact=True).click()
    await expect(chat.get_by_text('Invalid or expired email code.', exact=True)).to_be_visible()
    await code.fill('280412')
    await chat.get_by_role('button', name='Confirm email', exact=True).click()
    enabled = chat.get_by_text('Email alerts are on', exact=True)
    await expect(enabled).to_be_visible()
    await page.reload()
    await expect(enabled).to_be_visible()
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    await chat.screenshot(path=str(OUTPUT / f'avmeals-email-confirmed-{width}.png'))
    await chat.get_by_role('button', name='Turn off email alerts', exact=True).click()
    await expect(opt_in).to_be_visible()
    assert state['email_actions'] == ['request_email_alerts', 'confirm_email_alerts', 'confirm_email_alerts', 'disable_email_alerts']
    assert state['notifications'] and not state['preferences'] and not state['marketing_subscriptions']
    assert 'guest@example.invalid' not in await page.evaluate('JSON.stringify(localStorage)')
    assert not state['code_requests'] and not state['verify_requests'] and not state['writes']
    await assert_private_phone(page, state)
    await context.close()


async def run():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(executable_path=os.environ.get('QA_BROWSER') or shutil.which('chromium'))
        data = fixture()

        context, page, state = await mount(browser, data)
        await page.get_by_text('Be the first to leave a review.', exact=True).wait_for()
        region = reviews_region(page)
        menu = page.get_by_text('View menu', exact=True).first
        assert (await region.bounding_box())['y'] < (await menu.bounding_box())['y'], 'Reviews precede menu actions'
        pickups = page.get_by_role('region', name='Pickup locations', exact=True)
        assert await pickups.locator('article').count() == 2
        assert await pickups.get_by_role('link').count() == 0, 'Placeholders must not navigate'
        assert await page.locator('a[href*="?location="]').count() == 0, 'One shared hub has no location sublinks'
        assert (await pickups.bounding_box())['y'] > (await page.get_by_text('Visit AV’s website', exact=True).first.bounding_box())['y']
        await select_rating(page, 4)
        assert await region.get_by_role('textbox').count() == 0, 'A star selection does not open the note or phone fields'
        assert await region.get_by_role('checkbox').count() == 0, 'Offers are deferred from the initial rating step'
        assert await region.get_by_role('link', name='Terms', exact=True).count() == 0
        assert await region.get_by_role('button', name='Add a note (optional)', exact=True).is_visible()
        assert await region.get_by_role('button', name='Continue', exact=True).is_enabled()
        assert (await region.bounding_box())['height'] < 440, 'The first rating step stays compact on mobile'
        await page.screenshot(path=str(OUTPUT / 'avmeals-mobile-compact-review.png'), full_page=True)
        await continue_review(page)
        assert await region.get_by_role('radiogroup').count() == 0, 'Verification shows a summary instead of repeating the full draft'
        assert await region.get_by_role('textbox', name='Your feedback (optional)', exact=True).count() == 0
        assert await region.get_by_role('checkbox', name='Opt in for messages').count() == 1, 'Opt-in is visible on the phone step'
        await page.screenshot(path=str(OUTPUT / 'avmeals-mobile-phone.png'), full_page=True)
        marketing = await open_offers(page)
        assert not await marketing.is_checked(), 'Marketing is unchecked by default'
        assert not state['code_requests'] and not state['writes'] and not state['marketing_subscriptions'], 'Opening offers only reveals its disclosure'
        assert await region.get_by_role('link', name='Terms', exact=True).count() >= 1
        assert await region.get_by_role('link', name='Privacy', exact=True).count() >= 1
        assert await region.get_by_role('button', name='Post review', exact=True).count() == 0
        await verify_phone(page, state, invalid_first=True)
        assert not state['writes'], 'Phone verification does not automatically post a rating'
        assert not state['marketing_subscriptions'], 'Phone verification does not enroll marketing'
        assert not await (await open_offers(page)).is_checked()
        await region.get_by_role('button', name='Post review', exact=True).click()
        await region.get_by_text('4/5', exact=True).first.wait_for()
        assert len(state['writes']) == 1
        assert state['writes'][0].get('comment') is None, 'Star-only verified reviews work'
        assert state['writes'][0]['marketingConsent'] is False
        assert state['writes'][0]['contactConsent'] is False
        assert len(state['reviews']) == 1 and state['reviews'][0]['phone_verified'] is True
        await assert_private_phone(page, state)
        print('PASS compact rating step, deferred phone and offers, verified OTP with invalid-code retry, optional star-only review, default-unchecked marketing, top reviews and two pickup cards')

        # The saved session restores editing without creating a second public rating.
        await page.reload()
        await region.get_by_text('Your review', exact=True).wait_for()
        edit_button = region.get_by_role('button', name='Edit my review', exact=True)
        await edit_button.wait_for()
        await edit_button.click()
        await region.get_by_role('button', name='Save changes', exact=True).wait_for()
        assert await page.get_by_role('radio', name='4 stars', exact=True).is_checked()
        assert not await (await open_offers(page)).is_checked(), 'Editing does not preselect marketing'
        await select_rating(page, 5)
        assert await page.get_by_role('radio', name='5 stars', exact=True).is_checked()
        await (await open_note(page)).fill('Updated: pickup was easy.')
        await region.get_by_role('checkbox', name='Opt in for messages', exact=True).check()
        await region.get_by_role('checkbox', name='Yes, you may text me', exact=True).check()
        await region.get_by_role('button', name='Save changes', exact=True).click()
        await region.get_by_role('status').filter(has_text=re.compile(r'^Your review has been updated\.$')).wait_for()
        await region.locator('article').get_by_text('Updated: pickup was easy.', exact=True).wait_for()
        assert len(state['reviews']) == 1, 'Editing preserves one review per phone'
        assert state['reviews'][0]['rating'] == 5
        assert len(state['marketing_subscriptions']) == 1, 'Only an explicit checked save grants marketing consent'
        assert state['writes'][-1]['marketingConsent'] is True
        assert state['writes'][-1]['contactConsent'] is True
        assert state['session_calls'] >= 1
        await assert_private_phone(page, state)
        await page.screenshot(path=str(OUTPUT / 'avmeals-mobile-verified-review.png'), full_page=True)
        print('PASS later editing restores the saved review; explicit offers consent is separate from verification and updates')

        # An editor without a saved device session can find the same review by phone.
        await page.evaluate('(key) => localStorage.removeItem(key)', f'tapaway:review-session:{PID}')
        await page.reload()
        await region.get_by_role('button', name='Edit my review', exact=True).click()
        await verify_phone(page, state)
        assert await page.get_by_role('radio', name='5 stars', exact=True).is_checked()
        assert await page.get_by_role('textbox', name='Your feedback (optional)').input_value() == 'Updated: pickup was easy.'
        assert not await (await open_offers(page)).is_checked()
        assert len(state['writes']) == 2 and len(state['reviews']) == 1, 'Verifying to edit does not create or alter a review'
        await assert_private_phone(page, state)
        print('PASS same-number verification recovers an existing review without a device session')
        await context.close()

        stored = [{'id': f'10000000-0000-4000-8000-{index:012d}', 'rating': score,
            'comment': text, 'created_at': f'2026-11-{22-index:02d}T12:00:00Z',
            'phone_verified': index % 2 == 0}
            for index, (score, text) in enumerate([(1, 'Please improve the seasoning.'), (5, 'Great portions.'),
                (4, None), (3, 'More vegetable options, please.'), (5, 'Easy pickup.')], 1)]
        context, page, state = await mount(browser, data, width=320, reviews=stored, fail_once=True,
            suffix='?location=5e44d809-037a-47c7-9f14-3f585dcbccec')
        assert await page.get_by_text('This location is currently unavailable.', exact=True).count() == 0
        assert await page.get_by_role('region', name='Pickup locations', exact=True).locator('article').count() == 2
        region = await open_feed(page)
        await region.get_by_text('Please improve the seasoning.', exact=True).wait_for()
        low_row = region.locator('article').filter(has_text='Please improve the seasoning.')
        assert await low_row.get_by_text('Phone verified', exact=True).count() == 0, 'Old guest rows are not mislabeled verified'
        await region.get_by_role('button', name='Load more reviews', exact=True).click()
        await region.get_by_text('Easy pickup.', exact=True).wait_for()
        assert await region.locator('article').count() == 5
        await select_rating(page, 2)
        feedback = '<script>window.badReview = true</script> Pickup was late.'
        await (await open_note(page)).fill(feedback)
        await page.screenshot(path=str(OUTPUT / 'avmeals-mobile-320-review-form.png'), full_page=True)
        await verify_phone(page, state, edit_during_code=feedback)
        await region.get_by_role('button', name='Post review', exact=True).click()
        await region.get_by_role('alert').wait_for()
        assert await page.get_by_role('textbox', name='Your feedback (optional)').input_value() == feedback
        await region.get_by_role('button', name='Post review', exact=True).click()
        await region.get_by_role('status').filter(has_text=re.compile(r'^Thanks for your review!$')).wait_for()
        await region.locator('article').get_by_text(feedback, exact=True).wait_for()
        assert len(state['writes']) == 2
        assert state['writes'][0]['submissionId'] == state['writes'][1]['submissionId'], 'Ambiguous save retry keeps its idempotency key'
        assert await page.evaluate('window.badReview === undefined')
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), '320px mobile has no horizontal overflow'
        await assert_private_phone(page, state)

        # Expiration while editing must reverify without overwriting unsaved text.
        await region.get_by_role('button', name='Edit my review', exact=True).click()
        await page.get_by_role('textbox', name='Your feedback (optional)').fill('Draft preserved after verification expires.')
        state['expire_save_once'] = True
        await region.get_by_role('button', name='Save changes', exact=True).click()
        await region.get_by_role('button', name='Send code', exact=True).wait_for()
        await region.get_by_role('alert').filter(has_text='verify your phone again').wait_for()
        await region.get_by_role('button', name='Edit rating or note', exact=True).click()
        assert await (await open_note(page)).input_value() == 'Draft preserved after verification expires.'
        await verify_phone(page, state)
        assert await page.get_by_role('textbox', name='Your feedback (optional)').input_value() == 'Draft preserved after verification expires.'
        await region.get_by_role('button', name='Save changes', exact=True).click()
        await region.get_by_role('status').filter(has_text=re.compile(r'^Your review has been updated\.$')).wait_for()
        await region.locator('article').get_by_text('Draft preserved after verification expires.', exact=True).wait_for()
        assert len(state['reviews']) == 6, 'Editing after expiration does not duplicate a review'
        await assert_private_phone(page, state)
        print('PASS low scores, honest verification badges, pagination, safe text, retry idempotency, expired-session draft preservation and 320px layout')
        await context.close()

        # Review posting remains available even when marketing terms/program are unavailable.
        context, page, state = await mount(browser, data, sms_available=False)
        await select_rating(page, 3)
        assert await reviews_region(page).get_by_role('checkbox', name='Opt in for messages').count() == 0
        await verify_phone(page, state)
        await reviews_region(page).get_by_role('button', name='Post review', exact=True).click()
        await reviews_region(page).get_by_text('3/5', exact=True).first.wait_for()
        assert state['writes'][0]['marketingConsent'] is False
        assert state['writes'][0]['contactConsent'] is False
        assert not state['marketing_subscriptions']
        await assert_private_phone(page, state)
        print('PASS missing marketing setup does not block a verified review')
        await context.close()

        confirmed = copy.deepcopy(data)
        for index, location in enumerate(confirmed['locations'], 1):
            location.update({'name': f'Fixture pickup {index}', 'is_placeholder': False,
                'address': f'{index} Example Street, Test City, CA', 'directions_url': None, 'subtitle': 'Pickup on Sunday'})
        context, page, state = await mount(browser, confirmed, width=1280, verification_available=False)
        pickups = page.get_by_role('region', name='Pickup locations', exact=True)
        assert await pickups.get_by_role('link').count() == 2
        for link in await pickups.get_by_role('link').all():
            assert (await link.get_attribute('href')).startswith('https://www.google.com/maps/')
            assert await link.get_attribute('target') == '_blank'
        assert await page.locator('a[href*="?location="]').count() == 0
        # An unavailable OTP runtime must never expose a guest posting fallback.
        await select_rating(page, 5)
        assert await page.get_by_text(re.compile('verification.*unavailable', re.IGNORECASE)).count() == 0, 'Sender setup does not crowd the initial rating step'
        await continue_review(page)
        await page.get_by_text(re.compile('verification.*unavailable', re.IGNORECASE)).first.wait_for()
        assert not await (await open_offers(page)).is_checked(), 'The optional offers design remains inspectable while verification is unavailable'
        send_code = reviews_region(page).get_by_role('button', name='Send code', exact=True)
        assert not await send_code.count() or await send_code.is_disabled()
        assert not state['code_requests'] and not state['writes']
        await assert_private_phone(page, state)
        await page.screenshot(path=str(OUTPUT / 'avmeals-desktop-pickup.png'), full_page=True)
        print('PASS confirmed pickup addresses open maps directly; unavailable verification fails closed')
        await context.close()
        context, page, state = await mount(browser, data, width=390, suffix='?messages=1', hub_chat=True)
        await page.get_by_role('textbox', name='Mobile number', exact=True).fill('(661) 555-0123')
        assert await page.get_by_role('checkbox', name='Opt in for messages').count() == 0
        await page.get_by_role('button', name='Send code', exact=True).click()
        await page.get_by_role('textbox', name='Verification code', exact=True).fill('123456')
        await page.get_by_role('button', name='Verify phone', exact=True).click()
        chat = page.get_by_role('region', name='Private conversation', exact=True)
        await chat.get_by_role('textbox', name='Your message', exact=True).fill('Can I pick up at the Bakersfield location?')
        assert await page.get_by_role('button', name='Back to reviews', exact=True).count() == 1
        assert await page.get_by_role('heading', name='Customer reviews', exact=True).count() == 0
        assert await chat.get_by_role('checkbox', name='Text me when they reply', exact=True).count() == 0
        await chat.get_by_role('button', name='Conversation options').click()
        alerts = chat.get_by_role('checkbox', name='Text me when they reply', exact=True)
        assert not await alerts.is_checked()
        await alerts.click()
        await page.locator('[role="checkbox"][aria-checked="true"]').wait_for()
        await chat.get_by_role('button', name='Send message', exact=True).click()
        await chat.get_by_text('Can I pick up at the Bakersfield location?', exact=True).wait_for()
        state['chat_messages'].append({'id': '88888888-8888-4888-8888-888888888888', 'direction': 'outbound', 'body': 'Yes, pickup is available at 1601 Panama Ln, Unit D109.', 'created_at': '2026-11-28T12:01:00Z', 'status': 'sent'})
        await page.reload()
        chat = page.get_by_role('region', name='Private conversation', exact=True)
        await chat.get_by_text('Yes, pickup is available at 1601 Panama Ln, Unit D109.', exact=True).wait_for()
        assert len(state['code_requests']) == 1, 'A valid saved session reopens messages without another SMS'
        assert not state['writes'] and not state['marketing_subscriptions'], 'Questions are independent of reviews and offers'
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.screenshot(path=str(OUTPUT / 'avmeals-private-conversation-mobile.png'), full_page=True)
        await chat.get_by_role('button', name='Conversation options').click()
        await chat.get_by_role('button', name='Close conversation and turn off alerts', exact=True).click()
        await chat.get_by_text('You closed this conversation.', exact=False).wait_for()
        assert state['notifications'] is False
        await chat.get_by_role('button', name='Back to reviews', exact=True).click()
        await page.get_by_role('heading', name='Customer reviews', exact=True).wait_for()
        assert await page.get_by_role('region', name='Private conversation').count() == 0
        await assert_private_phone(page, state)
        await context.close()
        print('PASS notification link opens verified private messages, supports reply alerts, reloads safely and closes without marketing signup')
        await check_managed_reply_alerts(browser, data, delivery=None)
        await check_managed_reply_alerts(browser, data, delivery=False)
        await check_managed_reply_alerts(browser, data, delivery=True)
        print('PASS managed verification supports explicit reply-text preferences before activation, survives ordinary messages and reload, respects STOP and handles older servers')
        for width in [320, 1280]:
            await check_customer_email(browser, data, width)
        print('PASS separate email opt-in, confirmation, reload and turn-off while reply SMS remains pending')
        await browser.close()


if __name__ == '__main__':
    asyncio.run(run())

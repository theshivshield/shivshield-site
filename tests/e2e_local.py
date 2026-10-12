#!/usr/bin/env python3
"""End-to-end checks against a local `npx wrangler pages dev dist` server.

Needs DEV_LOG_EMAILS=true and the test webhook secrets from .dev.vars.example, and reads
sign-in codes from the wrangler log file. Usage:
  python3 tests/e2e_local.py http://127.0.0.1:8788 path/to/wrangler.log
"""
import hashlib
import hmac
import json
import re
import subprocess
import sys
import time
import uuid

import requests

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8788'
LOG = sys.argv[2] if len(sys.argv) > 2 else 'wrangler.log'
RZP_SECRET = 'local-razorpay-webhook-secret'
STRIPE_SECRET = 'whsec_local_stripe_secret'
PASSWORD = 'correct horse battery staple 42'
TS = 'XXXX.DUMMY.TOKEN.XXXX'

passed, failed = 0, []


def check(name, cond, detail=''):
    global passed
    if cond:
        passed += 1
        print(f'  ok   {name}')
    else:
        failed.append(name)
        print(f'  FAIL {name} {detail}')


def session():
    s = requests.Session()
    s.headers['Origin'] = BASE
    return s


def code_for(email, after):
    """Latest 6-digit code emailed to this address after the given log offset."""
    for _ in range(20):
        text = open(LOG, encoding='utf-8', errors='replace').read()[after:]
        found = None
        for m in re.finditer(r'\{"event":"dev\.email".*?\}(?=\s*$)', text, re.M):
            try:
                mail = json.loads(m.group(0))
            except json.JSONDecodeError:
                continue
            if mail.get('to') == email:
                c = re.search(r'\b(\d{6})\b', mail.get('text', ''))
                if c:
                    found = c.group(1)
        if found:
            return found
        time.sleep(0.5)
    return None


def log_size():
    return len(open(LOG, encoding='utf-8', errors='replace').read())


def d1(sql):
    subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'shivshield-db', '--local', '--command', sql],
                   check=True, capture_output=True)


def sign_in(s, email, password=PASSWORD):
    mark = log_size()
    r = s.post(f'{BASE}/api/auth/login', data={'email': email, 'password': password, 'cf-turnstile-response': TS, 'next': '/account'}, allow_redirects=False)
    code = code_for(email, mark)
    r2 = s.post(f'{BASE}/api/auth/verify', data={'code': code or '', 'next': '/account'}, allow_redirects=False)
    return r, r2


def register(s, email, name):
    mark = log_size()
    r = s.post(f'{BASE}/api/auth/register', data={
        'name': name, 'email': email, 'password': PASSWORD, 'confirm': PASSWORD,
        'consent': 'yes', 'cf-turnstile-response': TS, 'next': '/account'}, allow_redirects=False)
    return r, code_for(email, mark)


# Start from clean rate-limit counters so repeated local runs do not trip them.
d1('DELETE FROM rate_limits')

print('Public pages')
for path in ['/', '/courses', '/resources', '/articles', '/articles/cyberark-is-now-idira', '/resources/idira-interview-questions', '/idira-cyberark-training', '/privacy-policy']:
    r = requests.get(BASE + path)
    check(f'GET {path} is 200', r.status_code == 200, r.status_code)
r = requests.get(BASE + '/blog', allow_redirects=False)
check('/blog redirects to /articles', r.status_code == 301 and r.headers.get('Location', '').endswith('/articles'), r.headers.get('Location'))

print('Security headers and guards')
r = requests.get(BASE + '/login')
csp = r.headers.get('Content-Security-Policy', '')
check('/login has a strict CSP', "script-src 'self' https://challenges.cloudflare.com" in csp and 'unsafe-inline' not in csp, csp)
check('/login is not cached', 'no-store' in r.headers.get('Cache-Control', ''), r.headers.get('Cache-Control'))
check('/login frame-ancestors none', "frame-ancestors 'none'" in csp)
r = requests.get(BASE + '/account', allow_redirects=False)
check('/account needs sign-in', r.status_code in (302, 303) and '/login' in r.headers.get('Location', ''), r.status_code)
r = requests.post(BASE + '/api/auth/login', data={'email': 'a@b.co'}, headers={'Origin': 'https://evil.example'}, allow_redirects=False)
check('cross-site POST is blocked', r.status_code == 403, r.status_code)
r = requests.post(BASE + '/api/auth/login', data={'email': 'a@b.co'}, allow_redirects=False)
check('POST without Origin is blocked', r.status_code == 403, r.status_code)

print('Registration and email MFA')
student_email = f'student-{uuid.uuid4().hex[:8]}@example.com'
s = session()
r, code = register(s, student_email, 'Test Student')
check('register redirects to code page', r.status_code == 303 and '/login/verify' in r.headers.get('Location', ''), r.status_code)
check('a code was emailed', code is not None)
check('challenge cookie is HttpOnly', 'HttpOnly' in r.headers.get('Set-Cookie', ''), r.headers.get('Set-Cookie'))
r = s.post(f'{BASE}/api/auth/verify', data={'code': '000000' if code != '000000' else '111111'}, allow_redirects=False)
check('wrong code is refused', 'e=code' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s.post(f'{BASE}/api/auth/verify', data={'code': code, 'next': '/account'}, allow_redirects=False)
check('right code signs in', r.status_code == 303 and r.headers.get('Location') == '/account', (r.status_code, r.headers.get('Location')))
cookies = r.headers.get('Set-Cookie', '')
check('session cookie set HttpOnly SameSite', 'ss_session=' in cookies and 'HttpOnly' in cookies and 'SameSite=Lax' in cookies, cookies)
r = s.get(BASE + '/account')
check('account page shows the student', r.status_code == 200 and 'Welcome back, Test' in r.text, r.status_code)
r = s.post(f'{BASE}/api/auth/verify', data={'code': code}, allow_redirects=False)
check('a used code cannot be replayed', '/account' not in r.headers.get('Location', '') or 'e=' in r.headers.get('Location', ''), r.headers.get('Location'))

print('Sign-in protections')
s2 = session()
r = s2.post(f'{BASE}/api/auth/login', data={'email': student_email, 'password': 'wrong password here', 'cf-turnstile-response': TS}, allow_redirects=False)
check('wrong password is refused', 'e=credentials' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s2.post(f'{BASE}/api/auth/login', data={'email': 'nobody-' + uuid.uuid4().hex[:6] + '@example.com', 'password': PASSWORD, 'cf-turnstile-response': TS}, allow_redirects=False)
check('unknown email gets the same answer', 'e=credentials' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s2.post(f'{BASE}/api/auth/login', data={'email': student_email, 'password': PASSWORD}, allow_redirects=False)
check('missing captcha is refused', 'e=captcha' in r.headers.get('Location', ''), r.headers.get('Location'))
s3 = session()
r, _ = register(s3, student_email, 'Someone Else')
check('registering an existing email does not reveal it', r.status_code == 303 and '/login/verify' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s3.post(f'{BASE}/api/auth/register', data={'name': 'X', 'email': 'short@example.com', 'password': 'short', 'confirm': 'short', 'consent': 'yes', 'cf-turnstile-response': TS}, allow_redirects=False)
check('short password is refused', 'e=too_short' in r.headers.get('Location', ''), r.headers.get('Location'))
s4 = session()
mark = log_size()
s4.post(f'{BASE}/api/auth/login', data={'email': student_email, 'password': PASSWORD, 'cf-turnstile-response': TS}, allow_redirects=False)
results = [s4.post(f'{BASE}/api/auth/verify', data={'code': f'{i:06d}'}, allow_redirects=False).headers.get('Location', '') for i in range(1, 7)]
real = code_for(student_email, mark)
r = s4.post(f'{BASE}/api/auth/verify', data={'code': real}, allow_redirects=False)
check('code locks after 5 wrong tries', 'e=code_expired' in r.headers.get('Location', '') or 'e=code' in r.headers.get('Location', ''), (results, r.headers.get('Location')))

print('Course access')
r = s.get(BASE + '/learn/idira/1')
check('module 1 is open as a free preview', r.status_code == 200 and 'Learning notes' in r.text and 'Mark notes as done' in r.text, r.status_code)
r = s.get(BASE + '/learn/idira/2')
check('module 2 is locked before purchase', r.status_code == 200 and 'part of the full course' in r.text, r.status_code)
r = s.post(BASE + '/api/progress', data={'platform': 'idira', 'module': '1', 'part': 'lesson', 'done': 'true'}, allow_redirects=False)
check('progress can be saved', r.status_code == 303, r.status_code)
r = s.post(BASE + '/api/progress', data={'platform': 'idira', 'module': '2', 'part': 'lesson'}, headers={'Accept': 'application/json'}, allow_redirects=False)
check('progress on a locked module is refused', r.status_code == 403, r.status_code)
r = s.get(BASE + '/learn/idira')
check('course outline shows progress', 'status-dot half' in r.text, '')
r = s.get(BASE + f'/api/files/{uuid.uuid4()}')
check('unknown file is 404', r.status_code == 404, r.status_code)
r = s.get(BASE + '/studio', allow_redirects=False)
check('students cannot open the studio', r.status_code in (302, 303) and 'forbidden' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s.post(BASE + '/api/studio/enrol', data={'action': 'grant', 'email': student_email, 'platform': 'idira', 'kind': 'selfpaced'}, allow_redirects=False)
check('students cannot grant access', 'e=forbidden' in r.headers.get('Location', ''), r.headers.get('Location'))

print('Checkout')
r = s.get(BASE + '/checkout/selfpaced-idira')
check('checkout page loads', r.status_code == 200 and 'Choose how to pay' in r.text, r.status_code)
check('checkout CSP allows Razorpay', 'checkout.razorpay.com' in r.headers.get('Content-Security-Policy', ''))
r = s.post(BASE + '/api/pay/stripe/checkout', data={'product': 'selfpaced-idira', 'terms': 'yes'}, allow_redirects=False)
check('Stripe checkout says payments are off when unconfigured', 'e=payment_unavailable' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s.post(BASE + '/api/pay/stripe/checkout', data={'product': 'selfpaced-idira'}, allow_redirects=False)
check('checkout needs the terms box', 'e=consent' in r.headers.get('Location', ''), r.headers.get('Location'))
r = requests.get(BASE + '/checkout/live-okta', allow_redirects=False)
check('checkout needs an account', r.status_code in (302, 303) and '/register' in r.headers.get('Location', ''), r.headers.get('Location'))

print('Payment webhooks')
uid = re.search(r'"id":\s*"([^"]+)"', subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'shivshield-db', '--local', '--json', '--command', f"SELECT id FROM users WHERE email = '{student_email}'"], capture_output=True, text=True).stdout).group(1)
oid = 'SSTEST' + uuid.uuid4().hex[:8].upper()
d1(f"INSERT INTO orders (id, user_id, product, platform, kind, currency, amount, provider, provider_order_id) VALUES ('{oid}', '{uid}', 'selfpaced-idira', 'idira', 'selfpaced', 'INR', 999900, 'razorpay', 'order_{oid}')")
payload = json.dumps({'event': 'order.paid', 'payload': {'payment': {'entity': {'id': 'pay_' + oid, 'order_id': 'order_' + oid, 'amount': 100, 'currency': 'INR', 'status': 'captured'}}}})
sig = hmac.new(RZP_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
r = requests.post(BASE + '/api/pay/razorpay/webhook', data=payload, headers={'X-Razorpay-Signature': 'f' * 64, 'Content-Type': 'application/json'})
check('webhook with a bad signature is refused', r.status_code == 401, r.status_code)
r = requests.post(BASE + '/api/pay/razorpay/webhook', data=payload, headers={'X-Razorpay-Signature': sig, 'Content-Type': 'application/json'})
r = s.get(BASE + '/learn/idira/2')
check('a wrong amount does not grant access', 'part of the full course' in r.text)
payload = json.dumps({'event': 'order.paid', 'payload': {'payment': {'entity': {'id': 'pay_' + oid, 'order_id': 'order_' + oid, 'amount': 999900, 'currency': 'INR', 'status': 'captured'}}}})
sig = hmac.new(RZP_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
r = requests.post(BASE + '/api/pay/razorpay/webhook', data=payload, headers={'X-Razorpay-Signature': sig, 'X-Razorpay-Event-Id': 'evt_' + oid, 'Content-Type': 'application/json'})
check('signed Razorpay webhook accepted', r.status_code == 200, r.status_code)
r = s.get(BASE + '/learn/idira/2')
check('payment unlocks module 2', r.status_code == 200 and 'part of the full course' not in r.text and 'Practice lab' in r.text)
r = s.get(BASE + '/account')
check('order shows as paid', oid in r.text and 'Paid' in r.text)
# Stripe: signed event for an order we created
soid = 'SSTEST' + uuid.uuid4().hex[:8].upper()
d1(f"INSERT INTO orders (id, user_id, product, platform, kind, currency, amount, provider, provider_order_id) VALUES ('{soid}', '{uid}', 'selfpaced-okta', 'okta', 'selfpaced', 'USD', 14900, 'stripe', 'cs_test_{soid}')")
event = json.dumps({'id': 'evt_' + soid, 'type': 'checkout.session.completed', 'data': {'object': {'id': 'cs_test_' + soid, 'payment_status': 'paid', 'amount_total': 14900, 'currency': 'usd', 'payment_intent': 'pi_' + soid, 'metadata': {'order_id': soid}}}})
t = str(int(time.time()))
v1 = hmac.new(STRIPE_SECRET.encode(), f'{t}.{event}'.encode(), hashlib.sha256).hexdigest()
r = requests.post(BASE + '/api/pay/stripe/webhook', data=event, headers={'Stripe-Signature': f't={int(t) - 600},v1={v1}', 'Content-Type': 'application/json'})
check('stale Stripe signature is refused', r.status_code == 400, r.status_code)
r = requests.post(BASE + '/api/pay/stripe/webhook', data=event, headers={'Stripe-Signature': f't={t},v1={v1}', 'Content-Type': 'application/json'})
check('signed Stripe webhook accepted', r.status_code == 200, r.status_code)
r = s.get(BASE + '/learn/okta/2')
check('Stripe payment unlocks Okta', r.status_code == 200 and 'part of the full course' not in r.text)
refund = json.dumps({'id': 'evt_r_' + soid, 'type': 'charge.refunded', 'data': {'object': {'id': 'ch_1', 'payment_intent': 'pi_' + soid}}})
t = str(int(time.time()))
v1 = hmac.new(STRIPE_SECRET.encode(), f'{t}.{refund}'.encode(), hashlib.sha256).hexdigest()
requests.post(BASE + '/api/pay/stripe/webhook', data=refund, headers={'Stripe-Signature': f't={t},v1={v1}', 'Content-Type': 'application/json'})
r = s.get(BASE + '/learn/okta/2')
check('refund removes access', 'part of the full course' in r.text)

print('Admin studio and private files')
admin = session()
r, code = register(admin, 'admin@example.com', 'Site Admin')
if code is None:  # already registered on a previous run
    r1, r2 = sign_in(admin, 'admin@example.com')
    loc = r2.headers.get('Location')
else:
    r2 = admin.post(f'{BASE}/api/auth/verify', data={'code': code, 'next': '/account'}, allow_redirects=False)
    loc = r2.headers.get('Location')
check('admin lands in the studio', loc == '/studio', loc)
r = admin.get(BASE + '/studio')
check('studio loads for admin', r.status_code == 200 and 'Course media' in r.text, r.status_code)
pdf = b'%PDF-1.4\n% test lab guide\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n'
r = admin.post(BASE + '/api/studio/document', data={'platform': 'idira', 'module': '1', 'title': 'Lab guide'}, files={'file': ('lab-guide.pdf', pdf, 'application/pdf')}, allow_redirects=False)
check('admin can upload a PDF', r.status_code == 303 and 'm=uploaded' in r.headers.get('Location', ''), r.headers.get('Location'))
r = admin.post(BASE + '/api/studio/document', data={'platform': 'idira', 'module': '1'}, files={'file': ('evil.pdf', b'MZ\x90\x00 not a pdf', 'application/pdf')}, allow_redirects=False)
check('a fake PDF is refused', 'e=file_type' in r.headers.get('Location', ''), r.headers.get('Location'))
r = admin.post(BASE + '/api/studio/document', data={'platform': 'idira', 'module': '1'}, files={'file': ('page.html', b'<script>alert(1)</script>', 'text/html')}, allow_redirects=False)
check('HTML upload is refused', 'e=file_type' in r.headers.get('Location', ''), r.headers.get('Location'))
r = admin.post(BASE + '/api/studio/document', data={'platform': 'beyondtrust', 'module': '3', 'title': 'Paid guide'}, files={'file': ('paid.pdf', pdf, 'application/pdf')}, allow_redirects=False)
page = s.get(BASE + '/learn/idira/1').text
ids = re.findall(r'/api/files/([0-9a-f-]{36})', page)
check('student sees the download on module 1', len(ids) >= 1)
if ids:
    r = s.get(BASE + '/api/files/' + ids[-1])
    check('student can download a free-module file', r.status_code == 200 and r.content.startswith(b'%PDF'), r.status_code)
    check('download is sandboxed', 'sandbox' in r.headers.get('Content-Security-Policy', '') and 'attachment' in r.headers.get('Content-Disposition', ''))
    r = requests.get(BASE + '/api/files/' + ids[-1], allow_redirects=False)
    check('anonymous download is refused', r.status_code in (302, 303), r.status_code)
studio = admin.get(BASE + '/studio?platform=beyondtrust').text
paid_ids = re.findall(r'/api/files/([0-9a-f-]{36})', studio)
if paid_ids:
    r = s.get(BASE + '/api/files/' + paid_ids[-1])
    check('student cannot download a paid file', r.status_code == 403, r.status_code)
r = admin.post(BASE + '/api/studio/enrol', data={'action': 'grant', 'email': student_email, 'platform': 'beyondtrust', 'kind': 'selfpaced'}, allow_redirects=False)
check('admin can grant access', 'm=enrolled' in r.headers.get('Location', ''), r.headers.get('Location'))
if paid_ids:
    r = s.get(BASE + '/api/files/' + paid_ids[-1])
    check('granted student can download', r.status_code == 200, r.status_code)
r = admin.get(BASE + '/studio/students')
check('students page lists the student', student_email in r.text)
r = admin.post(BASE + '/api/studio/video', data={'platform': 'idira', 'module': '1', 'title': 'Intro', 'size': '1000', 'filename': 'a.mp4'}, headers={'Accept': 'application/json'})
check('video upload explains Stream is not connected', r.status_code == 503 and 'Stream' in r.text, r.status_code)

print('Account security and privacy')
r = s.get(BASE + '/account/security')
check('security page lists sessions', r.status_code == 200 and 'This device' in r.text)
r = s.get(BASE + '/api/account/export')
check('data export downloads JSON', r.status_code == 200 and json.loads(r.text)['profile']['email'] == student_email)
r = s.post(BASE + '/api/account/password', data={'current': 'wrong wrong wrong', 'password': 'another long passphrase 7', 'confirm': 'another long passphrase 7'}, allow_redirects=False)
check('password change needs the current password', 'e=current_password' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s.post(BASE + '/api/auth/logout', allow_redirects=False)
check('sign out works', '/login?m=signed_out' in r.headers.get('Location', ''))
r = s.get(BASE + '/account', allow_redirects=False)
check('old session no longer works', r.status_code in (302, 303))

print()
print(f'{passed} passed, {len(failed)} failed')
if failed:
    print('Failed:', *failed, sep='\n  ')
    sys.exit(1)

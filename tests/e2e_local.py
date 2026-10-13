#!/usr/bin/env python3
"""End-to-end checks against a local `npx wrangler pages dev dist` server.

Needs DEV_LOG_EMAILS=true and the test webhook secrets from .dev.vars.example, and reads
sign-in codes from the wrangler log file. The BASE host must be 127.0.0.1 or localhost, since
emails are only printed to the log for local requests. Usage:
  python3 tests/e2e_local.py http://127.0.0.1:8788 path/to/wrangler.log

The last section restarts the local server twice (with ADMIN_EMAILS changed in .dev.vars, then
with the original file restored), appending its output to the same log file. Set
E2E_SKIP_RESTART=1 to leave the server alone and skip that section.
"""
import hashlib
import hmac
import json
import os
import re
import signal
import socket
import subprocess
import sys
import time
import uuid
from urllib.parse import urlparse

import requests

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8788'
LOG = sys.argv[2] if len(sys.argv) > 2 else 'wrangler.log'
SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = urlparse(BASE).hostname or '127.0.0.1'
PORT = urlparse(BASE).port or 8788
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
                   check=True, capture_output=True, cwd=SITE)


def d1_rows(sql):
    out = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'shivshield-db', '--local', '--json', '--command', sql],
                         check=True, capture_output=True, text=True, cwd=SITE).stdout
    return json.loads(out)[0]['results']


def d1_value(sql):
    rows = d1_rows(sql)
    return next(iter(rows[0].values())) if rows else None


def reset_limits():
    """Every request comes from 127.0.0.1, so sections start with fresh counters."""
    d1("DELETE FROM rate_limits WHERE key <> 'housekeeping'")


def wrong(code):
    """A 6-digit code that is not the given one."""
    return f'{(int(code or 0) + 1) % 1_000_000:06d}'


def location(r):
    return r.headers.get('Location', '')


def start_login(s, email, password=PASSWORD):
    """Password step only. Returns the response and the code emailed for it (or None)."""
    mark = log_size()
    r = s.post(f'{BASE}/api/auth/login', data={'email': email, 'password': password, 'cf-turnstile-response': TS, 'next': '/account'}, allow_redirects=False)
    return r, (code_for(email, mark) if '/login/verify' in location(r) else None)


def verify(s, code):
    return location(s.post(f'{BASE}/api/auth/verify', data={'code': code or '', 'next': '/account'}, allow_redirects=False))


def sign_in(s, email, password=PASSWORD):
    r, code = start_login(s, email, password)
    r2 = s.post(f'{BASE}/api/auth/verify', data={'code': code or '', 'next': '/account'}, allow_redirects=False)
    return r, r2


def register(s, email, name, password=PASSWORD):
    mark = log_size()
    r = s.post(f'{BASE}/api/auth/register', data={
        'name': name, 'email': email, 'password': password, 'confirm': password,
        'consent': 'yes', 'adult': 'yes', 'cf-turnstile-response': TS, 'next': '/account'}, allow_redirects=False)
    return r, code_for(email, mark)


def new_account(prefix):
    """Registers and confirms a fresh account. Returns its signed-in session and email."""
    email = f'{prefix}-{uuid.uuid4().hex[:8]}@example.com'
    s = session()
    _, code = register(s, email, prefix.title())
    ok = verify(s, code) == '/account'
    return s, email, ok


def cookie_shape(r):
    """The Set-Cookie header with the cookie's value removed, to compare two answers."""
    return re.sub(r'=[^;]*', '=', r.headers.get('Set-Cookie', ''), count=1)


def same_answer(a, b):
    return a.status_code == b.status_code and location(a) == location(b) and cookie_shape(a) == cookie_shape(b)


def stripe_post(event):
    body = json.dumps(event)
    t = str(int(time.time()))
    v1 = hmac.new(STRIPE_SECRET.encode(), f'{t}.{body}'.encode(), hashlib.sha256).hexdigest()
    return requests.post(BASE + '/api/pay/stripe/webhook', data=body, headers={'Stripe-Signature': f't={t},v1={v1}', 'Content-Type': 'application/json'})


def rzp_post(event, event_id=None):
    body = json.dumps(event)
    headers = {'X-Razorpay-Signature': hmac.new(RZP_SECRET.encode(), body.encode(), hashlib.sha256).hexdigest(), 'Content-Type': 'application/json'}
    if event_id:
        headers['X-Razorpay-Event-Id'] = event_id
    return requests.post(BASE + '/api/pay/razorpay/webhook', data=body, headers=headers)


def rzp_paid(order_id, amount):
    return rzp_post({'event': 'order.paid', 'payload': {'payment': {'entity': {
        'id': 'pay_' + order_id, 'order_id': 'order_' + order_id, 'amount': amount, 'currency': 'INR', 'status': 'captured'}}}}, 'evt_' + order_id)


def rzp_full_refund(order_id, amount):
    return rzp_post({'event': 'refund.processed', 'payload': {
        'refund': {'entity': {'id': 'rfnd_' + order_id, 'payment_id': 'pay_' + order_id, 'amount': amount}},
        'payment': {'entity': {'id': 'pay_' + order_id, 'order_id': 'order_' + order_id, 'amount': amount, 'currency': 'INR',
                               'status': 'refunded', 'amount_refunded': amount, 'refund_status': 'full'}}}}, 'evt_rf_' + order_id)


def new_order(user_id, product, provider, currency, amount, provider_order_id):
    order_id = 'SSTEST' + uuid.uuid4().hex[:8].upper()
    platform, kind = product.split('-', 1)[1], product.split('-', 1)[0]
    d1(f"INSERT INTO orders (id, user_id, product, platform, kind, currency, amount, provider, provider_order_id) "
       f"VALUES ('{order_id}', '{user_id}', '{product}', '{platform}', '{kind}', '{currency}', {amount}, '{provider}', '{provider_order_id.format(order_id)}')")
    return order_id


def locked(s, platform):
    return 'part of the full course' in s.get(f'{BASE}/learn/{platform}/2').text


# Restarting the local server (last section) --------------------------------------------

def port_open():
    try:
        socket.create_connection((HOST, PORT), timeout=1).close()
        return True
    except OSError:
        return False


def stop_server():
    """Stops the `wrangler pages dev` serving this port and its workerd children, never this script."""
    procs = []
    for line in subprocess.run(['ps', '-eo', 'pid=,ppid=,args='], capture_output=True, text=True).stdout.splitlines():
        parts = line.split(None, 2)
        if len(parts) >= 2:
            procs.append((int(parts[0]), int(parts[1]), parts[2] if len(parts) > 2 else ''))
    parent = {p: pp for p, pp, _ in procs}
    mine, p = set(), os.getpid()
    while p in parent and p not in mine:
        mine.add(p)
        p = parent[p]
    targets = {p for p, _, args in procs if 'wrangler pages dev' in args and f'--port {PORT}' in args} - mine
    grew = True
    while grew:
        grew = False
        for p, pp, _ in procs:
            if pp in targets and p not in targets and p not in mine:
                targets.add(p)
                grew = True
    def alive(p):
        try:
            with open(f'/proc/{p}/stat') as f:
                return f.read().rsplit(')', 1)[1].split()[0] != 'Z'
        except OSError:
            return False

    # Wait for the processes themselves to exit, not only the port: a dying server that still
    # writes to the log could overwrite what the new one appends.
    for sig in (signal.SIGTERM, signal.SIGKILL):
        for p in targets:
            try:
                os.kill(p, sig)
            except ProcessLookupError:
                pass
        for _ in range(40):
            if not port_open() and not any(alive(p) for p in targets):
                return
            time.sleep(0.5)


def start_server():
    log = open(LOG, 'ab')
    subprocess.Popen(['npx', 'wrangler', 'pages', 'dev', 'dist', '--port', str(PORT), '--ip', HOST], cwd=SITE,
                     stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    log.close()
    for _ in range(120):
        try:
            if requests.get(BASE + '/', timeout=2).status_code == 200:
                return True
        except requests.RequestException:
            pass
        time.sleep(1)
    return False


def restart_server():
    stop_server()
    return start_server()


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
r = requests.post(BASE + '/api/auth/login', data={'email': 'a@b.co', 'password': 'x' * 70000}, headers={'Origin': BASE}, allow_redirects=False)
check('an oversized form is refused before it is read', r.status_code == 413, r.status_code)
r = requests.post(BASE + '/api/auth/reset', data={'code': '123456', 'password': PASSWORD, 'confirm': PASSWORD, 'adult': 'yes'}, headers={'Origin': BASE}, allow_redirects=False)
check('a password reset without consent is refused', 'e=consent' in location(r), location(r))

print('Registration and email MFA')
student_email = f'student-{uuid.uuid4().hex[:8]}@example.com'
s = session()
r, code = register(s, student_email, 'Test Student')
check('register redirects to code page', r.status_code == 303 and '/login/verify' in r.headers.get('Location', ''), r.status_code)
check('a code was emailed', code is not None)
check('challenge cookie is HttpOnly', 'HttpOnly' in r.headers.get('Set-Cookie', ''), r.headers.get('Set-Cookie'))
consent = d1_value(f"SELECT consent_version FROM users WHERE email = '{student_email}'")
check('no consent is recorded before the email is confirmed', consent == '', consent)
r = s.post(f'{BASE}/api/auth/verify', data={'code': '000000' if code != '000000' else '111111'}, allow_redirects=False)
check('wrong code is refused', 'e=code' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s.post(f'{BASE}/api/auth/verify', data={'code': code, 'next': '/account'}, allow_redirects=False)
check('right code signs in', r.status_code == 303 and r.headers.get('Location') == '/account', (r.status_code, r.headers.get('Location')))
cookies = r.headers.get('Set-Cookie', '')
check('session cookie set HttpOnly SameSite', 'ss_session=' in cookies and 'HttpOnly' in cookies and 'SameSite=Lax' in cookies, cookies)
row = (d1_rows(f"SELECT consent_version, email_verified_at FROM users WHERE email = '{student_email}'") or [{}])[0]
check('consent is recorded when the email is confirmed', str(row.get('consent_version')).startswith('privacy-policy-') and row.get('email_verified_at'), row)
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
r = s3.post(f'{BASE}/api/auth/register', data={'name': 'X', 'email': 'short@example.com', 'password': 'short', 'confirm': 'short', 'consent': 'yes', 'adult': 'yes', 'cf-turnstile-response': TS}, allow_redirects=False)
check('short password is refused', 'e=too_short' in r.headers.get('Location', ''), r.headers.get('Location'))
minor_email = f'minor-{uuid.uuid4().hex[:8]}@example.com'
r = s3.post(f'{BASE}/api/auth/register', data={'name': 'Young', 'email': minor_email, 'password': PASSWORD, 'confirm': PASSWORD, 'consent': 'yes', 'cf-turnstile-response': TS}, allow_redirects=False)
created = d1_value(f"SELECT COUNT(*) AS n FROM users WHERE email = '{minor_email}'")
check('registration without the 18+ box is refused', 'e=adult' in location(r) and created == 0, (location(r), created))
s4 = session()
mark = log_size()
s4.post(f'{BASE}/api/auth/login', data={'email': student_email, 'password': PASSWORD, 'cf-turnstile-response': TS}, allow_redirects=False)
results = [s4.post(f'{BASE}/api/auth/verify', data={'code': f'{i:06d}'}, allow_redirects=False).headers.get('Location', '') for i in range(1, 7)]
real = code_for(student_email, mark)
r = s4.post(f'{BASE}/api/auth/verify', data={'code': real}, allow_redirects=False)
check('code locks after 5 wrong tries', 'e=code_expired' in r.headers.get('Location', '') or 'e=code' in r.headers.get('Location', ''), (results, r.headers.get('Location')))
check('the 5th wrong code closes the challenge', 'e=code_expired' in results[4] and '/account' not in location(r), results)

print('Code guessing limits')
reset_limits()
g, g_email, ok = new_account('guess')
check('a fresh account registers and confirms', ok)
r, real = start_login(g, g_email)
first = [verify(g, wrong(real)) for _ in range(4)]
d1(f"UPDATE challenges SET last_sent_at = datetime('now', '-2 minutes') WHERE purpose = 'login' AND user_id = (SELECT id FROM users WHERE email = '{g_email}')")
mark = log_size()
r = g.post(f'{BASE}/api/auth/resend', data={'purpose': 'login', 'next': '/account'}, allow_redirects=False)
resent = code_for(g_email, mark)
check('resend sends a new code', 'm=code_sent' in location(r) and resent is not None, (location(r), resent))
loc = verify(g, wrong(resent or real))
check('resend does not reset the guess budget (5th wrong code closes the challenge)', 'e=code_expired' in loc, (first, loc))
loc = verify(g, resent)
check('the resent code is dead once the budget is used', '/account' not in loc and 'e=code' in loc, loc)
r, real = start_login(g, g_email)
more = [verify(g, wrong(real)) for _ in range(5)]
r, real = start_login(g, g_email)
loc = verify(g, real)
check('after 10 wrong codes in a day even the right code is refused', 'e=code_locked' in loc, (more, loc))
mark = log_size()
g.post(f'{BASE}/api/auth/forgot', data={'email': g_email, 'cf-turnstile-response': TS}, allow_redirects=False)
reset_code = code_for(g_email, mark)
new_pw = f'e2e reset passphrase {uuid.uuid4().hex[:6]}'
r = g.post(f'{BASE}/api/auth/reset', data={'code': reset_code or '', 'password': new_pw, 'confirm': new_pw, 'consent': 'yes', 'adult': 'yes'}, allow_redirects=False)
check('the sign-in code cap does not block a password reset', location(r) == '/login?m=reset', location(r))

print('Lockout and account discovery')
reset_limits()
v, v_email, ok = new_account('victim')
check('a fresh account registers and confirms', ok)
for _ in range(10):
    requests.post(f'{BASE}/api/auth/login', data={'email': v_email, 'password': 'any password at all', 'next': '/account'}, headers={'Origin': BASE}, allow_redirects=False)
for _ in range(5):
    requests.post(f'{BASE}/api/auth/forgot', data={'email': v_email}, headers={'Origin': BASE}, allow_redirects=False)
counted = d1_value("SELECT COUNT(*) AS n FROM rate_limits WHERE key LIKE 'login:email:%' OR key LIKE 'forgot:email:%'")
check('requests without a solved bot check do not count against the email', counted == 0, counted)
attacker = session()
r, login_code = start_login(attacker, v_email)
check('so the right password still gets a code after them', '/login/verify' in location(r) and login_code is not None, location(r))
victim, stranger = session(), session()
nobody = f'nobody-{uuid.uuid4().hex[:8]}@example.com'
mark = log_size()
a = victim.post(f'{BASE}/api/auth/forgot', data={'email': v_email, 'cf-turnstile-response': TS}, allow_redirects=False)
b = stranger.post(f'{BASE}/api/auth/forgot', data={'email': nobody, 'cf-turnstile-response': TS}, allow_redirects=False)
check('forgot-password answers known and unknown emails the same way', same_answer(a, b) and location(a) == '/reset-password', (a.status_code, location(a), b.status_code, location(b)))
reset_code = code_for(v_email, mark)
check('the reset code is emailed after the answer', reset_code is not None)
keys = [row['key'] for row in d1_rows('SELECT key FROM rate_limits')]
check('rate-limit keys hold no email addresses', not any('@' in k for k in keys) and any(re.fullmatch(r'forgot:email:[0-9a-f]{32}', k) for k in keys), keys)
a = victim.post(f'{BASE}/api/auth/resend', data={'purpose': 'reset'}, allow_redirects=False)
b = stranger.post(f'{BASE}/api/auth/resend', data={'purpose': 'reset'}, allow_redirects=False)
check('an early resend answers known and unknown emails the same way', same_answer(a, b) and 'm=code_sent' in location(a), (location(a), location(b)))
weak = {'code': wrong(reset_code), 'password': 'short', 'confirm': 'short', 'consent': 'yes', 'adult': 'yes'}
a = victim.post(f'{BASE}/api/auth/reset', data=weak, allow_redirects=False)
b = stranger.post(f'{BASE}/api/auth/reset', data=weak, allow_redirects=False)
check('a weak password with a wrong code answers known and unknown emails the same way', same_answer(a, b) and location(a) == '/reset-password?e=code', (location(a), location(b)))
r = victim.post(f'{BASE}/api/auth/reset', data={'code': reset_code, 'password': 'short', 'confirm': 'short', 'consent': 'yes', 'adult': 'yes'}, allow_redirects=False)
check('password rules are checked once the code is right', location(r) == '/reset-password?e=too_short', location(r))
v_password = f'e2e reset passphrase {uuid.uuid4().hex[:6]}'
r = victim.post(f'{BASE}/api/auth/reset', data={'code': reset_code, 'password': v_password, 'confirm': v_password, 'consent': 'yes', 'adult': 'yes'}, allow_redirects=False)
check('the code still works after a weak-password error', location(r) == '/login?m=reset', location(r))
loc = verify(attacker, login_code)
check('a sign-in started before a password reset cannot be finished', loc.endswith('e=code'), loc)
reset_limits()
owner, late = session(), session()
_, r2 = sign_in(owner, v_email, v_password)
r, late_code = start_login(late, v_email, v_password)
changed_pw = f'e2e changed passphrase {uuid.uuid4().hex[:6]}'
r = owner.post(f'{BASE}/api/account/password', data={'current': v_password, 'password': changed_pw, 'confirm': changed_pw}, allow_redirects=False)
check('the owner can change the password', location(r2) == '/account' and 'm=password_changed' in location(r), (location(r2), location(r)))
loc = verify(late, late_code)
check('a sign-in started before a password change cannot be finished', late_code is not None and loc.endswith('e=code'), (late_code, loc))
reset_limits()
results = [location(requests.post(f'{BASE}/api/auth/login', data={'email': nobody, 'password': f'wrong guess {i}', 'cf-turnstile-response': TS}, headers={'Origin': BASE}, allow_redirects=False)) for i in range(9)]
check('8 wrong passwords still lock that email for a while', all('e=credentials' in x for x in results[:8]) and 'e=rate' in results[8], results)
reset_limits()

print('Course access')
r = s.get(BASE + '/learn/idira/1')
check('module 1 is open as a free preview', r.status_code == 200 and 'Learning notes' in r.text and 'Mark notes as done' in r.text, r.status_code)
r = s.get(BASE + '/learn/idira/2')
check('module 2 is locked before purchase', r.status_code == 200 and 'part of the full course' in r.text, r.status_code)
r = s.post(BASE + '/api/progress', data={'platform': 'idira', 'module': '1', 'part': 'lesson', 'done': 'true'}, allow_redirects=False)
check('progress can be saved', r.status_code == 303, r.status_code)
r = s.post(BASE + '/api/progress', data={'platform': 'idira', 'module': '2', 'part': 'lesson'}, headers={'Accept': 'application/json'}, allow_redirects=False)
check('progress on a locked module is refused', r.status_code == 403, r.status_code)
r = s.post(BASE + '/api/progress', data={'platform': 'idira', 'module': '1', 'part': 'lesson', 'pad': 'x' * 5000}, headers={'Accept': 'application/json'}, allow_redirects=False)
check('progress refuses a body over 4 KB with 413', r.status_code == 413, r.status_code)
r = s.post(BASE + '/api/progress', data=iter([b'platform=idira&module=1&part=lesson']), headers={'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json'}, allow_redirects=False)
check('progress refuses a body without Content-Length with 413', r.status_code == 413, r.status_code)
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
uid = d1_value(f"SELECT id FROM users WHERE email = '{student_email}'")
oid = new_order(uid, 'selfpaced-idira', 'razorpay', 'INR', 999900, 'order_{}')
payload = json.dumps({'event': 'order.paid', 'payload': {'payment': {'entity': {'id': 'pay_' + oid, 'order_id': 'order_' + oid, 'amount': 100, 'currency': 'INR', 'status': 'captured'}}}})
r = requests.post(BASE + '/api/pay/razorpay/webhook', data=payload, headers={'X-Razorpay-Signature': 'f' * 64, 'Content-Type': 'application/json'})
check('webhook with a bad signature is refused', r.status_code == 401, r.status_code)
r = rzp_post(json.loads(payload))
check('a wrong amount does not grant access', locked(s, 'idira'))
r = rzp_paid(oid, 999900)
check('signed Razorpay webhook accepted', r.status_code == 200, r.status_code)
r = s.get(BASE + '/learn/idira/2')
check('payment unlocks module 2', r.status_code == 200 and 'part of the full course' not in r.text and 'Practice lab' in r.text)
r = s.get(BASE + '/account')
check('order shows as paid', oid in r.text and 'Paid' in r.text)
oid2 = new_order(uid, 'selfpaced-idira', 'razorpay', 'INR', 999900, 'order_{}')
r = rzp_paid(oid2, 999900)
check('a second payment for the same course is accepted', r.status_code == 200, r.status_code)
r = rzp_full_refund(oid2, 999900)
check('refunding one of two paid orders keeps access', r.status_code == 200 and not locked(s, 'idira'), r.status_code)
r = rzp_full_refund(oid, 999900)
check('refunding the remaining paid order removes access', r.status_code == 200 and locked(s, 'idira'), r.status_code)
early = new_order(uid, 'selfpaced-sailpoint', 'razorpay', 'INR', 999900, 'order_{}')
r = rzp_full_refund(early, 999900)
r2 = rzp_paid(early, 999900)
early_status = d1_value(f"SELECT status FROM orders WHERE id = '{early}'")
reversed_rows = d1_value(f"SELECT COUNT(*) FROM reversed_payments WHERE order_id = '{early}'")
check('a refund reported before the payment is confirmed blocks access', r.status_code == 200 and r2.status_code == 200 and locked(s, 'sailpoint')
      and early_status != 'paid' and reversed_rows == 1, (r.status_code, r2.status_code, early_status, reversed_rows))
# Stripe: signed event for an order we created
soid = new_order(uid, 'selfpaced-okta', 'stripe', 'USD', 14900, 'cs_test_{}')
event = json.dumps({'id': 'evt_' + soid, 'type': 'checkout.session.completed', 'data': {'object': {'id': 'cs_test_' + soid, 'payment_status': 'paid', 'amount_total': 14900, 'currency': 'usd', 'payment_intent': 'pi_' + soid, 'metadata': {'order_id': soid}}}})
t = str(int(time.time()))
v1 = hmac.new(STRIPE_SECRET.encode(), f'{t}.{event}'.encode(), hashlib.sha256).hexdigest()
r = requests.post(BASE + '/api/pay/stripe/webhook', data=event, headers={'Stripe-Signature': f't={int(t) - 600},v1={v1}', 'Content-Type': 'application/json'})
check('stale Stripe signature is refused', r.status_code == 400, r.status_code)
r = requests.post(BASE + '/api/pay/stripe/webhook', data=event, headers={'Stripe-Signature': f't={t},v1={v1}', 'Content-Type': 'application/json'})
check('signed Stripe webhook accepted', r.status_code == 200, r.status_code)
r = s.get(BASE + '/learn/okta/2')
check('Stripe payment unlocks Okta', r.status_code == 200 and 'part of the full course' not in r.text)
r = stripe_post({'id': 'evt_p_' + soid, 'type': 'charge.refunded', 'data': {'object': {'id': 'ch_1', 'payment_intent': 'pi_' + soid, 'amount': 14900, 'amount_refunded': 1000, 'refunded': False}}})
check('a partial refund keeps access', r.status_code == 200 and not locked(s, 'okta'), r.status_code)
r = stripe_post({'id': 'evt_r_' + soid, 'type': 'charge.refunded', 'data': {'object': {'id': 'ch_1', 'payment_intent': 'pi_' + soid, 'amount': 14900, 'amount_refunded': 14900, 'refunded': True}}})
check('refund removes access', r.status_code == 200 and locked(s, 'okta'), r.status_code)
doid = new_order(uid, 'selfpaced-entra', 'stripe', 'USD', 14900, 'cs_test_{}')
r = stripe_post({'id': 'evt_' + doid, 'type': 'checkout.session.completed', 'data': {'object': {'id': 'cs_test_' + doid, 'payment_status': 'paid', 'amount_total': 14900, 'currency': 'usd', 'payment_intent': 'pi_' + doid, 'metadata': {'order_id': doid}}}})
unlocked = not locked(s, 'entra')
r = stripe_post({'id': 'evt_d_' + doid, 'type': 'charge.dispute.closed', 'data': {'object': {'id': 'dp_1', 'status': 'lost', 'payment_intent': 'pi_' + doid}}})
check('a lost chargeback removes access', unlocked and r.status_code == 200 and locked(s, 'entra'), (unlocked, r.status_code))

print('Admin studio and private files')
reset_limits()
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
enquiry = {'kind': 'contact', 'name': 'Test Student', 'email': student_email, 'phone': '+91 98765 43210', 'message': 'Please call me.', 'consent': 'yes', 'cf-turnstile-response': TS}
r = s.post(BASE + '/api/lead', data=enquiry, headers={'Accept': 'application/json'})
check('an enquiry without the 18+ box is refused', r.status_code == 400 and '18 or older' in r.json().get('error', ''), (r.status_code, r.text))
r = s.post(BASE + '/api/lead', data={**enquiry, 'adult': 'yes'}, headers={'Accept': 'application/json'})
check('an enquiry with both boxes is accepted', r.status_code == 200 and r.json().get('ok') is True, (r.status_code, r.text))
r = s.get(BASE + '/api/account/export')
export = r.json() if r.status_code == 200 and 'application/json' in r.headers.get('Content-Type', '') else {}
check('data export downloads JSON', (export.get('profile') or {}).get('email') == student_email, r.status_code)
enquiries = export.get('enquiries') or [{}]
check('export holds every enquiry field except the IP hash', enquiries[-1].get('phone') == '+91 98765 43210' and enquiries[-1].get('user_agent') and 'ip_hash' not in enquiries[-1], enquiries[-1])
events = {a.get('event') for a in export.get('account_activity') or []}
check('export includes the account activity log', {'auth.registered', 'auth.signed_in', 'payment.paid'} <= events, sorted(events))
r = s.post(BASE + '/api/account/password', data={'current': 'wrong wrong wrong', 'password': 'another long passphrase 7', 'confirm': 'another long passphrase 7'}, allow_redirects=False)
check('password change needs the current password', 'e=current_password' in r.headers.get('Location', ''), r.headers.get('Location'))
r = s.post(BASE + '/api/auth/logout', allow_redirects=False)
check('sign out works', '/login?m=signed_out' in r.headers.get('Location', ''))
r = s.get(BASE + '/account', allow_redirects=False)
check('old session no longer works', r.status_code in (302, 303))

if os.environ.get('E2E_SKIP_RESTART') != '1':
    print('Admin removal and retention (restarts the local server)')
    reset_limits()
    admin2 = session()
    _, r2 = sign_in(admin2, 'admin@example.com')
    check('a second admin session is signed in', location(r2) == '/studio', location(r2))
    expired = 'e2e' + uuid.uuid4().hex
    d1(f"INSERT INTO sessions (id, user_id, expires_at) VALUES ('{expired}', '{uid}', '2000-01-01 00:00:00')")
    d1("DELETE FROM rate_limits WHERE key = 'housekeeping'")
    dev_vars = os.path.join(SITE, '.dev.vars')
    original = open(dev_vars, encoding='utf-8').read()
    try:
        open(dev_vars, 'w', encoding='utf-8').write(re.sub(r'(?m)^ADMIN_EMAILS=.*$', 'ADMIN_EMAILS=someone-else@example.com', original))
        check('server restarts without admin@example.com in ADMIN_EMAILS', restart_server())
        r = admin.get(BASE + '/studio', allow_redirects=False)
        check('a removed admin loses the studio on the next request', r.status_code in (302, 303) and 'forbidden' in location(r), (r.status_code, location(r)))
        r = admin.get(BASE + '/account', allow_redirects=False)
        role = d1_value("SELECT role FROM users WHERE email = 'admin@example.com'")
        check('the stored role becomes student and that session goes on as a student', r.status_code == 200 and role == 'student', (r.status_code, role))
        r = admin2.get(BASE + '/account', allow_redirects=False)
        check("the removed admin's other sessions are ended", r.status_code in (302, 303) and '/login' in location(r), (r.status_code, location(r)))
        left = None
        for _ in range(10):
            left = d1_value(f"SELECT COUNT(*) AS n FROM sessions WHERE id = '{expired}'")
            if left == 0:
                break
            time.sleep(1)
        check('housekeeping deletes an expired session row', left == 0, left)
    finally:
        open(dev_vars, 'w', encoding='utf-8').write(original)
        restored = restart_server()
    check('server restarts with the original .dev.vars', restored)
    r = admin.get(BASE + '/studio', allow_redirects=False)
    check('an address added back stays a student until the next password sign-in', r.status_code in (302, 303) and 'forbidden' in location(r), location(r))
    reset_limits()
    _, r2 = sign_in(session(), 'admin@example.com')
    check('the next password sign-in makes it admin again', location(r2) == '/studio', location(r2))

print()
print(f'{passed} passed, {len(failed)} failed')
if failed:
    print('Failed:', *failed, sep='\n  ')
    sys.exit(1)

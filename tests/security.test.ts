import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { hashPassword, randomDigits, timingSafeEqual, verifyPassword, DUMMY_PASSWORD_HASH } from '../src/lib/crypto';
import { cookieName, safeNext, sameOrigin, setCookie, EMAIL_RE } from '../src/lib/http';
import { checkDocument, contentDisposition, documentKey, safeFilename } from '../src/lib/media';
import { verifyRazorpayCheckout, verifyRazorpayWebhook, verifyStripeWebhook } from '../src/lib/payments';
import { findProduct, minorAmount } from '../src/lib/courses';
import { emailRateKey, CONSENT_VERSION } from '../src/lib/auth';
import { EmailNotConfigured, sendEmail, sendLater } from '../src/lib/email';
import { site } from '../src/data/content';

const env = {
  RAZORPAY_KEY_ID: 'rzp_test_x',
  RAZORPAY_KEY_SECRET: 'key-secret',
  RAZORPAY_WEBHOOK_SECRET: 'hook-secret',
  STRIPE_WEBHOOK_SECRET: 'whsec_test',
} as unknown as Env;
const hex = (secret: string, msg: string) => createHmac('sha256', secret).update(msg).digest('hex');

describe('passwords', () => {
  it('hashes with a salt and verifies', async () => {
    const a = await hashPassword('a long enough passphrase', 'pepper');
    const b = await hashPassword('a long enough passphrase', 'pepper');
    expect(a).not.toEqual(b);
    expect(a.startsWith('pbkdf2-sha256$100000$')).toBe(true);
    expect(await verifyPassword('a long enough passphrase', a, 'pepper')).toBe(true);
    expect(await verifyPassword('a long enough passphrasE', a, 'pepper')).toBe(false);
  });
  it('depends on the pepper', async () => {
    const h = await hashPassword('another passphrase here', 'pepper-1');
    expect(await verifyPassword('another passphrase here', h, 'pepper-2')).toBe(false);
  });
  it('never matches the dummy hash', async () => {
    expect(await verifyPassword('', DUMMY_PASSWORD_HASH, 'pepper')).toBe(false);
  });
  it('rejects malformed stored hashes', async () => {
    expect(await verifyPassword('x', 'garbage', 'p')).toBe(false);
    expect(await verifyPassword('x', 'pbkdf2-sha256$1$aa$bb', 'p')).toBe(false);
  });
});

describe('codes and comparisons', () => {
  it('makes 6-digit codes with leading zeros allowed', () => {
    for (let i = 0; i < 200; i++) expect(randomDigits(6)).toMatch(/^\d{6}$/);
  });
  it('compares in constant shape', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });
});

describe('redirect and cookie safety', () => {
  it('only allows local next paths', () => {
    expect(safeNext('/learn/idira/2')).toBe('/learn/idira/2');
    expect(safeNext('https://evil.example')).toBe('/account');
    expect(safeNext('//evil.example')).toBe('/account');
    expect(safeNext('/\\evil.example')).toBe('/account');
    expect(safeNext('/\r\nSet-Cookie:x')).toBe('/account');
    expect(safeNext('/%0d%0a')).toBe('/%0d%0a'); // still encoded, so harmless in a Location header
    expect(safeNext(null)).toBe('/account');
  });
  it('uses __Host- cookies on https only', () => {
    expect(cookieName('ss_session', new URL('https://shivshield.com/'))).toBe('__Host-ss_session');
    expect(cookieName('ss_session', new URL('http://127.0.0.1:8788/'))).toBe('ss_session');
    const c = setCookie(new URL('https://shivshield.com/'), 'ss_session', 'v', 60);
    expect(c).toContain('Secure');
    expect(c).toContain('HttpOnly');
    expect(c).toContain('SameSite=Lax');
    expect(c).toContain('Path=/');
  });
  it('checks request origin', () => {
    const url = new URL('https://shivshield.com/api/auth/login');
    expect(sameOrigin(new Request(url, { method: 'POST', headers: { Origin: 'https://shivshield.com' } }), url)).toBe(true);
    expect(sameOrigin(new Request(url, { method: 'POST', headers: { Origin: 'https://evil.example' } }), url)).toBe(false);
    expect(sameOrigin(new Request(url, { method: 'POST' }), url)).toBe(false);
  });
  it('validates emails', () => {
    expect(EMAIL_RE.test('alok@shivshield.com')).toBe(true);
    expect(EMAIL_RE.test('a@b')).toBe(false);
    expect(EMAIL_RE.test('<script>@x.com')).toBe(false);
  });
});

describe('uploads', () => {
  const bytes = (s: string) => new TextEncoder().encode(s);
  it('accepts real PDFs and rejects disguised files', () => {
    expect(checkDocument('guide.pdf', bytes('%PDF-1.7 ...'))?.mime).toBe('application/pdf');
    expect(checkDocument('guide.pdf', bytes('MZ....'))).toBeNull();
    expect(checkDocument('page.html', bytes('<html>'))).toBeNull();
    expect(checkDocument('image.svg', bytes('<svg>'))).toBeNull();
    expect(checkDocument('notes.txt', new Uint8Array([0x41, 0x00, 0x42]))).toBeNull();
    expect(checkDocument('notes.txt', bytes('plain text'))?.mime).toContain('text/plain');
  });
  it('makes safe names and keys', () => {
    expect(safeFilename('../../etc/passwd')).not.toContain('/');
    expect(safeFilename('Lab Guide (v2).pdf')).toBe('Lab-Guide-v2.pdf');
    expect(documentKey('idira', 3, 'abc', 'a b.pdf')).toBe('courses/idira/03/abc/a-b.pdf');
    expect(contentDisposition('na"me.pdf')).not.toMatch(/filename="[^"]*"[^;]*"/);
  });
});

describe('payment signatures', () => {
  it('verifies Razorpay checkout signatures', async () => {
    const sig = hex('key-secret', 'order_1|pay_1');
    expect(await verifyRazorpayCheckout(env, 'order_1', 'pay_1', sig)).toBe(true);
    expect(await verifyRazorpayCheckout(env, 'order_1', 'pay_2', sig)).toBe(false);
  });
  it('verifies Razorpay webhooks', async () => {
    const body = '{"event":"order.paid"}';
    expect(await verifyRazorpayWebhook(env, body, hex('hook-secret', body))).toBe(true);
    expect(await verifyRazorpayWebhook(env, body + ' ', hex('hook-secret', body))).toBe(false);
    expect(await verifyRazorpayWebhook(env, body, null)).toBe(false);
  });
  it('verifies Stripe webhooks with a time window', async () => {
    const body = '{"id":"evt_1"}';
    const t = 1_800_000_000;
    const v1 = hex('whsec_test', `${t}.${body}`);
    expect(await verifyStripeWebhook(env, body, `t=${t},v1=${v1}`, t + 10)).toBe(true);
    expect(await verifyStripeWebhook(env, body, `t=${t},v1=deadbeef,v1=${v1}`, t)).toBe(true);
    expect(await verifyStripeWebhook(env, body, `t=${t},v1=${v1}`, t + 301)).toBe(false);
    expect(await verifyStripeWebhook(env, body + 'x', `t=${t},v1=${v1}`, t)).toBe(false);
    expect(await verifyStripeWebhook(env, body, `v1=${v1}`, t)).toBe(false);
  });
});

describe('prices come from the course files', () => {
  it('maps products and amounts', () => {
    const p = findProduct('selfpaced-idira');
    expect(p?.platform.id).toBe('idira');
    expect(minorAmount(p!, 'INR')).toBe(p!.priceInr * 100);
    expect(findProduct('selfpaced-unknown')).toBeNull();
    expect(findProduct('free-idira')).toBeNull();
    expect(findProduct('live-sailpoint')?.available).toBe(false);
  });
});

describe('email and consent records', () => {
  const mail = { to: 'student@example.com', subject: '123456 is your code', text: 'Your code is: 123456' };
  it('prints emails to the log only for local requests', async () => {
    const env = { DEV_LOG_EMAILS: 'true' } as unknown as Env;
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await expect(sendEmail(env, mail, 'shivshield.com')).rejects.toBeInstanceOf(EmailNotConfigured);
    await expect(sendEmail(env, mail)).rejects.toBeInstanceOf(EmailNotConfigured);
    expect(log).not.toHaveBeenCalled();
    await sendEmail(env, mail, '127.0.0.1');
    await sendEmail(env, mail, 'localhost');
    expect(log).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
  it('sends after the response when the runtime allows it, and never throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const waited: Promise<unknown>[] = [];
    const locals = { runtime: { ctx: { waitUntil: (p: Promise<unknown>) => waited.push(p) } } } as unknown as App.Locals;
    await sendLater(locals, async () => { throw new Error('provider down'); });
    expect(waited).toHaveLength(1);
    await waited[0];
    let ran = false;
    await sendLater({ runtime: {} } as unknown as App.Locals, async () => { ran = true; });
    expect(ran).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
  it('records the policy version shown on the policy pages', () => {
    expect(CONSENT_VERSION).toBe(`privacy-policy-${site.lastPolicyUpdate}`);
  });
  it('keeps email addresses out of rate-limit keys', async () => {
    const env = { IP_HASH_SALT: 'salt' } as unknown as Env;
    const key = await emailRateKey(env, 'Student@Example.com');
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(await emailRateKey(env, 'student@example.com')).toBe(key);
    expect(await emailRateKey({ IP_HASH_SALT: 'other' } as unknown as Env, 'student@example.com')).not.toBe(key);
  });
});

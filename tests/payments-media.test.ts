import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkDocument, signStreamToken, streamAccessRules, streamAllowedOrigins } from '../src/lib/media';
import { fulfilOrder, razorpayReady, razorpayTestKeyBlocked, refundOrder, reversePayment, stripeReady, testPaymentsAllowed } from '../src/lib/payments';
import { findProduct } from '../src/lib/courses';

const live = new URL('https://shivshield.com/checkout/selfpaced-idira');
const www = new URL('https://www.shivshield.com/checkout/selfpaced-idira');
const preview = new URL('https://abc123.shivshield-site.pages.dev/checkout/selfpaced-idira');
const local = new URL('http://127.0.0.1:8788/checkout/selfpaced-idira');

describe('test-mode payment keys', () => {
  const test = { RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: 's', STRIPE_SECRET_KEY: 'sk_test_x' } as unknown as Env;
  const prod = { RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 's', STRIPE_SECRET_KEY: 'sk_live_x' } as unknown as Env;
  const testPreview = { ...test, PAYMENTS_TEST_MODE: 'true' } as unknown as Env;
  it('allows test payments only locally or where PAYMENTS_TEST_MODE is set', () => {
    expect(testPaymentsAllowed(test, local)).toBe(true);
    expect(testPaymentsAllowed(test, live)).toBe(false);
    expect(testPaymentsAllowed(test, preview)).toBe(false);
    expect(testPaymentsAllowed(test, undefined)).toBe(false);
    expect(testPaymentsAllowed(testPreview, preview)).toBe(true);
  });
  it('treats test keys as not configured everywhere else, including pages.dev', () => {
    expect(razorpayReady(test, live)).toBe(false);
    expect(stripeReady(test, www)).toBe(false);
    expect(stripeReady({ STRIPE_SECRET_KEY: 'rk_test_x' } as unknown as Env, live)).toBe(false);
    expect(razorpayTestKeyBlocked(test, live)).toBe(true);
    expect(razorpayReady(test, preview)).toBe(false);
    expect(razorpayReady(testPreview, preview)).toBe(true);
    expect(stripeReady(test, local)).toBe(true);
    expect(razorpayTestKeyBlocked(test, local)).toBe(false);
    expect(razorpayReady(prod, live)).toBe(true);
    expect(stripeReady(prod, live)).toBe(true);
    expect(razorpayReady({} as Env, local)).toBe(false);
  });
});

describe('text uploads', () => {
  it('accepts a sample cut part way through a multi-byte character', () => {
    const text = new TextEncoder().encode('a'.repeat(4094) + '“quoted”');
    const head = text.slice(0, 4096);
    expect(checkDocument('lab.md', head)?.mime).toContain('text/plain');
    expect(checkDocument('notes.txt', new Uint8Array([0x41, 0xff, 0x42]))).toBeNull();
  });
});

describe('Stream playback and uploads', () => {
  it('binds tokens to the viewer country when it is known', () => {
    expect(streamAccessRules('IN')).toEqual([
      { type: 'ip.geoip.country', action: 'allow', country: ['IN'] },
      { type: 'any', action: 'block' },
    ]);
    expect(streamAccessRules(undefined)).toBeUndefined();
    expect(streamAccessRules('XX')).toBeUndefined();
    expect(streamAccessRules('T1')).toBeUndefined();
  });
  it('signs the access rules into the token', async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const env = { STREAM_SIGNING_KEY_ID: 'kid1', STREAM_SIGNING_JWK: Buffer.from(JSON.stringify(jwk)).toString('base64') } as unknown as Env;
    const claims = (token: string) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    const withCountry = claims(await signStreamToken(env, 'vid1', 'GB'));
    expect(withCountry.sub).toBe('vid1');
    expect(withCountry.accessRules).toEqual(streamAccessRules('GB'));
    expect(withCountry.exp - withCountry.nbf).toBeLessThanOrEqual(4 * 3600 + 60);
    expect(claims(await signStreamToken(env, 'vid1')).accessRules).toBeUndefined();
  });
  it('lets only our own site embed videos, plus the local host in development', () => {
    expect(streamAllowedOrigins(live)).toEqual(['shivshield.com', 'www.shivshield.com']);
    expect(streamAllowedOrigins(preview)).toEqual(['shivshield.com', 'www.shivshield.com']);
    expect(streamAllowedOrigins(local)).toEqual(['shivshield.com', 'www.shivshield.com', '127.0.0.1:8788']);
    expect(streamAllowedOrigins(new URL('http://localhost:4321/'))).toContain('localhost:4321');
  });
});

// A small stand-in for D1 on Node's built-in SQLite, so the payment SQL runs against db/schema.sql.
let sqlite: { DatabaseSync: new (path: string) => any } | null = null;
try {
  sqlite = createRequire(import.meta.url)('node:sqlite');
} catch {
  sqlite = null;
}

function fakeD1(db: any): D1Database {
  const statement = (sql: string, params: unknown[] = []): any => ({
    bind: (...p: unknown[]) => statement(sql, p),
    exec() {
      const results = db.prepare(sql).all(...params);
      const { c } = db.prepare('SELECT changes() AS c').get();
      return { success: true, results, meta: { changes: Number(c) } };
    },
    async first() {
      return this.exec().results[0] ?? null;
    },
    async run() {
      return this.exec();
    },
    async all() {
      return this.exec();
    },
  });
  return {
    prepare: (sql: string) => statement(sql),
    async batch(list: any[]) {
      db.exec('BEGIN');
      try {
        const out = list.map((s) => s.exec());
        db.exec('COMMIT');
        return out;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  } as unknown as D1Database;
}

describe.skipIf(!sqlite)('orders, refunds and chargebacks (SQLite)', () => {
  const product = findProduct('selfpaced-idira')!;
  let raw: any;
  let env: Env;
  let n = 0;
  const amount = product.priceInr * 100;

  async function order(status = 'created', extra: { paymentId?: string; userId?: string } = {}) {
    const id = `SS${String(++n).padStart(14, '0')}`;
    raw.prepare(
      `INSERT INTO orders (id, user_id, product, platform, kind, currency, amount, provider, provider_order_id, provider_payment_id, status, paid_at)
       VALUES (?, ?, ?, ?, ?, 'INR', ?, 'razorpay', ?, ?, ?, ?)`,
    ).run(id, extra.userId ?? 'u1', product.id, product.platform.id, product.kind, amount, `order_${n}`, extra.paymentId ?? null, status, status === 'paid' ? '2026-01-01 00:00:00' : null);
    return { id, rzp: `order_${n}` };
  }
  const pay = (id: string, paymentId: string) => fulfilOrder(env, id, { paymentId, amount, currency: 'INR', provider: 'razorpay' });
  const enrolment = () => raw.prepare("SELECT order_id, revoked_at FROM enrollments WHERE user_id = 'u1'").get();
  const status = (id: string) => raw.prepare('SELECT status FROM orders WHERE id = ?').get(id).status;
  const events = () => raw.prepare('SELECT event FROM audit_log ORDER BY id').all().map((r: any) => r.event);

  beforeAll(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  beforeEach(() => {
    raw = new sqlite!.DatabaseSync(':memory:');
    raw.exec('PRAGMA foreign_keys = ON');
    raw.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
    raw.prepare("INSERT INTO users (id, email, name, password_hash, consent_version) VALUES ('u1', 'a@example.com', 'A', 'x', 'v1')").run();
    env = { DB: fakeD1(raw) } as unknown as Env;
  });

  it('marks the order paid and grants access together, once', async () => {
    const o = await order();
    expect(await pay(o.id, 'pay_1')).toBe('paid');
    expect(status(o.id)).toBe('paid');
    expect(enrolment()).toEqual({ order_id: o.id, revoked_at: null });
    expect(await pay(o.id, 'pay_1')).toBe('already');
  });

  it('leaves the order unpaid when the grant fails, so a retry can finish it', async () => {
    const o = await order();
    raw.exec('ALTER TABLE enrollments RENAME TO enrollments_off');
    await expect(pay(o.id, 'pay_1')).rejects.toThrow();
    expect(status(o.id)).toBe('created');
    raw.exec('ALTER TABLE enrollments_off RENAME TO enrollments');
    expect(await pay(o.id, 'pay_1')).toBe('paid');
    expect(enrolment().revoked_at).toBeNull();
  });

  it('keeps access when another paid order for the course remains', async () => {
    const a = await order();
    const b = await order();
    await pay(a.id, 'pay_a');
    await pay(b.id, 'pay_b');
    expect(enrolment().order_id).toBe(b.id);
    expect(await refundOrder(env, b.id, null)).toBe(true);
    expect(enrolment()).toEqual({ order_id: a.id, revoked_at: null });
    expect(await refundOrder(env, b.id, null)).toBe(false);
    expect(await refundOrder(env, a.id, null)).toBe(true);
    expect(enrolment().order_id).toBe(a.id);
    expect(enrolment().revoked_at).not.toBeNull();
  });

  it('refuses a late confirmation after a refund reported before it', async () => {
    const o = await order();
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_1', providerOrderId: o.rzp, reason: 'refund', refunded: 'full' })).toBe('blocked');
    expect(status(o.id)).toBe('created');
    expect(await pay(o.id, 'pay_1')).toBe('refunded');
    expect(enrolment()).toBeUndefined();
    expect(events()).toContain('payment.confirmed_after_refund');
  });

  it('lets the kept payment complete an order after another payment on it was refunded early', async () => {
    const o = await order();
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_b', providerOrderId: o.rzp, reason: 'refund', refunded: 'full' })).toBe('blocked');
    expect(await pay(o.id, 'pay_a')).toBe('paid');
    expect(status(o.id)).toBe('paid');
    expect(enrolment().revoked_at).toBeNull();
    expect(await pay(o.id, 'pay_b')).toBe('refunded');
  });

  it('records a partial refund without removing access', async () => {
    const o = await order();
    await pay(o.id, 'pay_1');
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_1', reason: 'refund', refunded: 100 })).toBe('partial');
    expect(status(o.id)).toBe('paid');
    expect(enrolment().revoked_at).toBeNull();
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_1', reason: 'refund', refunded: amount })).toBe('refunded');
    expect(enrolment().revoked_at).not.toBeNull();
  });

  it('removes access on a lost chargeback', async () => {
    const o = await order();
    await pay(o.id, 'pay_1');
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_1', reason: 'chargeback' })).toBe('refunded');
    expect(status(o.id)).toBe('refunded');
    expect(enrolment().revoked_at).not.toBeNull();
    expect(events()).toContain('payment.chargeback');
  });

  it('ignores a refund of a different payment on the same order', async () => {
    const o = await order();
    await pay(o.id, 'pay_1');
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_2', providerOrderId: o.rzp, reason: 'refund', refunded: 'full' })).toBe('ignored');
    expect(status(o.id)).toBe('paid');
    expect(enrolment().revoked_at).toBeNull();
  });

  it('reports a payment it cannot match', async () => {
    expect(await reversePayment(env, { provider: 'razorpay', paymentId: 'pay_x', providerOrderId: 'order_x', reason: 'refund', refunded: 'full' })).toBe('not_found');
  });
});

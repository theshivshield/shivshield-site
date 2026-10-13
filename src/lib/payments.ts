// Payments: Razorpay for India (UPI, cards, netbanking, EMI) and Stripe Checkout for other
// countries. Both are hosted by the provider, so card data never touches ShivShield (PCI DSS SAQ A).
// An order is marked paid only after a signature from the provider is verified, and the
// paid amount and currency are checked against the order created on our server.
import { hmacSha256Hex, randomId, timingSafeEqual } from './crypto';
import { audit } from './http';
import { sendEmail, receiptEmail } from './email';
import { findProduct, formatMinor, minorAmount, type Product } from './courses';
import { sqlNow } from './auth';

export interface OrderRow {
  id: string;
  user_id: string;
  product: string;
  platform: string;
  kind: 'selfpaced' | 'live';
  currency: 'INR' | 'USD';
  amount: number;
  provider: 'razorpay' | 'stripe' | 'manual';
  provider_order_id: string | null;
  provider_payment_id: string | null;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  created_at: string;
  paid_at: string | null;
}

export class PaymentNotConfigured extends Error {}

/**
 * Test-mode keys only work on a developer's own machine, or where PAYMENTS_TEST_MODE is "true"
 * (set it only on a Preview environment that has its own D1 database). Everywhere else, including
 * the *.pages.dev address of the live site, which shares its secrets and database, test keys count
 * as not configured, so a test payment can never grant real access.
 */
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

export function testPaymentsAllowed(env: Env, url?: URL): boolean {
  return env.PAYMENTS_TEST_MODE === 'true' || (!!url && LOCAL_HOSTS.includes(url.hostname));
}

/** True when Razorpay test-mode keys are set where test payments are not allowed. */
export function razorpayTestKeyBlocked(env: Env, url?: URL) {
  return !testPaymentsAllowed(env, url) && !!env.RAZORPAY_KEY_ID?.startsWith('rzp_test_');
}

// Pass the request URL wherever there is one.
export function razorpayReady(env: Env, url?: URL) {
  return !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) && !razorpayTestKeyBlocked(env, url);
}
export function stripeReady(env: Env, url?: URL) {
  return !!env.STRIPE_SECRET_KEY && !(!testPaymentsAllowed(env, url) && /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY));
}

async function insertOrder(db: D1Database, userId: string, product: Product, currency: 'INR' | 'USD', provider: 'razorpay' | 'stripe') {
  const id = 'SS' + randomId().replace(/-/g, '').slice(0, 14).toUpperCase();
  const amount = minorAmount(product, currency);
  await db
    .prepare(
      `INSERT INTO orders (id, user_id, product, platform, kind, currency, amount, provider) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
    )
    .bind(id, userId, product.id, product.platform.id, product.kind, currency, amount, provider)
    .run();
  return { id, amount };
}

// Razorpay ------------------------------------------------------------------------------

export async function createRazorpayOrder(env: Env, url: URL, userId: string, product: Product) {
  if (!razorpayReady(env, url)) throw new PaymentNotConfigured('Razorpay keys are not set');
  const order = await insertOrder(env.DB, userId, product, 'INR', 'razorpay');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: order.amount,
      currency: 'INR',
      receipt: order.id,
      notes: { order_id: order.id, product: product.id },
    }),
  });
  if (!res.ok) {
    await env.DB.prepare("UPDATE orders SET status = 'failed' WHERE id = ?1").bind(order.id).run();
    throw new Error(`Razorpay order creation failed (${res.status})`);
  }
  const data = (await res.json()) as { id: string; amount: number; currency: string };
  if (data.amount !== order.amount || data.currency !== 'INR') throw new Error('Razorpay returned an unexpected amount');
  await env.DB.prepare('UPDATE orders SET provider_order_id = ?2 WHERE id = ?1').bind(order.id, data.id).run();
  return { orderId: order.id, razorpayOrderId: data.id, amount: order.amount, keyId: env.RAZORPAY_KEY_ID! };
}

/** Checkout handler signature: HMAC-SHA256(order_id|payment_id, key_secret). */
export async function verifyRazorpayCheckout(env: Env, razorpayOrderId: string, paymentId: string, signature: string) {
  // Callers check razorpayReady(env, url) first.
  if (!env.RAZORPAY_KEY_SECRET) return false;
  const expected = await hmacSha256Hex(env.RAZORPAY_KEY_SECRET!, `${razorpayOrderId}|${paymentId}`);
  return timingSafeEqual(expected, signature);
}

/** Webhook signature: HMAC-SHA256(raw body, webhook secret). */
export async function verifyRazorpayWebhook(env: Env, rawBody: string, signature: string | null) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  return timingSafeEqual(await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);
}

// Stripe --------------------------------------------------------------------------------

export async function createStripeCheckout(env: Env, url: URL, user: { id: string; email: string }, product: Product) {
  if (!stripeReady(env, url)) throw new PaymentNotConfigured('Stripe key is not set');
  const order = await insertOrder(env.DB, user.id, product, 'USD', 'stripe');
  const params = new URLSearchParams({
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(order.amount),
    'line_items[0][price_data][product_data][name]': product.title,
    client_reference_id: order.id,
    customer_email: user.email,
    'metadata[order_id]': order.id,
    'payment_intent_data[metadata][order_id]': order.id,
    success_url: `${url.origin}/account?m=paid&order=${order.id}`,
    cancel_url: `${url.origin}/checkout/${product.id}?e=cancelled`,
  });
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': order.id,
    },
    body: params,
  });
  if (!res.ok) {
    await env.DB.prepare("UPDATE orders SET status = 'failed' WHERE id = ?1").bind(order.id).run();
    throw new Error(`Stripe session creation failed (${res.status})`);
  }
  const data = (await res.json()) as { id: string; url: string };
  if (!data.url?.startsWith('https://checkout.stripe.com/')) throw new Error('Stripe returned an unexpected URL');
  await env.DB.prepare('UPDATE orders SET provider_order_id = ?2 WHERE id = ?1').bind(order.id, data.id).run();
  return data.url;
}

/** Stripe-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">. Rejects events older than 5 minutes. */
export async function verifyStripeWebhook(env: Env, rawBody: string, header: string | null, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!env.STRIPE_WEBHOOK_SECRET || !header) return false;
  let t = '';
  const v1: string[] = [];
  for (const part of header.split(',')) {
    const [k, v] = part.split('=', 2);
    if (k === 't') t = v;
    if (k === 'v1' && v) v1.push(v);
  }
  if (!/^\d+$/.test(t) || Math.abs(nowSeconds - Number(t)) > 300 || !v1.length) return false;
  const expected = await hmacSha256Hex(env.STRIPE_WEBHOOK_SECRET, `${t}.${rawBody}`);
  return v1.some((sig) => timingSafeEqual(expected, sig));
}

/**
 * Reads our order id from a PaymentIntent's metadata (set when the Checkout session is created).
 * Returns null when the payment did not come from this site's checkout; throws if Stripe cannot say.
 */
export async function stripePaymentOrderId(env: Env, paymentIntentId: string): Promise<string | null> {
  if (!env.STRIPE_SECRET_KEY) throw new PaymentNotConfigured('Stripe key is not set');
  const res = await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`, {
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` },
  });
  if (!res.ok) throw new Error(`Stripe payment lookup failed (${res.status})`);
  const data = (await res.json()) as { metadata?: Record<string, string> };
  return data.metadata?.order_id || null;
}

// Fulfilment ----------------------------------------------------------------------------

/**
 * Marks an order paid and grants access. Safe to call more than once for the same order
 * (checkout callback and webhook both call it): only the first call changes anything.
 */
export async function fulfilOrder(
  env: Env,
  orderId: string,
  paid: { paymentId: string; amount: number; currency: string; provider: 'razorpay' | 'stripe' },
  ipHash = '',
  hostname = '',
): Promise<'paid' | 'already' | 'refunded' | 'mismatch' | 'missing'> {
  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?1').bind(orderId).first<OrderRow>();
  if (!order) return 'missing';
  if (order.provider !== paid.provider || order.amount !== paid.amount || order.currency !== paid.currency.toUpperCase()) {
    await audit(env.DB, 'payment.mismatch', { userId: order.user_id, ipHash, detail: { orderId, expected: order.amount, got: paid.amount, currency: paid.currency } });
    return 'mismatch';
  }
  if (order.status === 'refunded') return 'refunded';
  const reversed = await env.DB.prepare('SELECT 1 FROM reversed_payments WHERE provider = ?1 AND payment_id = ?2')
    .bind(paid.provider, paid.paymentId)
    .first();
  if (reversed) {
    // The provider reported this payment refunded before its confirmation arrived (see reversePayment).
    await audit(env.DB, 'payment.confirmed_after_refund', { userId: order.user_id, ipHash, detail: { orderId, paymentId: paid.paymentId } });
    return 'refunded';
  }
  // Marking the order paid and granting access happen in one transaction, so a failed or
  // cancelled request can never leave a paid order without access. The grant only applies
  // if the first statement is the one that marked this order paid.
  const paidAt = sqlNow();
  const [updated] = await env.DB.batch([
    env.DB.prepare(
      `UPDATE orders SET status = 'paid', paid_at = ?2, provider_payment_id = ?3
       WHERE id = ?1 AND status IN ('created', 'failed')
         AND NOT EXISTS (SELECT 1 FROM reversed_payments WHERE provider = ?4 AND payment_id = ?3)
       RETURNING id`,
    ).bind(orderId, paidAt, paid.paymentId, paid.provider),
    env.DB.prepare(
      `INSERT INTO enrollments (user_id, platform, kind, order_id)
       SELECT user_id, platform, kind, id FROM orders WHERE id = ?1 AND status = 'paid' AND paid_at = ?2 AND provider_payment_id = ?3
       ON CONFLICT (user_id, platform, kind) DO UPDATE SET revoked_at = NULL, order_id = excluded.order_id, granted_at = datetime('now')`,
    ).bind(orderId, paidAt, paid.paymentId),
  ]);
  if (!updated.results.length) return 'already';
  await audit(env.DB, 'payment.paid', { userId: order.user_id, ipHash, detail: { orderId, product: order.product, amount: order.amount, currency: order.currency } });

  const user = await env.DB.prepare('SELECT email FROM users WHERE id = ?1').bind(order.user_id).first<{ email: string }>();
  const product = findProduct(order.product);
  if (user && product) {
    try {
      await sendEmail(env, receiptEmail(user.email, {
        orderId,
        item: product.title,
        amount: formatMinor(order.amount, order.currency),
        date: new Date().toISOString().slice(0, 10),
      }), hostname);
    } catch (err) {
      console.error(JSON.stringify({ event: 'receipt.email_failed', orderId, error: String(err) }));
    }
  }
  return 'paid';
}

/**
 * Marks a paid order refunded and ends the access it paid for. If the student has another paid
 * order for the same course (they paid twice), access stays and moves to that order instead.
 * A lost chargeback is handled the same way under its own audit event.
 */
export async function refundOrder(env: Env, orderId: string, by: string | null, ipHash = '', reason: 'refund' | 'chargeback' = 'refund'): Promise<boolean> {
  const order = await env.DB.prepare('SELECT user_id, platform, kind FROM orders WHERE id = ?1')
    .bind(orderId)
    .first<{ user_id: string; platform: string; kind: string }>();
  if (!order) return false;
  const now = sqlNow();
  // One transaction. The enrolment steps only act if this call is the one that refunded the order.
  const refundedNow = "EXISTS (SELECT 1 FROM orders WHERE id = ?4 AND status = 'refunded' AND refunded_at = ?5)";
  const otherPaid = "SELECT id FROM orders WHERE user_id = ?1 AND platform = ?2 AND kind = ?3 AND status = 'paid' AND id <> ?4";
  const [updated, , revoked] = await env.DB.batch([
    env.DB.prepare("UPDATE orders SET status = 'refunded', refunded_at = ?2 WHERE id = ?1 AND status = 'paid' RETURNING id").bind(orderId, now),
    env.DB.prepare(
      `UPDATE enrollments SET order_id = (${otherPaid} ORDER BY paid_at DESC LIMIT 1)
       WHERE user_id = ?1 AND platform = ?2 AND kind = ?3 AND order_id = ?4 AND EXISTS (${otherPaid}) AND ${refundedNow}`,
    ).bind(order.user_id, order.platform, order.kind, orderId, now),
    env.DB.prepare(
      `UPDATE enrollments SET revoked_at = ?5
       WHERE user_id = ?1 AND platform = ?2 AND kind = ?3 AND order_id = ?4 AND revoked_at IS NULL AND ${refundedNow}`,
    ).bind(order.user_id, order.platform, order.kind, orderId, now),
  ]);
  if (!updated.results.length) return false;
  await audit(env.DB, reason === 'chargeback' ? 'payment.chargeback' : 'payment.refunded', {
    userId: by,
    ipHash,
    detail: { orderId, accessRemoved: (revoked.meta?.changes ?? 0) > 0 },
  });
  return true;
}

export interface PaymentReversal {
  provider: 'razorpay' | 'stripe';
  paymentId: string; // Razorpay pay_..., Stripe PaymentIntent pi_...
  orderId?: string | null; // our order id, from the provider's notes or metadata
  providerOrderId?: string | null; // Razorpay order_...
  reason: 'refund' | 'chargeback';
  refunded?: number | 'full'; // refunds: total refunded so far in minor units, or 'full'
}

/**
 * Applies a refund or a lost chargeback reported by a provider webhook.
 * - refunded: the order was paid and is now refunded (see refundOrder).
 * - blocked: the payment had not been confirmed here yet. It is remembered so a late confirmation
 *   of it cannot grant access for money that has gone back. Another payment on the same order
 *   (for example a second UPI attempt that was kept) can still complete the order.
 * - partial: part of the money went back. Recorded in the audit log only; access stays.
 * - ignored: already handled, or the money was for a different payment on the same order.
 * - not_found: no order here matches the payment, our order id or the provider's order id.
 * - retry: the order changed while we looked. Answer with an error so the provider sends it again.
 */
export async function reversePayment(env: Env, r: PaymentReversal): Promise<'refunded' | 'blocked' | 'partial' | 'ignored' | 'not_found' | 'retry'> {
  const cols = 'SELECT id, user_id, amount, status, provider_payment_id FROM orders WHERE provider = ?1';
  type Row = { id: string; user_id: string; amount: number; status: OrderRow['status']; provider_payment_id: string | null };
  let order = await env.DB.prepare(`${cols} AND provider_payment_id = ?2`).bind(r.provider, r.paymentId).first<Row>();
  if (!order && (r.orderId || r.providerOrderId)) {
    order = await env.DB.prepare(`${cols} AND (id = ?2 OR provider_order_id = ?3)`).bind(r.provider, r.orderId || null, r.providerOrderId || null).first<Row>();
  }
  if (!order) return 'not_found';
  const detail = { orderId: order.id, provider: r.provider, paymentId: r.paymentId };
  if (r.reason === 'refund' && r.refunded !== 'full' && (r.refunded ?? 0) < order.amount) {
    await audit(env.DB, 'payment.partial_refund', { userId: order.user_id, detail: { ...detail, refunded: r.refunded ?? 0, amount: order.amount } });
    return 'partial';
  }
  if (order.provider_payment_id && order.provider_payment_id !== r.paymentId) {
    // For example a second UPI attempt on the same Razorpay order. Access stays with the payment that was kept.
    await audit(env.DB, `payment.${r.reason}_other_payment`, { userId: order.user_id, detail });
    return 'ignored';
  }
  if (order.status === 'paid') return (await refundOrder(env, order.id, null, '', r.reason)) ? 'refunded' : 'retry';
  if (order.status === 'refunded') return 'ignored';
  await env.DB.prepare('INSERT INTO reversed_payments (provider, payment_id, order_id, reason) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING')
    .bind(r.provider, r.paymentId, order.id, r.reason)
    .run();
  // If this payment was confirmed in the meantime, refund it now.
  const confirmed = await env.DB.prepare("SELECT 1 FROM orders WHERE id = ?1 AND status = 'paid' AND provider_payment_id = ?2")
    .bind(order.id, r.paymentId)
    .first();
  if (confirmed) return (await refundOrder(env, order.id, null, '', r.reason)) ? 'refunded' : 'retry';
  await audit(env.DB, r.reason === 'chargeback' ? 'payment.chargeback' : 'payment.refunded', { userId: order.user_id, detail: { ...detail, beforeConfirmation: true } });
  return 'blocked';
}

/** Records a webhook event id; returns false if it was already processed. */
export async function firstTimeEvent(db: D1Database, provider: string, id: string, type: string): Promise<boolean> {
  const row = await db
    .prepare('INSERT INTO payment_events (id, provider, type) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO NOTHING RETURNING id')
    .bind(`${provider}:${id}`, provider, type)
    .first();
  return !!row;
}

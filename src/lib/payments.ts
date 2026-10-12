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

export function razorpayReady(env: Env) {
  return !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}
export function stripeReady(env: Env) {
  return !!env.STRIPE_SECRET_KEY;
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

export async function createRazorpayOrder(env: Env, userId: string, product: Product) {
  if (!razorpayReady(env)) throw new PaymentNotConfigured('Razorpay keys are not set');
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
  if (!razorpayReady(env)) return false;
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
  if (!stripeReady(env)) throw new PaymentNotConfigured('Stripe key is not set');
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
): Promise<'paid' | 'already' | 'mismatch' | 'missing'> {
  const order = await env.DB.prepare('SELECT * FROM orders WHERE id = ?1').bind(orderId).first<OrderRow>();
  if (!order) return 'missing';
  if (order.provider !== paid.provider || order.amount !== paid.amount || order.currency !== paid.currency.toUpperCase()) {
    await audit(env.DB, 'payment.mismatch', { userId: order.user_id, ipHash, detail: { orderId, expected: order.amount, got: paid.amount, currency: paid.currency } });
    return 'mismatch';
  }
  const updated = await env.DB.prepare(
    "UPDATE orders SET status = 'paid', paid_at = ?2, provider_payment_id = ?3 WHERE id = ?1 AND status IN ('created', 'failed') RETURNING id",
  )
    .bind(orderId, sqlNow(), paid.paymentId)
    .first();
  if (!updated) return 'already';

  const grants = [env.DB.prepare(
    `INSERT INTO enrollments (user_id, platform, kind, order_id) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (user_id, platform, kind) DO UPDATE SET revoked_at = NULL, order_id = excluded.order_id, granted_at = datetime('now')`,
  ).bind(order.user_id, order.platform, order.kind, order.id)];
  await env.DB.batch(grants);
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
      }));
    } catch (err) {
      console.error(JSON.stringify({ event: 'receipt.email_failed', orderId, error: String(err) }));
    }
  }
  return 'paid';
}

export async function refundOrder(env: Env, orderId: string, by: string | null, ipHash = ''): Promise<boolean> {
  const order = await env.DB.prepare("UPDATE orders SET status = 'refunded', refunded_at = ?2 WHERE id = ?1 AND status = 'paid' RETURNING user_id, platform, kind")
    .bind(orderId, sqlNow())
    .first<{ user_id: string; platform: string; kind: string }>();
  if (!order) return false;
  await env.DB.prepare('UPDATE enrollments SET revoked_at = ?4 WHERE user_id = ?1 AND platform = ?2 AND kind = ?3 AND order_id = ?5')
    .bind(order.user_id, order.platform, order.kind, sqlNow(), orderId)
    .run();
  await audit(env.DB, 'payment.refunded', { userId: by, ipHash, detail: { orderId } });
  return true;
}

/** Records a webhook event id; returns false if it was already processed. */
export async function firstTimeEvent(db: D1Database, provider: string, id: string, type: string): Promise<boolean> {
  const row = await db
    .prepare('INSERT INTO payment_events (id, provider, type) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO NOTHING RETURNING id')
    .bind(`${provider}:${id}`, provider, type)
    .first();
  return !!row;
}

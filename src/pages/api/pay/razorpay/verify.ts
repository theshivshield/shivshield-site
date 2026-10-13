import type { APIRoute } from 'astro';
import { audit, field, json } from '../../../../lib/http';
import { fulfilOrder, razorpayReady, verifyRazorpayCheckout, type OrderRow } from '../../../../lib/payments';
import { ERRORS } from '../../../../lib/messages';

export const prerender = false;

/** Called by the Razorpay checkout success handler with the signed payment details. */
export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime.env;
  const user = locals.user;
  if (!user) return json({ ok: false }, 401);
  if (!razorpayReady(env, url)) return json({ ok: false, error: ERRORS.payment_unavailable }, 503);
  const form = await request.formData();
  const rzpOrderId = field(form, 'razorpay_order_id', 64);
  const paymentId = field(form, 'razorpay_payment_id', 64);
  const signature = field(form, 'razorpay_signature', 128);
  if (!/^order_[A-Za-z0-9]+$/.test(rzpOrderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^[a-f0-9]{64}$/.test(signature)) {
    return json({ ok: false, error: 'Invalid payment details.' }, 400);
  }
  if (!(await verifyRazorpayCheckout(env, rzpOrderId, paymentId, signature))) {
    await audit(env.DB, 'payment.bad_signature', { userId: user.id, ipHash: locals.ipHash, detail: { provider: 'razorpay', rzpOrderId } });
    return json({ ok: false, error: 'We could not verify this payment. If money left your account, contact info@shivshield.com.' }, 400);
  }
  const order = await env.DB.prepare("SELECT * FROM orders WHERE provider = 'razorpay' AND provider_order_id = ?1 AND user_id = ?2")
    .bind(rzpOrderId, user.id)
    .first<OrderRow>();
  if (!order) return json({ ok: false, error: 'Order not found.' }, 404);
  // The signature proves Razorpay issued this payment for this order, whose amount we set.
  const result = await fulfilOrder(env, order.id, { paymentId, amount: order.amount, currency: order.currency, provider: 'razorpay' }, locals.ipHash, url.hostname);
  if (result === 'paid' || result === 'already') return json({ ok: true, redirect: `/account?m=paid&order=${order.id}` });
  return json({ ok: false, error: 'Payment could not be matched to your order. Contact info@shivshield.com.' }, 409);
};

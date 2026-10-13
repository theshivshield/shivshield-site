import type { APIRoute } from 'astro';
import { findProduct, hasAccess } from '../../../../lib/courses';
import { audit, field, json, rateLimit } from '../../../../lib/http';
import { createRazorpayOrder, PaymentNotConfigured } from '../../../../lib/payments';
import { ERRORS } from '../../../../lib/messages';

export const prerender = false;

/** Creates a Razorpay order for the signed-in student. Called by the checkout page script. */
export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime.env;
  const user = locals.user;
  if (!user) return json({ ok: false, error: ERRORS.signin }, 401);
  const form = await request.formData();
  const product = findProduct(field(form, 'product', 40));
  if (!product || !product.available) return json({ ok: false, error: ERRORS.unavailable }, 400);
  if (field(form, 'terms', 5) !== 'yes') return json({ ok: false, error: ERRORS.consent }, 400);
  if (!(await rateLimit(env.DB, `order:user:${user.id}`, 10, 3600))) return json({ ok: false, error: ERRORS.rate }, 429);
  if (product.kind === 'selfpaced' && (await hasAccess(env.DB, user.id, product.platform.id))) {
    return json({ ok: false, error: 'You already have access to this course.' }, 409);
  }
  try {
    const order = await createRazorpayOrder(env, url, user.id, product);
    await audit(env.DB, 'payment.order_created', { userId: user.id, ipHash: locals.ipHash, detail: { orderId: order.orderId, product: product.id, provider: 'razorpay' } });
    return json({
      ok: true,
      key: order.keyId,
      orderId: order.orderId,
      razorpayOrderId: order.razorpayOrderId,
      amount: order.amount,
      currency: 'INR',
      name: 'ShivShield',
      description: product.title,
      prefill: { name: user.name, email: user.email },
    });
  } catch (err) {
    if (err instanceof PaymentNotConfigured) return json({ ok: false, error: ERRORS.payment_unavailable }, 503);
    console.error(JSON.stringify({ event: 'payment.order_failed', error: String(err) }));
    return json({ ok: false, error: ERRORS.server }, 502);
  }
};

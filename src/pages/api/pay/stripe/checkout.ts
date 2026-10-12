import type { APIRoute } from 'astro';
import { findProduct, hasAccess } from '../../../../lib/courses';
import { audit, field, rateLimit, redirect } from '../../../../lib/http';
import { createStripeCheckout, PaymentNotConfigured } from '../../../../lib/payments';
import { fail, handler, withQuery } from '../../../../lib/route';

export const prerender = false;

/** Sends the student to Stripe's hosted checkout page (US dollars). */
export const POST: APIRoute = handler((c) => '/courses', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const product = findProduct(field(form, 'product', 40));
  if (!product) return fail(context, '/courses', 'unavailable');
  const back = `/checkout/${product.id}`;
  const user = locals.user;
  if (!user) return redirect(withQuery('/login', { e: 'signin', next: back }));
  if (!product.available) return fail(context, back, 'unavailable');
  if (field(form, 'terms', 5) !== 'yes') return fail(context, back, 'consent');
  if (!(await rateLimit(env.DB, `order:user:${user.id}`, 10, 3600))) return fail(context, back, 'rate', 429);
  if (product.kind === 'selfpaced' && (await hasAccess(env.DB, user.id, product.platform.id))) return redirect(`/learn/${product.platform.id}`);
  try {
    const checkoutUrl = await createStripeCheckout(env, url, user, product);
    await audit(env.DB, 'payment.order_created', { userId: user.id, ipHash: locals.ipHash, detail: { product: product.id, provider: 'stripe' } });
    return redirect(checkoutUrl);
  } catch (err) {
    if (err instanceof PaymentNotConfigured) return fail(context, back, 'payment_unavailable', 503);
    throw err;
  }
});

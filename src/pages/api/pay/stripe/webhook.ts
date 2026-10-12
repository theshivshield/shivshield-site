import type { APIRoute } from 'astro';
import { audit } from '../../../../lib/http';
import { firstTimeEvent, fulfilOrder, refundOrder, verifyStripeWebhook } from '../../../../lib/payments';

export const prerender = false;

interface StripeEvent {
  id: string;
  type: string;
  data: {
    object: {
      id?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      payment_intent?: string;
      metadata?: Record<string, string>;
      client_reference_id?: string;
    };
  };
}

export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime.env;
  const raw = await request.text();
  if (raw.length > 200_000) return new Response('Too large', { status: 413 });
  if (!(await verifyStripeWebhook(env, raw, request.headers.get('Stripe-Signature')))) {
    await audit(env.DB, 'payment.webhook_bad_signature', { ipHash: locals.ipHash, detail: { provider: 'stripe' } });
    return new Response('Invalid signature', { status: 400 });
  }
  const evt = JSON.parse(raw) as StripeEvent;
  const obj = evt.data?.object ?? {};

  if ((evt.type === 'checkout.session.completed' || evt.type === 'checkout.session.async_payment_succeeded') && obj.payment_status === 'paid') {
    const orderId = obj.metadata?.order_id || obj.client_reference_id;
    if (orderId && typeof obj.amount_total === 'number' && obj.currency) {
      // Match on our order id and on the Stripe session id we stored when creating it.
      const order = await env.DB.prepare("SELECT id FROM orders WHERE id = ?1 AND provider = 'stripe' AND provider_order_id = ?2").bind(orderId, obj.id ?? '').first<{ id: string }>();
      if (order) {
        await fulfilOrder(env, order.id, { paymentId: obj.payment_intent || obj.id || '', amount: obj.amount_total, currency: obj.currency, provider: 'stripe' });
      }
    }
  } else if (evt.type === 'charge.refunded' && obj.payment_intent) {
    const order = await env.DB.prepare("SELECT id FROM orders WHERE provider = 'stripe' AND provider_payment_id = ?1").bind(obj.payment_intent).first<{ id: string }>();
    if (order) await refundOrder(env, order.id, null);
  }
  await firstTimeEvent(env.DB, 'stripe', evt.id, evt.type);
  return new Response('ok');
};

import type { APIRoute } from 'astro';
import { audit } from '../../../../lib/http';
import { firstTimeEvent, fulfilOrder, testPaymentsAllowed, reversePayment, stripePaymentOrderId, verifyStripeWebhook, type PaymentReversal } from '../../../../lib/payments';

export const prerender = false;

interface StripeEvent {
  id: string;
  type: string;
  livemode?: boolean;
  data: {
    object: {
      id?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      payment_intent?: string | null;
      metadata?: Record<string, string>;
      client_reference_id?: string;
      refunded?: boolean; // charge
      amount_refunded?: number; // charge
      status?: string; // dispute
    };
  };
}

export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime.env;
  const raw = await request.text();
  if (raw.length > 200_000) return new Response('Too large', { status: 413 });
  if (!(await verifyStripeWebhook(env, raw, request.headers.get('Stripe-Signature')))) {
    await audit(env.DB, 'payment.webhook_bad_signature', { ipHash: locals.ipHash, detail: { provider: 'stripe' } });
    return new Response('Invalid signature', { status: 400 });
  }
  const evt = JSON.parse(raw) as StripeEvent;
  // On the live site only live-mode events count, so a test payment can never grant real access.
  if (!testPaymentsAllowed(env, url) && evt.livemode !== true) return new Response('ignored');
  const obj = evt.data?.object ?? {};

  if ((evt.type === 'checkout.session.completed' || evt.type === 'checkout.session.async_payment_succeeded') && obj.payment_status === 'paid') {
    const orderId = obj.metadata?.order_id || obj.client_reference_id;
    if (orderId && typeof obj.amount_total === 'number' && obj.currency) {
      // Match on our order id and on the Stripe session id we stored when creating it.
      const order = await env.DB.prepare("SELECT id FROM orders WHERE id = ?1 AND provider = 'stripe' AND provider_order_id = ?2").bind(orderId, obj.id ?? '').first<{ id: string }>();
      if (order) {
        await fulfilOrder(env, order.id, { paymentId: obj.payment_intent || obj.id || '', amount: obj.amount_total, currency: obj.currency, provider: 'stripe' }, '', url.hostname);
      }
    }
  } else if ((evt.type === 'charge.refunded' || (evt.type === 'charge.dispute.closed' && obj.status === 'lost')) && obj.payment_intent) {
    const chargeback = evt.type === 'charge.dispute.closed';
    const reversal: PaymentReversal = {
      provider: 'stripe',
      paymentId: obj.payment_intent,
      // A charge carries the order id from its PaymentIntent; a dispute's metadata is its own.
      orderId: chargeback ? null : obj.metadata?.order_id,
      reason: chargeback ? 'chargeback' : 'refund',
      // charge.refunded is also sent for partial refunds; only a full refund ends access.
      refunded: obj.refunded === true ? 'full' : obj.amount_refunded ?? 0,
    };
    let result = await reversePayment(env, reversal);
    if (result === 'not_found' && !reversal.orderId) {
      try {
        reversal.orderId = await stripePaymentOrderId(env, obj.payment_intent);
      } catch (err) {
        console.error(JSON.stringify({ event: 'payment.webhook_lookup_failed', provider: 'stripe', error: String(err) }));
        return new Response('Lookup failed', { status: 503 });
      }
      if (reversal.orderId) result = await reversePayment(env, reversal);
      else await audit(env.DB, 'payment.reversal_unmatched', { detail: { provider: 'stripe', type: evt.type, paymentId: obj.payment_intent } });
    }
    // An order id that is ours but not found yet, or a change while we looked: Stripe retries.
    if (result === 'retry' || (result === 'not_found' && reversal.orderId)) return new Response('Order not found', { status: 503 });
  }
  await firstTimeEvent(env.DB, 'stripe', evt.id, evt.type);
  return new Response('ok');
};

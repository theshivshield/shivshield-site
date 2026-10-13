import type { APIRoute } from 'astro';
import { audit } from '../../../../lib/http';
import { firstTimeEvent, fulfilOrder, razorpayTestKeyBlocked, reversePayment, verifyRazorpayWebhook } from '../../../../lib/payments';

export const prerender = false;

interface RazorpayEvent {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        amount_refunded?: number;
        refund_status?: string | null;
        notes?: Record<string, string>;
      };
    };
    order?: { entity?: { id?: string; amount_paid?: number; currency?: string; receipt?: string } };
    refund?: { entity?: { id?: string; payment_id?: string; amount?: number } };
    dispute?: { entity?: { id?: string; payment_id?: string } };
  };
}

/** Backup path for payments: Razorpay calls this even if the student closes the browser. */
export const POST: APIRoute = async ({ request, locals, url }) => {
  const env = locals.runtime.env;
  const raw = await request.text();
  if (raw.length > 100_000) return new Response('Too large', { status: 413 });
  if (!(await verifyRazorpayWebhook(env, raw, request.headers.get('X-Razorpay-Signature')))) {
    await audit(env.DB, 'payment.webhook_bad_signature', { ipHash: locals.ipHash, detail: { provider: 'razorpay' } });
    return new Response('Invalid signature', { status: 401 });
  }
  // Test-mode keys on the live site count as not configured, so their events are not acted on.
  if (razorpayTestKeyBlocked(env, url)) return new Response('ignored');
  const evt = JSON.parse(raw) as RazorpayEvent;
  const eventId = request.headers.get('X-Razorpay-Event-Id') || '';
  const p = evt.payload?.payment?.entity;

  if (evt.event === 'order.paid' || evt.event === 'payment.captured') {
    if (p?.id && p.order_id && typeof p.amount === 'number' && p.currency && (p.status === 'captured' || evt.event === 'order.paid')) {
      const order = await env.DB.prepare("SELECT id FROM orders WHERE provider = 'razorpay' AND provider_order_id = ?1").bind(p.order_id).first<{ id: string }>();
      if (order) await fulfilOrder(env, order.id, { paymentId: p.id, amount: p.amount, currency: p.currency, provider: 'razorpay' }, '', url.hostname);
    }
  } else if (evt.event === 'refund.processed' || evt.event === 'payment.refunded' || evt.event === 'payment.dispute.lost') {
    const chargeback = evt.event === 'payment.dispute.lost';
    const refund = evt.payload?.refund?.entity;
    const paymentId = (chargeback ? evt.payload?.dispute?.entity?.payment_id : refund?.payment_id) || p?.id;
    if (paymentId) {
      const result = await reversePayment(env, {
        provider: 'razorpay',
        paymentId,
        orderId: p?.notes?.order_id,
        providerOrderId: p?.order_id,
        reason: chargeback ? 'chargeback' : 'refund',
        // Refund events also come for partial refunds; only a full refund ends access.
        refunded: p?.refund_status === 'full' || p?.status === 'refunded' ? 'full' : Math.max(p?.amount_refunded ?? 0, refund?.amount ?? 0),
      });
      // Every order made on this site stores its Razorpay order id before checkout opens, so a
      // Razorpay order id we do not have is a payment from somewhere else. Without one, ask
      // Razorpay to send the event again.
      if (result === 'retry' || (result === 'not_found' && !p?.order_id)) return new Response('Order not found', { status: 503 });
      if (result === 'not_found') await audit(env.DB, 'payment.reversal_unmatched', { detail: { provider: 'razorpay', event: evt.event, paymentId } });
    }
  }
  if (eventId) await firstTimeEvent(env.DB, 'razorpay', eventId, evt.event);
  return new Response('ok');
};

import type { APIRoute } from 'astro';
import { audit } from '../../../../lib/http';
import { firstTimeEvent, fulfilOrder, refundOrder, verifyRazorpayWebhook } from '../../../../lib/payments';

export const prerender = false;

interface RazorpayEvent {
  event: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string; notes?: Record<string, string> } };
    order?: { entity?: { id?: string; amount_paid?: number; currency?: string; receipt?: string } };
    refund?: { entity?: { id?: string; payment_id?: string } };
  };
}

/** Backup path for payments: Razorpay calls this even if the student closes the browser. */
export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime.env;
  const raw = await request.text();
  if (raw.length > 100_000) return new Response('Too large', { status: 413 });
  if (!(await verifyRazorpayWebhook(env, raw, request.headers.get('X-Razorpay-Signature')))) {
    await audit(env.DB, 'payment.webhook_bad_signature', { ipHash: locals.ipHash, detail: { provider: 'razorpay' } });
    return new Response('Invalid signature', { status: 401 });
  }
  const evt = JSON.parse(raw) as RazorpayEvent;
  const eventId = request.headers.get('X-Razorpay-Event-Id') || '';

  if (evt.event === 'order.paid' || evt.event === 'payment.captured') {
    const p = evt.payload?.payment?.entity;
    if (p?.id && p.order_id && typeof p.amount === 'number' && p.currency && (p.status === 'captured' || evt.event === 'order.paid')) {
      const order = await env.DB.prepare("SELECT id FROM orders WHERE provider = 'razorpay' AND provider_order_id = ?1").bind(p.order_id).first<{ id: string }>();
      if (order) await fulfilOrder(env, order.id, { paymentId: p.id, amount: p.amount, currency: p.currency, provider: 'razorpay' });
    }
  } else if (evt.event === 'refund.processed' || evt.event === 'payment.refunded') {
    const paymentId = evt.payload?.refund?.entity?.payment_id || evt.payload?.payment?.entity?.id;
    if (paymentId) {
      const order = await env.DB.prepare("SELECT id FROM orders WHERE provider = 'razorpay' AND provider_payment_id = ?1").bind(paymentId).first<{ id: string }>();
      if (order) await refundOrder(env, order.id, null);
    }
  }
  if (eventId) await firstTimeEvent(env.DB, 'razorpay', eventId, evt.event);
  return new Response('ok');
};

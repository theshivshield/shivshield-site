import type { APIRoute } from 'astro';
import { platforms } from '../../../data/content';
import { audit, emailField, field, oneOf, redirect } from '../../../lib/http';
import { refundOrder } from '../../../lib/payments';
import { handler } from '../../../lib/route';
import { requireAdmin } from '../../../lib/studio';

export const prerender = false;

/** Manual access for bank transfers, corporate batches or scholarships, and removal of access. */
export const POST: APIRoute = handler('/studio/students', async (context) => {
  const { request, locals } = context;
  const env = locals.runtime.env;
  const admin = requireAdmin(context);
  const form = await request.formData();
  const action = oneOf(field(form, 'action', 10, true), ['grant', 'revoke', 'refund'] as const);

  if (action === 'refund') {
    const orderId = field(form, 'order', 40, true);
    await refundOrder(env, orderId, admin.id, locals.ipHash);
    return redirect('/studio/students?m=refunded');
  }

  const email = emailField(form);
  const platform = oneOf(field(form, 'platform', 30, true), platforms.map((p) => p.id));
  const kind = oneOf(field(form, 'kind', 10, true), ['selfpaced', 'live'] as const);
  const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 AND deleted_at IS NULL').bind(email).first<{ id: string }>();
  if (!user) return redirect('/studio/students?e=not_found');
  if (action === 'grant') {
    await env.DB.prepare(
      `INSERT INTO enrollments (user_id, platform, kind, granted_by) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (user_id, platform, kind) DO UPDATE SET revoked_at = NULL, granted_by = excluded.granted_by, granted_at = datetime('now')`,
    ).bind(user.id, platform, kind, admin.id).run();
  } else {
    await env.DB.prepare("UPDATE enrollments SET revoked_at = datetime('now') WHERE user_id = ?1 AND platform = ?2 AND kind = ?3").bind(user.id, platform, kind).run();
  }
  await audit(env.DB, `studio.access_${action}`, { userId: admin.id, ipHash: locals.ipHash, detail: { student: user.id, platform, kind } });
  return redirect('/studio/students?m=enrolled');
});

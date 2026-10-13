import type { APIRoute } from 'astro';
import { audit, redirect } from '../../../lib/http';

export const prerender = false;

/** Right of access (DPDP Act s.11, GDPR art.15/20): everything we hold about you, as JSON. */
export const GET: APIRoute = async ({ locals }) => {
  const env = locals.runtime.env;
  const user = locals.user;
  if (!user) return redirect('/login?e=signin&next=/account/security');
  const [profile, orders, enrollments, progress, sessions, leads, activity] = await Promise.all([
    env.DB.prepare('SELECT email, name, role, email_verified_at, consent_version, created_at, password_changed_at FROM users WHERE id = ?1').bind(user.id).first(),
    env.DB.prepare('SELECT id, product, currency, amount, provider, status, created_at, paid_at, refunded_at FROM orders WHERE user_id = ?1').bind(user.id).all(),
    env.DB.prepare('SELECT platform, kind, granted_at, revoked_at FROM enrollments WHERE user_id = ?1').bind(user.id).all(),
    env.DB.prepare('SELECT platform, module, lesson_done_at, lab_done_at FROM progress WHERE user_id = ?1').bind(user.id).all(),
    env.DB.prepare('SELECT created_at, last_seen_at, expires_at, user_agent FROM sessions WHERE user_id = ?1').bind(user.id).all(),
    // Every enquiry column except ip_hash, which is a one-way hash (see the note below).
    env.DB.prepare(
      'SELECT id, created_at, kind, name, email, phone, course, company, service, team_size, slot, message, consent_text, user_agent, status FROM leads WHERE email = ?1 ORDER BY id',
    ).bind(user.email).all(),
    env.DB.prepare('SELECT at, event, detail FROM audit_log WHERE user_id = ?1 ORDER BY id').bind(user.id).all(),
  ]);
  await audit(env.DB, 'account.exported', { userId: user.id, ipHash: locals.ipHash });
  const body = JSON.stringify({
    exported_at: new Date().toISOString(),
    profile,
    orders: orders.results,
    enrollments: enrollments.results,
    progress: progress.results,
    sessions: sessions.results,
    enquiries: leads.results,
    account_activity: activity.results,
    note: 'Network addresses are stored only as one-way hashes and cannot be shown. Contact info@shivshield.com with questions.',
  }, null, 2);
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="shivshield-my-data.json"',
      'Cache-Control': 'no-store',
    },
  });
};

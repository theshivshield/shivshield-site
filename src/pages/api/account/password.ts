import type { APIRoute } from 'astro';
import { checkPassword, destroyOtherSessions, sqlNow } from '../../../lib/auth';
import { hashPassword, verifyPassword } from '../../../lib/crypto';
import { passwordChangedEmail, sendEmail } from '../../../lib/email';
import { audit, InputError, passwordField, rateLimit, redirect } from '../../../lib/http';
import { fail, handler, requireUser } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/account/security', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const user = requireUser(context);
  const form = await request.formData();
  if (!(await rateLimit(env.DB, `pwchange:user:${user.id}`, 5, 900))) return fail(context, '/account/security', 'rate', 429);

  const current = passwordField(form, 'current');
  const password = passwordField(form, 'password');
  if (password !== passwordField(form, 'confirm')) throw new InputError('mismatch');
  const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?1').bind(user.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(current, row.password_hash, env.PASSWORD_PEPPER))) {
    await audit(env.DB, 'account.password_change_failed', { userId: user.id, ipHash: locals.ipHash });
    throw new InputError('current_password');
  }
  const problem = await checkPassword(password, user.email);
  if (problem) throw new InputError(problem);

  const now = sqlNow();
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET password_hash = ?2, password_changed_at = ?3, updated_at = ?3 WHERE id = ?1')
      .bind(user.id, await hashPassword(password, env.PASSWORD_PEPPER), now),
    // Cancels any code already sent, such as a sign-in started elsewhere with the old password.
    env.DB.prepare('DELETE FROM challenges WHERE user_id = ?1').bind(user.id),
  ]);
  await destroyOtherSessions(env, user.id, locals.sessionId);
  await audit(env.DB, 'account.password_changed', { userId: user.id, ipHash: locals.ipHash });
  try { await sendEmail(env, passwordChangedEmail(user.email), url.hostname); } catch { /* best effort */ }
  return redirect('/account/security?m=password_changed');
});

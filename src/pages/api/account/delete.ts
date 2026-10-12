import type { APIRoute } from 'astro';
import { destroySession, sqlNow } from '../../../lib/auth';
import { DUMMY_PASSWORD_HASH, verifyPassword } from '../../../lib/crypto';
import { audit, field, InputError, passwordField, redirect } from '../../../lib/http';
import { handler, requireUser } from '../../../lib/route';

export const prerender = false;

/**
 * Right to erasure (DPDP Act s.12, GDPR art.17). Personal details are removed; orders are kept
 * without contact details because Indian tax law requires invoices to be retained.
 */
export const POST: APIRoute = handler('/account/security', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const user = requireUser(context);
  const form = await request.formData();
  if (field(form, 'confirm', 10) !== 'DELETE') throw new InputError('missing');
  const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?1').bind(user.id).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(passwordField(form, 'password'), row.password_hash, env.PASSWORD_PEPPER))) throw new InputError('current_password');

  const now = sqlNow();
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET email = ?2, name = ?3, password_hash = ?4, deleted_at = ?5, updated_at = ?5 WHERE id = ?1')
      .bind(user.id, `deleted-${user.id}@invalid.shivshield`, 'Deleted user', DUMMY_PASSWORD_HASH, now),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(user.id),
    env.DB.prepare('DELETE FROM challenges WHERE user_id = ?1').bind(user.id),
    env.DB.prepare('DELETE FROM progress WHERE user_id = ?1').bind(user.id),
    env.DB.prepare('UPDATE enrollments SET revoked_at = ?2 WHERE user_id = ?1 AND revoked_at IS NULL').bind(user.id, now),
    env.DB.prepare('DELETE FROM leads WHERE email = ?1').bind(user.email),
  ]);
  await audit(env.DB, 'account.deleted', { userId: user.id, ipHash: locals.ipHash });
  const headers = new Headers();
  for (const c of await destroySession(env, url, null)) headers.append('Set-Cookie', c);
  return redirect('/login?m=delete_requested', 303, headers);
});

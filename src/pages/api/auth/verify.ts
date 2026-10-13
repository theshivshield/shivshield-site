import type { APIRoute } from 'astro';
import { checkCode, clearChallengeCookie, createSession, findChallenge, isAdminEmail, sqlNow, CONSENT_VERSION } from '../../../lib/auth';
import { audit, field, rateLimit, redirect, safeNext, userAgent } from '../../../lib/http';
import { fail, handler, withQuery } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/login/verify', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const code = field(form, 'code', 12).replace(/\s+/g, '');
  const back = withQuery('/login/verify', { next: safeNext(field(form, 'next', 300)) });

  if (!(await rateLimit(env.DB, `verify:ip:${locals.ipHash}`, 30, 900))) return fail(context, back, 'rate', 429);

  const challenge = await findChallenge(env, request, url, 'login');
  if (!challenge) return fail(context, back, 'code');

  const result = await checkCode(env, challenge, code);
  if (result === 'locked') {
    await audit(env.DB, 'auth.code_locked', { userId: challenge.user_id, ipHash: locals.ipHash });
    return fail(context, back, 'code_locked', 429);
  }
  if (result !== 'ok') {
    await audit(env.DB, 'auth.code_failed', { userId: challenge.user_id, ipHash: locals.ipHash });
    return fail(context, result === 'expired' ? '/login' : back, result === 'expired' ? 'code_expired' : 'code');
  }

  // The first right code proves the address belongs to the person who registered, so the
  // consent they gave on the form is recorded now, at the same time as the verification.
  const now = sqlNow();
  await env.DB.prepare(
    `UPDATE users SET consent_version = CASE WHEN email_verified_at IS NULL THEN ?3 ELSE consent_version END,
                      email_verified_at = COALESCE(email_verified_at, ?2)
      WHERE id = ?1`,
  ).bind(challenge.user_id, now, CONSENT_VERSION).run();
  const role = challenge.role === 'admin' && isAdminEmail(env, challenge.email) ? 'admin' : 'student';
  const cookies = await createSession(env, url, { id: challenge.user_id, role }, { ipHash: locals.ipHash, userAgent: userAgent(request) });
  await audit(env.DB, 'auth.signed_in', { userId: challenge.user_id, ipHash: locals.ipHash });

  const headers = new Headers();
  for (const c of [...cookies, clearChallengeCookie(url)]) headers.append('Set-Cookie', c);
  const dest = role === 'admin' && safeNext(challenge.next_path) === '/account' ? '/studio' : safeNext(challenge.next_path);
  return redirect(dest, 303, headers);
});

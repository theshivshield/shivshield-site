import type { APIRoute } from 'astro';
import { checkCode, checkPassword, clearChallengeCookie, consumeChallenge, CONSENT_VERSION, destroySession, findChallenge, sqlNow } from '../../../lib/auth';
import { hashPassword } from '../../../lib/crypto';
import { passwordChangedEmail, sendEmail } from '../../../lib/email';
import { audit, field, InputError, passwordField, rateLimit, redirect } from '../../../lib/http';
import { fail, handler } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/reset-password', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  if (!(await rateLimit(env.DB, `reset:ip:${locals.ipHash}`, 20, 900))) return fail(context, '/reset-password', 'rate', 429);

  const code = field(form, 'code', 12).replace(/\s+/g, '');
  const password = passwordField(form, 'password');
  if (password !== passwordField(form, 'confirm')) throw new InputError('mismatch');
  // A reset can be the first time the owner of an address uses an account someone else opened
  // with it, so consent is asked for here too and recorded against the current policy.
  if (field(form, 'consent', 5) !== 'yes') throw new InputError('consent');
  if (field(form, 'adult', 5) !== 'yes') throw new InputError('adult');

  const challenge = await findChallenge(env, request, url, 'reset');
  if (!challenge) return fail(context, '/reset-password', 'code');

  // The code is checked before the password rules, so only someone holding the code learns
  // anything about the account. A right code keeps the challenge open until the password passes.
  const result = await checkCode(env, challenge, code, false);
  if (result === 'locked') {
    await audit(env.DB, 'auth.reset_code_locked', { userId: challenge.user_id, ipHash: locals.ipHash });
    return fail(context, '/reset-password', 'code_locked', 429);
  }
  if (result !== 'ok') {
    await audit(env.DB, 'auth.reset_code_failed', { userId: challenge.user_id, ipHash: locals.ipHash });
    return fail(context, result === 'expired' ? '/forgot-password' : '/reset-password', result === 'expired' ? 'code_expired' : 'code');
  }
  const problem = await checkPassword(password, challenge.email);
  if (problem) throw new InputError(problem);
  if (!(await consumeChallenge(env, challenge.id))) return fail(context, '/forgot-password', 'code_expired');

  const now = sqlNow();
  await env.DB.batch([
    env.DB.prepare(
      'UPDATE users SET password_hash = ?2, password_changed_at = ?3, updated_at = ?3, email_verified_at = COALESCE(email_verified_at, ?3), consent_version = ?4 WHERE id = ?1',
    ).bind(challenge.user_id, await hashPassword(password, env.PASSWORD_PEPPER), now, CONSENT_VERSION),
    // A reset signs out every device and cancels any code already sent, such as a sign-in
    // started with the old password.
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(challenge.user_id),
    env.DB.prepare('DELETE FROM challenges WHERE user_id = ?1').bind(challenge.user_id),
    // Someone who guessed the old password may have used up today's wrong-code allowance for
    // sign-in; the owner has just proved control of the address, so it starts again.
    env.DB.prepare("DELETE FROM rate_limits WHERE key = 'codefail:login:' || ?1").bind(challenge.user_id),
  ]);
  await audit(env.DB, 'auth.password_reset', { userId: challenge.user_id, ipHash: locals.ipHash });
  try { await sendEmail(env, passwordChangedEmail(challenge.email), url.hostname); } catch { /* best effort */ }

  const headers = new Headers();
  for (const c of [...(await destroySession(env, url, null)), clearChallengeCookie(url)]) headers.append('Set-Cookie', c);
  return redirect('/login?m=reset', 303, headers);
});

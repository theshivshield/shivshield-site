import type { APIRoute } from 'astro';
import { createChallenge, emailRateKey, isAdminEmail } from '../../../lib/auth';
import { DUMMY_PASSWORD_HASH, verifyPassword } from '../../../lib/crypto';
import { codeEmail, sendEmail } from '../../../lib/email';
import { audit, emailField, field, passwordField, rateLimit, rateLimitRefund, redirect, safeNext, verifyTurnstile } from '../../../lib/http';
import { fail, handler, withQuery } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/login', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const next = safeNext(field(form, 'next', 300), '/account');
  const back = withQuery('/login', { next });

  const email = emailField(form);
  const password = passwordField(form, 'password');

  // The network limit comes first and the bot check before anything is counted against the
  // account name, so requests without a solved check cannot lock anyone out.
  if (!(await rateLimit(env.DB, `login:ip:${locals.ipHash}`, 20, 900))) {
    await audit(env.DB, 'auth.login_rate_limited', { ipHash: locals.ipHash });
    return fail(context, back, 'rate', 429);
  }
  if (!(await verifyTurnstile(form, request, url, env.TURNSTILE_SECRET_KEY))) return fail(context, back, 'captcha');

  // Wrong passwords per account name, counted whether or not the account exists. Every attempt
  // is counted before the password check, so parallel guesses cannot exceed the limit; a right
  // password is taken back off the count below.
  const emailKey = `login:email:${await emailRateKey(env, email)}`;
  if (!(await rateLimit(env.DB, emailKey, 8, 900))) {
    await audit(env.DB, 'auth.login_rate_limited', { ipHash: locals.ipHash });
    return fail(context, back, 'rate', 429);
  }

  const user = await env.DB.prepare('SELECT id, email, password_hash, role FROM users WHERE email = ?1 AND deleted_at IS NULL')
    .bind(email)
    .first<{ id: string; email: string; password_hash: string; role: string }>();
  // Always run the hash so response time does not reveal whether the account exists.
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY_PASSWORD_HASH, env.PASSWORD_PEPPER);
  if (!user || !ok) {
    await audit(env.DB, 'auth.login_failed', { userId: user?.id ?? null, ipHash: locals.ipHash });
    return fail(context, back, 'credentials', 401);
  }

  await rateLimitRefund(env.DB, emailKey, 900);

  // Keep the admin role in step with the ADMIN_EMAILS secret.
  const role = isAdminEmail(env, user.email) ? 'admin' : 'student';
  if (role !== user.role) await env.DB.prepare('UPDATE users SET role = ?2 WHERE id = ?1').bind(user.id, role).run();

  const { cookie, code } = await createChallenge(env, url, user.id, 'login', next);
  try {
    await sendEmail(env, codeEmail(user.email, code, 'login'), url.hostname);
  } catch {
    return fail(context, back, 'email_down', 503);
  }
  await audit(env.DB, 'auth.password_ok', { userId: user.id, ipHash: locals.ipHash });
  return redirect(withQuery('/login/verify', { next }), 303, { 'Set-Cookie': cookie });
});

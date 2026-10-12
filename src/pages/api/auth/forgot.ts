import type { APIRoute } from 'astro';
import { createChallenge, decoyChallengeCookie } from '../../../lib/auth';
import { codeEmail, sendEmail } from '../../../lib/email';
import { audit, emailField, rateLimit, redirect, verifyTurnstile } from '../../../lib/http';
import { fail, handler } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/forgot-password', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const email = emailField(form);

  const ipOk = await rateLimit(env.DB, `forgot:ip:${locals.ipHash}`, 10, 3600);
  const emailOk = await rateLimit(env.DB, `forgot:email:${email}`, 4, 3600);
  if (!ipOk || !emailOk) return fail(context, '/forgot-password', 'rate', 429);
  if (!(await verifyTurnstile(form, request, url, env.TURNSTILE_SECRET_KEY))) return fail(context, '/forgot-password', 'captcha');

  const user = await env.DB.prepare('SELECT id, email FROM users WHERE email = ?1 AND deleted_at IS NULL').bind(email).first<{ id: string; email: string }>();
  if (!user) return redirect('/reset-password', 303, { 'Set-Cookie': decoyChallengeCookie(url) });

  const { cookie, code } = await createChallenge(env, url, user.id, 'reset', null);
  try {
    await sendEmail(env, codeEmail(user.email, code, 'reset'));
  } catch {
    return fail(context, '/forgot-password', 'email_down', 503);
  }
  await audit(env.DB, 'auth.reset_requested', { userId: user.id, ipHash: locals.ipHash });
  return redirect('/reset-password', 303, { 'Set-Cookie': cookie });
});

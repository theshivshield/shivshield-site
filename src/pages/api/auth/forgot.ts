import type { APIRoute } from 'astro';
import { decoyChallengeCookie, emailRateKey, prepareChallenge } from '../../../lib/auth';
import { codeEmail, sendEmail, sendLater } from '../../../lib/email';
import { audit, emailField, rateLimit, redirect, verifyTurnstile } from '../../../lib/http';
import { fail, handler } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/forgot-password', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const email = emailField(form);

  // The network limit comes first and the bot check before anything is counted against the
  // address, so requests without a solved check cannot block someone's reset.
  if (!(await rateLimit(env.DB, `forgot:ip:${locals.ipHash}`, 10, 3600))) return fail(context, '/forgot-password', 'rate', 429);
  if (!(await verifyTurnstile(form, request, url, env.TURNSTILE_SECRET_KEY))) return fail(context, '/forgot-password', 'captcha');
  if (!(await rateLimit(env.DB, `forgot:email:${await emailRateKey(env, email)}`, 4, 3600))) return fail(context, '/forgot-password', 'rate', 429);

  const user = await env.DB.prepare('SELECT id, email FROM users WHERE email = ?1 AND deleted_at IS NULL').bind(email).first<{ id: string; email: string }>();
  if (!user) return redirect('/reset-password', 303, { 'Set-Cookie': decoyChallengeCookie(url) });

  // The challenge is saved and emailed after the response, so known and unknown emails get the
  // same answer in about the same time, even when sending fails.
  const { cookie, code, save } = await prepareChallenge(env, url, user.id, 'reset', null);
  await sendLater(locals, async () => {
    await save();
    await audit(env.DB, 'auth.reset_requested', { userId: user.id, ipHash: locals.ipHash });
    await sendEmail(env, codeEmail(user.email, code, 'reset'), url.hostname);
  });
  return redirect('/reset-password', 303, { 'Set-Cookie': cookie });
});

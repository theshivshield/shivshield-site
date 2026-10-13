import type { APIRoute } from 'astro';
import { checkPassword, createChallenge, decoyChallengeCookie, isAdminEmail } from '../../../lib/auth';
import { hashPassword, randomId } from '../../../lib/crypto';
import { codeEmail, existingAccountEmail, sendEmail } from '../../../lib/email';
import { audit, emailField, field, InputError, passwordField, rateLimit, redirect, safeNext, verifyTurnstile } from '../../../lib/http';
import { fail, handler, withQuery } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/register', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const next = safeNext(field(form, 'next', 300), '/account');
  const back = withQuery('/register', { next });

  if (!(await rateLimit(env.DB, `register:ip:${locals.ipHash}`, 10, 3600))) return fail(context, back, 'rate', 429);
  if (!(await verifyTurnstile(form, request, url, env.TURNSTILE_SECRET_KEY))) return fail(context, back, 'captcha');

  const name = field(form, 'name', 100, true);
  const email = emailField(form);
  const password = passwordField(form, 'password');
  if (password !== passwordField(form, 'confirm')) throw new InputError('mismatch');
  if (field(form, 'consent', 5) !== 'yes') throw new InputError('consent');
  if (field(form, 'adult', 5) !== 'yes') throw new InputError('adult');
  const problem = await checkPassword(password, email);
  if (problem) throw new InputError(problem);

  // Hash before looking the account up, so both paths take the same time.
  const passwordHash = await hashPassword(password, env.PASSWORD_PEPPER);
  const existing = await env.DB.prepare('SELECT id, deleted_at FROM users WHERE email = ?1').bind(email).first<{ id: string; deleted_at: string | null }>();
  if (existing) {
    // Do not reveal that the account exists: show the same "check your email" step,
    // and tell the real owner by email instead.
    await audit(env.DB, 'auth.register_existing', { userId: existing.id, ipHash: locals.ipHash });
    try { await sendEmail(env, existingAccountEmail(email), url.hostname); } catch { /* best effort */ }
    return redirect(withQuery('/login/verify', { next }), 303, { 'Set-Cookie': decoyChallengeCookie(url) });
  }

  const id = randomId();
  const role = isAdminEmail(env, email) ? 'admin' : 'student';
  // No consent is recorded yet (empty version): anyone can type any address here. It is recorded
  // when the emailed code proves the address is theirs (verify.ts).
  await env.DB.prepare(
    "INSERT INTO users (id, email, name, password_hash, role, consent_version) VALUES (?1, ?2, ?3, ?4, ?5, '')",
  ).bind(id, email, name, passwordHash, role).run();
  await audit(env.DB, 'auth.registered', { userId: id, ipHash: locals.ipHash });

  // The first sign-in code doubles as email verification.
  const { cookie, code } = await createChallenge(env, url, id, 'login', next);
  try {
    await sendEmail(env, codeEmail(email, code, 'login'), url.hostname);
  } catch {
    return fail(context, back, 'email_down', 503);
  }
  return redirect(withQuery('/login/verify', { next }), 303, { 'Set-Cookie': cookie });
});

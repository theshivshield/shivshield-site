import type { APIRoute } from 'astro';
import { findChallenge, resendCode } from '../../../lib/auth';
import { codeEmail, sendEmail } from '../../../lib/email';
import { field, rateLimit, redirect, safeNext } from '../../../lib/http';
import { fail, handler, withQuery } from '../../../lib/route';

export const prerender = false;

export const POST: APIRoute = handler('/login/verify', async (context) => {
  const { request, url, locals } = context;
  const env = locals.runtime.env;
  const form = await request.formData();
  const purpose = field(form, 'purpose', 10) === 'reset' ? 'reset' : 'login';
  const page = purpose === 'reset' ? '/reset-password' : '/login/verify';
  const back = withQuery(page, { next: safeNext(field(form, 'next', 300)) });

  if (!(await rateLimit(env.DB, `resend:ip:${locals.ipHash}`, 10, 3600))) return fail(context, back, 'rate', 429);
  const challenge = await findChallenge(env, request, url, purpose);
  // Unknown or decoy challenges get the same answer as real ones.
  if (!challenge) return redirect(withQuery(back, { m: 'code_sent' }));
  const code = await resendCode(env, challenge);
  if (!code) return fail(context, back, 'resend_wait', 429);
  try {
    await sendEmail(env, codeEmail(challenge.email, code, purpose));
  } catch {
    return fail(context, back, 'email_down', 503);
  }
  return redirect(withQuery(back, { m: 'code_sent' }));
});

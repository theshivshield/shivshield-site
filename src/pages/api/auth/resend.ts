import type { APIRoute } from 'astro';
import { findChallenge, resendCode } from '../../../lib/auth';
import { codeEmail, sendEmail, sendLater } from '../../../lib/email';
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
  // Unknown and decoy challenges, resends that are too soon or over the limit, and failed sends
  // all get the same answer as a real resend. The new code is issued and emailed after the
  // response, so neither the answer nor its timing says whether the account exists.
  if (challenge) {
    await sendLater(locals, async () => {
      const code = await resendCode(env, challenge);
      if (code) await sendEmail(env, codeEmail(challenge.email, code, purpose), url.hostname);
    });
  }
  return redirect(withQuery(back, { m: 'code_sent' }));
});

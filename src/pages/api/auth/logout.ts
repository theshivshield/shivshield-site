import type { APIRoute } from 'astro';
import { destroySession } from '../../../lib/auth';
import { audit, redirect } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async ({ url, locals }) => {
  const env = locals.runtime.env;
  if (locals.user) await audit(env.DB, 'auth.signed_out', { userId: locals.user.id, ipHash: locals.ipHash });
  const headers = new Headers();
  for (const c of await destroySession(env, url, locals.sessionId)) headers.append('Set-Cookie', c);
  return redirect('/login?m=signed_out', 303, headers);
};

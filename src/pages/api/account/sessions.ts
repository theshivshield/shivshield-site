import type { APIRoute } from 'astro';
import { destroyOtherSessions } from '../../../lib/auth';
import { audit, redirect } from '../../../lib/http';
import { handler, requireUser } from '../../../lib/route';

export const prerender = false;

/** Signs out every other device. */
export const POST: APIRoute = handler('/account/security', async (context) => {
  const env = context.locals.runtime.env;
  const user = requireUser(context);
  await destroyOtherSessions(env, user.id, context.locals.sessionId);
  await audit(env.DB, 'account.sessions_revoked', { userId: user.id, ipHash: context.locals.ipHash });
  return redirect('/account/security?m=sessions_revoked');
});

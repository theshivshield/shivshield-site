// Wraps form-handling routes: maps validation errors to a redirect with a short error code,
// and logs unexpected errors without leaking details to the visitor.
import type { APIContext } from 'astro';
import { InputError, json, redirect, wantsJson } from './http';
import { ERRORS } from './messages';

export function withQuery(path: string, params: Record<string, string>): string {
  const [base, existing] = path.split('?');
  const q = new URLSearchParams(existing);
  for (const [k, v] of Object.entries(params)) q.set(k, v);
  return `${base}?${q.toString()}`;
}

export function fail(context: APIContext, back: string, code: string, status = 400): Response {
  if (wantsJson(context.request)) return json({ ok: false, code, error: ERRORS[code] ?? ERRORS.server }, status);
  return redirect(withQuery(back, { e: code }));
}

export function handler(back: string | ((c: APIContext) => string), fn: (c: APIContext) => Promise<Response>) {
  return async (context: APIContext): Promise<Response> => {
    const backPath = typeof back === 'function' ? back(context) : back;
    try {
      return await fn(context);
    } catch (err) {
      if (err instanceof InputError) return fail(context, backPath, err.code);
      console.error(JSON.stringify({ event: 'route.error', path: context.url.pathname, error: err instanceof Error ? err.message : String(err) }));
      return fail(context, backPath, 'server', 500);
    }
  };
}

export function requireUser(context: APIContext) {
  const user = context.locals.user;
  if (!user) throw new InputError('signin');
  return user;
}

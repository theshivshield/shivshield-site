import type { APIRoute } from 'astro';
import { canOpenModule } from '../../lib/courses';
import { platforms } from '../../data/content';
import { field, json, oneOf, rateLimit, redirect, wantsJson } from '../../lib/http';
import { handler, requireUser } from '../../lib/route';

export const prerender = false;

/** The form is four short fields; anything bigger is refused before it is read. */
const MAX_BODY = 4 * 1024;

export const POST: APIRoute = handler('/account', async (context) => {
  const { request, locals } = context;
  const env = locals.runtime.env;
  const user = requireUser(context);
  // Size (a missing length means a streamed body) and rate are checked before the body is read.
  const length = Number(request.headers.get('Content-Length') ?? NaN);
  if (!(length >= 0 && length <= MAX_BODY)) return json({ ok: false }, 413);
  if (!(await rateLimit(env.DB, `progress:user:${user.id}`, 120, 3600))) return json({ ok: false }, 429);
  const form = await request.formData();
  const platformId = oneOf(field(form, 'platform', 30, true), platforms.map((p) => p.id));
  const platform = platforms.find((p) => p.id === platformId)!;
  const module = Number(field(form, 'module', 3, true));
  if (!Number.isInteger(module) || module < 1 || module > platform.curriculum.length) return json({ ok: false }, 400);
  const part = oneOf(field(form, 'part', 10, true), ['lesson', 'lab'] as const);
  const done = field(form, 'done', 5) !== 'false';
  if (!(await canOpenModule(env.DB, user.id, platformId, module, user.role === 'admin'))) return json({ ok: false }, 403);

  const col = part === 'lesson' ? 'lesson_done_at' : 'lab_done_at';
  await env.DB.prepare(
    `INSERT INTO progress (user_id, platform, module, ${col}, updated_at) VALUES (?1, ?2, ?3, ?4, datetime('now'))
     ON CONFLICT (user_id, platform, module) DO UPDATE SET ${col} = excluded.${col}, updated_at = datetime('now')`,
  ).bind(user.id, platformId, module, done ? new Date().toISOString().replace('T', ' ').slice(0, 19) : null).run();

  if (wantsJson(request)) return json({ ok: true, done });
  return redirect(`/learn/${platformId}/${module}#${part}`);
});

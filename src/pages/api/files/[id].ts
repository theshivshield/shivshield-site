import type { APIRoute } from 'astro';
import { canOpenModule } from '../../../lib/courses';
import { audit, rateLimit, redirect } from '../../../lib/http';
import { contentDisposition } from '../../../lib/media';

export const prerender = false;

/** Streams a course document from private storage after checking the student's access. */
export const GET: APIRoute = async ({ params, locals }) => {
  const env = locals.runtime.env;
  const user = locals.user;
  const id = params.id ?? '';
  if (!user) return redirect('/login?e=signin');
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  const asset = await env.DB.prepare("SELECT * FROM assets WHERE id = ?1 AND kind = 'document' AND status = 'ready'")
    .bind(id)
    .first<{ id: string; platform: string; module: number; r2_key: string; filename: string; mime: string }>();
  if (!asset) return new Response('Not found', { status: 404 });
  if (!(await canOpenModule(env.DB, user.id, asset.platform, asset.module, user.role === 'admin'))) {
    return new Response('You do not have access to this file.', { status: 403 });
  }
  if (!(await rateLimit(env.DB, `download:user:${user.id}`, 150, 3600))) return new Response('Too many downloads. Try again later.', { status: 429 });
  const object = await env.FILES.get(asset.r2_key);
  if (!object) return new Response('Not found', { status: 404 });
  await audit(env.DB, 'file.download', { userId: user.id, ipHash: locals.ipHash, detail: { assetId: asset.id } });
  return new Response(object.body, {
    headers: {
      'Content-Type': asset.mime,
      'Content-Length': String(object.size),
      'Content-Disposition': contentDisposition(asset.filename),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
};

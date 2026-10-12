import type { APIRoute } from 'astro';
import { audit, field, json, oneOf, redirect, wantsJson } from '../../../lib/http';
import { deleteStreamVideo, streamReady, streamVideoStatus } from '../../../lib/media';
import { handler } from '../../../lib/route';
import { requireAdmin } from '../../../lib/studio';

export const prerender = false;

interface AssetRow { id: string; platform: string; module: number; kind: string; r2_key: string | null; stream_uid: string | null; status: string }

/** Refresh a video's processing status, rename, reorder or delete an asset. */
export const POST: APIRoute = handler('/studio', async (context) => {
  const { request, locals } = context;
  const env = locals.runtime.env;
  const admin = requireAdmin(context);
  const form = await request.formData();
  const id = field(form, 'id', 40, true);
  const action = oneOf(field(form, 'action', 10, true), ['refresh', 'delete', 'rename', 'move'] as const);
  const asset = await env.DB.prepare('SELECT * FROM assets WHERE id = ?1').bind(id).first<AssetRow>();
  if (!asset) return redirect('/studio?e=not_found');
  const back = `/studio?platform=${asset.platform}#module-${asset.module}`;

  if (action === 'refresh' && asset.kind === 'video' && asset.stream_uid && streamReady(env)) {
    const s = await streamVideoStatus(env, asset.stream_uid);
    const status = s.ready ? 'ready' : s.failed ? 'failed' : 'processing';
    await env.DB.prepare('UPDATE assets SET status = ?2, duration_seconds = COALESCE(?3, duration_seconds) WHERE id = ?1').bind(id, status, s.duration).run();
    if (wantsJson(request)) return json({ ok: true, status });
  } else if (action === 'delete') {
    if (asset.r2_key) await env.FILES.delete(asset.r2_key);
    if (asset.stream_uid && streamReady(env)) await deleteStreamVideo(env, asset.stream_uid);
    await env.DB.prepare('DELETE FROM assets WHERE id = ?1').bind(id).run();
    await audit(env.DB, 'studio.asset_deleted', { userId: admin.id, ipHash: locals.ipHash, detail: { assetId: id } });
  } else if (action === 'rename') {
    await env.DB.prepare('UPDATE assets SET title = ?2 WHERE id = ?1').bind(id, field(form, 'title', 120, true)).run();
  } else if (action === 'move') {
    const delta = field(form, 'dir', 5) === 'up' ? -1 : 1;
    await env.DB.prepare('UPDATE assets SET sort = sort + ?2 WHERE id = ?1').bind(id, delta).run();
  }
  return redirect(back.replace('#', '&m=saved#'));
});

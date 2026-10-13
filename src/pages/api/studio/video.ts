import type { APIRoute } from 'astro';
import { randomId } from '../../../lib/crypto';
import { audit, field, InputError, json } from '../../../lib/http';
import { createStreamUpload, MAX_VIDEO_BYTES, streamReady } from '../../../lib/media';
import { ERRORS } from '../../../lib/messages';
import { parseModule, requireAdmin } from '../../../lib/studio';

export const prerender = false;

/** Creates a one-time resumable upload URL; the studio page then uploads straight to Stream. */
export const POST: APIRoute = async (context) => {
  const { request, locals, url } = context;
  const env = locals.runtime.env;
  try {
    const admin = requireAdmin(context);
    if (!streamReady(env)) return json({ ok: false, error: ERRORS.stream_off }, 503);
    const form = await request.formData();
    const { platformId, module } = parseModule(field(form, 'platform', 30, true), field(form, 'module', 3, true));
    const title = field(form, 'title', 120, true);
    const size = Number(field(form, 'size', 15, true));
    if (!Number.isInteger(size) || size <= 0 || size > MAX_VIDEO_BYTES) throw new InputError('file_size');
    const filename = field(form, 'filename', 200);
    if (!/\.(mp4|mov|mkv|webm|m4v|avi)$/i.test(filename)) throw new InputError('file_type');

    const id = randomId();
    const upload = await createStreamUpload(env, { size, name: `${platformId} m${module}: ${title}`, creator: admin.id, url });
    await env.DB.prepare(
      `INSERT INTO assets (id, platform, module, kind, title, filename, stream_uid, size, status, created_by)
       VALUES (?1, ?2, ?3, 'video', ?4, ?5, ?6, ?7, 'uploading', ?8)`,
    ).bind(id, platformId, module, title, filename.slice(0, 200), upload.uid, size, admin.id).run();
    await audit(env.DB, 'studio.video_upload_started', { userId: admin.id, ipHash: locals.ipHash, detail: { assetId: id, platformId, module, size, originsLocked: upload.originsLocked } });
    return json({ ok: true, assetId: id, uploadUrl: upload.uploadUrl });
  } catch (err) {
    if (err instanceof InputError) return json({ ok: false, error: ERRORS[err.code] ?? ERRORS.server }, err.code === 'forbidden' ? 403 : 400);
    console.error(JSON.stringify({ event: 'studio.video_error', error: String(err) }));
    return json({ ok: false, error: ERRORS.server }, 502);
  }
};

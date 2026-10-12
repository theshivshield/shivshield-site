import type { APIRoute } from 'astro';
import { randomId } from '../../../lib/crypto';
import { audit, field, InputError, redirect } from '../../../lib/http';
import { checkDocument, documentKey, MAX_DOCUMENT_BYTES, safeFilename } from '../../../lib/media';
import { handler } from '../../../lib/route';
import { parseModule, requireAdmin } from '../../../lib/studio';

export const prerender = false;

/** Uploads a lab guide, slide deck or lab file to private storage and attaches it to a module. */
export const POST: APIRoute = handler('/studio', async (context) => {
  const { request, locals } = context;
  const env = locals.runtime.env;
  const admin = requireAdmin(context);
  const length = Number(request.headers.get('Content-Length') || '0');
  if (length > MAX_DOCUMENT_BYTES + 64 * 1024) throw new InputError('file_size');

  const form = await request.formData();
  const { platformId, module } = parseModule(field(form, 'platform', 30, true), field(form, 'module', 3, true));
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) throw new InputError('missing');
  if (file.size > MAX_DOCUMENT_BYTES) throw new InputError('file_size');
  const title = field(form, 'title', 120) || file.name.replace(/\.[^.]*$/, '');
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const type = checkDocument(file.name, head);
  if (!type) throw new InputError('file_type');

  const id = randomId();
  const filename = safeFilename(file.name);
  const key = documentKey(platformId, module, id, filename);
  await env.FILES.put(key, file, {
    httpMetadata: { contentType: type.mime },
    customMetadata: { uploadedBy: admin.id, assetId: id },
  });
  await env.DB.prepare(
    `INSERT INTO assets (id, platform, module, kind, title, filename, r2_key, mime, size, status, created_by)
     VALUES (?1, ?2, ?3, 'document', ?4, ?5, ?6, ?7, ?8, 'ready', ?9)`,
  ).bind(id, platformId, module, title, filename, key, type.mime, file.size, admin.id).run();
  await audit(env.DB, 'studio.document_uploaded', { userId: admin.id, ipHash: locals.ipHash, detail: { assetId: id, platformId, module, size: file.size } });
  return redirect(`/studio?platform=${platformId}&m=uploaded#module-${module}`);
});

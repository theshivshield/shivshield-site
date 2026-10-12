// Course media storage.
// - Documents (PDF lab guides, slides, lab files) are kept in a private R2 bucket and are only
//   served through /api/files/<id> after the student's access is checked.
// - Videos are kept in Cloudflare Stream with signed URLs required, so a video link copied
//   out of the page stops working after a few hours.
import { base64UrlToBytes, bytesToBase64Url } from './crypto';

export const MAX_DOCUMENT_BYTES = 50 * 1024 * 1024; // keeps the request comfortably inside Workers memory limits
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024 * 1024; // Stream's own limit is 30 GB

/** Allowed document types. The stored Content-Type always comes from this list, never from the browser. */
export const DOCUMENT_TYPES: Record<string, { mime: string; magic?: number[] }> = {
  pdf: { mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  zip: { mime: 'application/zip', magic: [0x50, 0x4b, 0x03, 0x04] },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: [0x50, 0x4b, 0x03, 0x04] },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', magic: [0x50, 0x4b, 0x03, 0x04] },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', magic: [0x50, 0x4b, 0x03, 0x04] },
  png: { mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  txt: { mime: 'text/plain; charset=utf-8' },
  md: { mime: 'text/plain; charset=utf-8' },
  csv: { mime: 'text/csv; charset=utf-8' },
  json: { mime: 'application/json' },
  xml: { mime: 'text/plain; charset=utf-8' },
};

export function extensionOf(filename: string): string {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(filename);
  return m ? m[1].toLowerCase() : '';
}

export function safeFilename(filename: string): string {
  const ext = extensionOf(filename);
  const base = filename
    .replace(/\.[^.]*$/, '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._ -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(0, 80) || 'file';
  return ext ? `${base}.${ext}` : base;
}

/** Checks extension against the allow-list and the first bytes against the expected signature. */
export function checkDocument(filename: string, head: Uint8Array): { ext: string; mime: string } | null {
  const ext = extensionOf(filename);
  const type = DOCUMENT_TYPES[ext];
  if (!type) return null;
  if (type.magic && !type.magic.every((b, i) => head[i] === b)) return null;
  if (!type.magic) {
    // Text types must decode as UTF-8 with no NUL bytes.
    if (head.includes(0)) return null;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(head.slice(0, Math.min(head.length, 4096)));
    } catch {
      return null;
    }
  }
  return { ext, mime: type.mime };
}

export function documentKey(platform: string, module: number, assetId: string, filename: string): string {
  return `courses/${platform}/${String(module).padStart(2, '0')}/${assetId}/${safeFilename(filename)}`;
}

export function contentDisposition(filename: string): string {
  const ascii = safeFilename(filename).replace(/"/g, '');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`;
}

// Cloudflare Stream ---------------------------------------------------------------------

export function streamReady(env: Env): boolean {
  return !!(env.STREAM_ACCOUNT_ID && env.STREAM_API_TOKEN && env.STREAM_CUSTOMER_CODE && env.STREAM_SIGNING_KEY_ID && env.STREAM_SIGNING_JWK);
}

/**
 * Starts a resumable (tus) direct upload. The browser then uploads straight to Stream, so large
 * videos never pass through our server. The returned URL is single-use and expires.
 */
export async function createStreamUpload(env: Env, opts: { size: number; name: string; creator: string }) {
  const meta = [
    `name ${btoa(unescape(encodeURIComponent(opts.name.slice(0, 200))))}`,
    'requiresignedurls',
    `maxDurationSeconds ${btoa('14400')}`,
  ].join(',');
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.STREAM_ACCOUNT_ID}/stream?direct_user=true`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.STREAM_API_TOKEN}`,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(opts.size),
      'Upload-Metadata': meta,
      'Upload-Creator': opts.creator.slice(0, 64),
    },
  });
  const location = res.headers.get('Location');
  const uid = res.headers.get('stream-media-id');
  if (!res.ok || !location || !uid) throw new Error(`Stream upload could not be created (${res.status})`);
  return { uploadUrl: location, uid };
}

export async function streamVideoStatus(env: Env, uid: string): Promise<{ ready: boolean; failed: boolean; duration: number | null }> {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.STREAM_ACCOUNT_ID}/stream/${encodeURIComponent(uid)}`, {
    headers: { Authorization: `Bearer ${env.STREAM_API_TOKEN}` },
  });
  if (!res.ok) throw new Error(`Stream status failed (${res.status})`);
  const data = (await res.json()) as { result?: { readyToStream?: boolean; status?: { state?: string }; duration?: number } };
  const state = data.result?.status?.state;
  return {
    ready: !!data.result?.readyToStream,
    failed: state === 'error',
    duration: data.result?.duration && data.result.duration > 0 ? Math.round(data.result.duration) : null,
  };
}

export async function deleteStreamVideo(env: Env, uid: string): Promise<void> {
  await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.STREAM_ACCOUNT_ID}/stream/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${env.STREAM_API_TOKEN}` },
  });
}

/** Signs a short-lived playback token locally (RS256), so no API call is needed per view. */
export async function signStreamToken(env: Env, uid: string, ttlSeconds = 4 * 3600): Promise<string> {
  const jwk = JSON.parse(new TextDecoder().decode(base64UrlToBytes(env.STREAM_SIGNING_JWK!.replace(/=+$/, ''))));
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const enc = new TextEncoder();
  const header = bytesToBase64Url(enc.encode(JSON.stringify({ alg: 'RS256', kid: env.STREAM_SIGNING_KEY_ID })));
  const payload = bytesToBase64Url(enc.encode(JSON.stringify({ sub: uid, kid: env.STREAM_SIGNING_KEY_ID, exp: now + ttlSeconds, nbf: now - 60 })));
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(`${header}.${payload}`)));
  return `${header}.${payload}.${bytesToBase64Url(sig)}`;
}

export function streamIframeUrl(env: Env, token: string): string {
  return `https://customer-${env.STREAM_CUSTOMER_CODE}.cloudflarestream.com/${token}/iframe?preload=metadata`;
}

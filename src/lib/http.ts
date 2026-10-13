// Request helpers shared by every server route: input validation, cookies, redirects,
// rate limiting, bot checks and the audit log.
import { sha256Hex } from './crypto';

export class InputError extends Error {
  constructor(public code: string, message?: string) {
    super(message ?? code);
  }
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function field(form: FormData, name: string, max: number, required = false): string {
  const value = form.get(name);
  const s = typeof value === 'string' ? value.replace(CONTROL_CHARS, '').trim() : '';
  if (required && !s) throw new InputError('missing');
  if (s.length > max) throw new InputError('too_long');
  return s;
}

/** Passwords are taken as typed (no trimming), but still length-limited. */
export function passwordField(form: FormData, name: string): string {
  const value = form.get(name);
  const s = typeof value === 'string' ? value : '';
  if (!s) throw new InputError('missing');
  if (s.length > 256) throw new InputError('too_long');
  return s;
}

export function oneOf<T extends string>(value: string, allowed: readonly T[]): T {
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new InputError('invalid_option');
}

export const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;

export function emailField(form: FormData, name = 'email'): string {
  const email = field(form, name, 254, true).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new InputError('bad_email');
  return email;
}

/** Only allow same-site relative redirect targets, never "//host" or absolute URLs. */
export function safeNext(value: string | null | undefined, fallback = '/account'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (/[\u0000-\u001F]/.test(value) || value.length > 300) return fallback;
  return value;
}

export function redirect(location: string, status = 303, headers?: HeadersInit): Response {
  const h = new Headers(headers);
  h.set('Location', location);
  h.set('Cache-Control', 'no-store');
  return new Response(null, { status, headers: h });
}

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  const h = new Headers(headers);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers: h });
}

export function wantsJson(request: Request): boolean {
  return (request.headers.get('Accept') || '').includes('application/json');
}

// Cookies -------------------------------------------------------------------------------

export function isSecure(url: URL): boolean {
  return url.protocol === 'https:';
}

/** "__Host-" cookies must be Secure; on plain-http localhost we drop the prefix. */
export function cookieName(base: string, url: URL): string {
  return isSecure(url) ? `__Host-${base}` : base;
}

export function setCookie(url: URL, base: string, value: string, maxAgeSeconds: number, httpOnly = true): string {
  const parts = [
    `${cookieName(base, url)}=${value}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    'SameSite=Lax',
  ];
  if (httpOnly) parts.push('HttpOnly');
  if (isSecure(url)) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(url: URL, base: string, httpOnly = true): string {
  return setCookie(url, base, '', 0, httpOnly);
}

export function readCookie(request: Request, url: URL, base: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  const name = cookieName(base, url);
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      const v = part.slice(i + 1).trim();
      return /^[A-Za-z0-9_-]{1,200}$/.test(v) ? v : null;
    }
  }
  return null;
}

// Origin check (CSRF defence for every state-changing request) ---------------------------

export function sameOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin');
  if (origin) return origin === url.origin;
  // Some privacy tools strip Origin on same-origin POSTs; fall back to Sec-Fetch-Site.
  return request.headers.get('Sec-Fetch-Site') === 'same-origin';
}

// Client identity -----------------------------------------------------------------------

export async function hashIp(request: Request, salt: string): Promise<string> {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  return ip && salt ? (await sha256Hex(salt + ip)).slice(0, 32) : '';
}

export function userAgent(request: Request): string {
  return (request.headers.get('User-Agent') || '').slice(0, 300);
}

// Rate limiting (fixed window, stored in D1) --------------------------------------------
// Counters from past windows are deleted by lib/housekeeping.ts.

export async function rateLimit(db: D1Database, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1
       RETURNING count`,
    )
    .bind(key, windowStart)
    .first<{ count: number }>();
  return (row?.count ?? 0) <= limit;
}

/** Takes one back off a rateLimit() counter, for a request that turned out to be legitimate. */
export async function rateLimitRefund(db: D1Database, key: string, windowSeconds: number): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare('UPDATE rate_limits SET count = count - 1 WHERE key = ?1 AND window_start = ?2 AND count > 0')
    .bind(key, now - (now % windowSeconds))
    .run();
}

// Audit log -----------------------------------------------------------------------------

export async function audit(
  db: D1Database,
  event: string,
  opts: { userId?: string | null; ipHash?: string; detail?: Record<string, unknown> } = {},
): Promise<void> {
  try {
    await db
      .prepare('INSERT INTO audit_log (user_id, event, ip_hash, detail) VALUES (?1, ?2, ?3, ?4)')
      .bind(opts.userId ?? null, event, opts.ipHash ?? null, opts.detail ? JSON.stringify(opts.detail).slice(0, 2000) : null)
      .run();
  } catch (err) {
    console.error(JSON.stringify({ event: 'audit.write_failed', error: String(err) }));
  }
  // Also emitted to Workers logs, which Logpush keeps for 180 days (CERT-In).
  console.log(JSON.stringify({ at: new Date().toISOString(), event, userId: opts.userId ?? undefined, ipHash: opts.ipHash, ...opts.detail }));
}

// Cloudflare Turnstile ------------------------------------------------------------------

/** Cloudflare's published always-pass test secret. Only honoured on localhost. */
const TURNSTILE_TEST_SECRET = '1x0000000000000000000000000000000AA';

export async function verifyTurnstile(form: FormData, request: Request, url: URL, secret: string): Promise<boolean> {
  const token = form.get('cf-turnstile-response');
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  if (secret === TURNSTILE_TEST_SECRET) {
    // The test secret accepts any token. Refuse it anywhere but local development.
    return url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  }
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = (await res.json()) as { success?: boolean; hostname?: string };
    return data.success === true && (!data.hostname || data.hostname === url.hostname);
  } catch {
    return false;
  }
}

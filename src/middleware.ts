// Runs for every server-rendered page and API route (static pages are served directly by
// Cloudflare with the headers in public/_headers).
import { defineMiddleware } from 'astro:middleware';
import { loadSession } from './lib/auth';
import { housekeeping } from './lib/housekeeping';
import { hashIp, json, sameOrigin } from './lib/http';

/** Webhooks are signed by the payment provider instead of coming from our own pages. */
const ORIGIN_EXEMPT = ['/api/pay/razorpay/webhook', '/api/pay/stripe/webhook'];

/**
 * Largest request body accepted before a route reads it, so nobody can make a Worker hold a huge
 * upload in memory. Studio uploads are exempt: they check for an admin before reading the body.
 */
const MAX_FORM_BYTES = 64 * 1024;
const MAX_WEBHOOK_BYTES = 256 * 1024;

function bodyTooLarge(request: Request, path: string): boolean {
  if (path.startsWith('/api/studio/')) return false;
  const header = request.headers.get('Content-Length');
  const webhook = ORIGIN_EXEMPT.includes(path);
  // Browsers always send a length with a form. Webhook senders may not; those routes cap what they read.
  if (header === null) return !webhook;
  const length = Number(header);
  return !Number.isFinite(length) || length < 0 || length > (webhook ? MAX_WEBHOOK_BYTES : MAX_FORM_BYTES);
}

const BASE_CSP: Record<string, string[]> = {
  'default-src': ["'self'"],
  'script-src': ["'self'", 'https://challenges.cloudflare.com'],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'frame-src': ['https://challenges.cloudflare.com'],
  'media-src': ["'self'"],
  'form-action': ["'self'"],
  'base-uri': ["'self'"],
  'frame-ancestors': ["'none'"],
  'object-src': ["'none'"],
};

function cspFor(path: string): string {
  const csp: Record<string, string[]> = structuredClone(BASE_CSP);
  if (path.startsWith('/checkout')) {
    csp['script-src'].push('https://checkout.razorpay.com');
    csp['frame-src'].push('https://api.razorpay.com', 'https://checkout.razorpay.com');
    csp['connect-src'].push('https://api.razorpay.com', 'https://lumberjack.razorpay.com');
    csp['img-src'].push('https://cdn.razorpay.com');
    // Razorpay's checkout script styles its own overlay. Scripts stay locked down.
    csp['style-src'].push("'unsafe-inline'");
    csp['form-action'].push('https://checkout.stripe.com');
  }
  if (path.startsWith('/learn')) {
    csp['frame-src'].push('https://*.cloudflarestream.com');
  }
  if (path.startsWith('/studio')) {
    csp['connect-src'].push('https://upload.videodelivery.net', 'https://*.cloudflarestream.com');
    csp['frame-src'].push('https://*.cloudflarestream.com');
  }
  return Object.entries(csp)
    .map(([k, v]) => `${k} ${v.join(' ')}`)
    .join('; ') + '; upgrade-insecure-requests';
}

function applySecurityHeaders(response: Response, path: string): Response {
  const h = response.headers;
  // Routes that set their own, stricter policy (file downloads) keep it.
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', cspFor(path));
  h.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), usb=(), browsing-topics=()');
  h.set('Cross-Origin-Opener-Policy', path.startsWith('/checkout') ? 'same-origin-allow-popups' : 'same-origin');
  // Every server-rendered response is personal or carries a form, so nothing is cached.
  h.set('Cache-Control', 'private, no-store');
  h.set('X-Robots-Tag', 'noindex');
  return response;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url, locals } = context;

  // Prerendered pages run through middleware only at build time; nothing to do there.
  if (context.isPrerendered) return next();

  const env = locals.runtime.env;
  locals.user = null;
  locals.sessionId = null;
  locals.ipHash = await hashIp(request, env.IP_HASH_SALT || '');

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (!ORIGIN_EXEMPT.includes(url.pathname) && !sameOrigin(request, url)) {
      return applySecurityHeaders(json({ ok: false, error: 'Request blocked: it did not come from shivshield.com.' }, 403), url.pathname);
    }
    if (bodyTooLarge(request, url.pathname)) {
      return applySecurityHeaders(json({ ok: false, error: 'Request too large.' }, 413), url.pathname);
    }
  }

  const session = await loadSession(env, request, url);
  if (session) {
    locals.user = session.user;
    locals.sessionId = session.sessionId;
  }

  const response = await next();
  // Retention clean-up after the response, at most about once an hour. It never throws.
  const purge = housekeeping(env.DB);
  if (locals.runtime.ctx?.waitUntil) locals.runtime.ctx.waitUntil(purge);
  else await purge;
  // Responses from fetch() or redirects can be immutable; copy before editing headers.
  const mutable = new Response(response.body, response);
  return applySecurityHeaders(mutable, url.pathname);
});

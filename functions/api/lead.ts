// POST /api/lead — demo bookings, waitlist, corporate and contact enquiries.
// Runs as a Cloudflare Pages Function. Every field is validated here; the browser is never trusted.
//
// Bindings and secrets (set in Cloudflare Pages > Settings):
//   DB                    D1 database with the schema in /db/schema.sql
//   TURNSTILE_SECRET_KEY  Cloudflare Turnstile secret
//   IP_HASH_SALT          random string; IP addresses are stored only as salted hashes
//   RESEND_API_KEY        optional, to email each enquiry to NOTIFY_EMAIL
//   NOTIFY_EMAIL, FROM_EMAIL

interface Env {
  DB?: D1Database;
  TURNSTILE_SECRET_KEY?: string;
  IP_HASH_SALT?: string;
  RESEND_API_KEY?: string;
  NOTIFY_EMAIL?: string;
  FROM_EMAIL?: string;
  ALLOWED_ORIGINS?: string; // comma-separated; defaults to the request's own origin
}

const KINDS = ['demo', 'waitlist', 'corporate', 'contact'] as const;
const COURSES = ['', 'idira', 'beyondtrust', 'sailpoint', 'okta', 'entra'];
const SERVICES = ['Team training', 'Implementation', 'Health check or upgrade', 'Managed support', 'Something else'];
const SLOTS = ['Weekday evening (IST)', 'Weekend morning (IST)', 'Weekend evening (IST)', "I'm outside India: suggest a time"];
const MAX_BODY = 16 * 1024;
const RATE_LIMIT_PER_HOUR = 5;
const LEAD_RETENTION_DAYS = 395; // 12 months after last contact, plus a month's margin

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;
const PHONE_RE = /^[+0-9 ()-]{7,20}$/;

class InputError extends Error {}

function clean(value: FormDataEntryValue | null, max: number, required = false): string {
  const s = typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : '';
  if (required && !s) throw new InputError('Please fill in all required fields.');
  if (s.length > max) throw new InputError('One of the fields is too long.');
  return s;
}

function oneOf(value: string, allowed: readonly string[], fallback?: string): string {
  if (allowed.includes(value)) return value;
  if (fallback !== undefined && value === '') return fallback;
  throw new InputError('Please choose a valid option.');
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function respond(request: Request, status: number, body: { ok: boolean; error?: string }) {
  const wantsJson = (request.headers.get('Accept') || '').includes('application/json');
  const headers = { 'Cache-Control': 'no-store' };
  if (wantsJson) return Response.json(body, { status, headers });
  if (body.ok) return new Response(null, { status: 303, headers: { ...headers, Location: '/thank-you' } });
  return new Response(`${body.error}\n\nPlease go back and try again.`, {
    status,
    headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

function securityLog(event: string, details: Record<string, unknown>) {
  // Workers logs; push to long-term storage with Logpush to keep 180 days for CERT-In.
  console.log(JSON.stringify({ at: new Date().toISOString(), event, ...details }));
}

async function verifyTurnstile(token: string, ip: string, secret: string): Promise<boolean> {
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = (await res.json()) as { success?: boolean };
  return data.success === true;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const salt = env.IP_HASH_SALT || '';
  const ipHash = ip && salt ? await sha256(salt + ip) : '';

  try {
    // Cross-site request protection: only accept posts from our own pages.
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || new URL(request.url).origin).split(',').map((s) => s.trim());
    if (!origin || !allowed.includes(origin)) {
      securityLog('lead.rejected_origin', { ipHash, origin });
      return respond(request, 403, { ok: false, error: 'This form can only be sent from shivshield.com.' });
    }

    const length = Number(request.headers.get('Content-Length') || '0');
    if (length > MAX_BODY) return respond(request, 413, { ok: false, error: 'The form is too large.' });

    const type = request.headers.get('Content-Type') || '';
    if (!type.startsWith('multipart/form-data') && !type.startsWith('application/x-www-form-urlencoded')) {
      return respond(request, 415, { ok: false, error: 'Unsupported form submission.' });
    }

    if (!env.TURNSTILE_SECRET_KEY || !env.IP_HASH_SALT) {
      securityLog('lead.not_configured', {});
      return respond(request, 503, { ok: false, error: 'The form is not available right now. Please email info@shivshield.com.' });
    }

    const form = await request.formData();

    // Honeypot: bots fill hidden fields. Pretend success so they learn nothing.
    if (clean(form.get('website'), 200)) {
      securityLog('lead.honeypot', { ipHash });
      return respond(request, 200, { ok: true });
    }

    const token = clean(form.get('cf-turnstile-response'), 2048);
    if (!token || !(await verifyTurnstile(token, ip, env.TURNSTILE_SECRET_KEY))) {
      securityLog('lead.turnstile_failed', { ipHash });
      return respond(request, 400, { ok: false, error: 'Please complete the "I am human" check and try again.' });
    }

    const lead = {
      kind: oneOf(clean(form.get('kind'), 20, true), KINDS),
      name: clean(form.get('name'), 100, true),
      email: clean(form.get('email'), 200, true).toLowerCase(),
      phone: clean(form.get('phone'), 20),
      course: oneOf(clean(form.get('course'), 20), COURSES),
      company: clean(form.get('company'), 150),
      service: clean(form.get('service'), 60),
      teamSize: clean(form.get('teamSize'), 6),
      slot: clean(form.get('slot'), 60),
      message: clean(form.get('message'), 2000),
    };
    if (!EMAIL_RE.test(lead.email)) throw new InputError('Please enter a valid email address.');
    if (lead.phone && !PHONE_RE.test(lead.phone)) throw new InputError('Please enter a valid phone number.');
    if (lead.service) oneOf(lead.service, SERVICES);
    if (lead.slot) oneOf(lead.slot, SLOTS);
    if (lead.teamSize && !/^\d{1,5}$/.test(lead.teamSize)) throw new InputError('Team size must be a number.');
    if (lead.kind === 'corporate' && !lead.company) throw new InputError('Please enter your company name.');
    if (clean(form.get('consent'), 5) !== 'yes') throw new InputError('Please tick the consent box so we can reply to you.');

    if (env.DB) {
      const recent = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM leads WHERE ip_hash = ?1 AND created_at > datetime('now', '-1 hour')",
      )
        .bind(ipHash)
        .first<{ n: number }>();
      if (recent && recent.n >= RATE_LIMIT_PER_HOUR) {
        securityLog('lead.rate_limited', { ipHash });
        return respond(request, 429, { ok: false, error: 'Too many requests. Please try again later or email us.' });
      }

      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO leads (kind, name, email, phone, course, company, service, team_size, slot, message, consent_text, ip_hash, user_agent)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`,
        ).bind(
          lead.kind, lead.name, lead.email, lead.phone, lead.course, lead.company, lead.service,
          lead.teamSize, lead.slot, lead.message, 'privacy-policy-2026-10-10', ipHash,
          (request.headers.get('User-Agent') || '').slice(0, 300),
        ),
        // Retention: delete enquiries older than the privacy policy allows.
        env.DB.prepare(`DELETE FROM leads WHERE created_at < datetime('now', '-${LEAD_RETENTION_DAYS} days')`),
      ]);
    }

    if (env.RESEND_API_KEY && env.NOTIFY_EMAIL && env.FROM_EMAIL) {
      const lines = Object.entries(lead).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.FROM_EMAIL,
          to: [env.NOTIFY_EMAIL],
          reply_to: lead.email,
          subject: `New ${lead.kind} enquiry${lead.course ? ` (${lead.course})` : ''}`,
          text: lines.join('\n'),
        }),
      });
      if (!res.ok) securityLog('lead.notify_failed', { status: res.status });
    }

    securityLog('lead.accepted', { ipHash, kind: lead.kind });
    return respond(request, 200, { ok: true });
  } catch (err) {
    if (err instanceof InputError) return respond(request, 400, { ok: false, error: err.message });
    securityLog('lead.error', { ipHash, error: err instanceof Error ? err.message : String(err) });
    return respond(request, 500, { ok: false, error: 'Something went wrong on our side. Please email info@shivshield.com.' });
  }
};

export const onRequest: PagesFunction<Env> = async () =>
  new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });

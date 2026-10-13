// POST /api/lead: demo bookings, waitlist, corporate and contact enquiries.
import type { APIRoute } from 'astro';
import { sendEmail } from '../../lib/email';
import { audit, emailField, field, InputError, json, oneOf, rateLimit, redirect, userAgent, verifyTurnstile, wantsJson } from '../../lib/http';
import { ERRORS } from '../../lib/messages';
import { CONSENT_VERSION } from '../../lib/auth';

export const prerender = false;

const KINDS = ['demo', 'waitlist', 'corporate', 'contact'] as const;
const COURSES = ['', 'idira', 'beyondtrust', 'sailpoint', 'okta', 'entra'] as const;
const SERVICES = ['', 'Team training', 'Implementation', 'Health check or upgrade', 'Managed support', 'Something else'] as const;
const SLOTS = ['', 'Weekday evening (IST)', 'Weekend morning (IST)', 'Weekend evening (IST)', "I'm outside India: suggest a time"] as const;
const PHONE_RE = /^[+0-9 ()-]{7,20}$/;
const MAX_BODY = 16 * 1024;

function respond(request: Request, status: number, error?: string): Response {
  if (wantsJson(request)) return json(error ? { ok: false, error } : { ok: true }, status);
  if (!error) return redirect('/thank-you');
  return new Response(`${error}\n\nPlease go back and try again.`, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

export const POST: APIRoute = async ({ request, url, locals }) => {
  const env = locals.runtime.env;
  try {
    if (Number(request.headers.get('Content-Length') || '0') > MAX_BODY) return respond(request, 413, 'The form is too large.');
    const form = await request.formData();
    // Honeypot: bots fill hidden fields. Pretend success so they learn nothing.
    if (field(form, 'website', 200)) return respond(request, 200);
    if (!(await rateLimit(env.DB, `lead:ip:${locals.ipHash}`, 5, 3600))) return respond(request, 429, ERRORS.rate);
    if (!(await verifyTurnstile(form, request, url, env.TURNSTILE_SECRET_KEY))) return respond(request, 400, ERRORS.captcha);

    const lead = {
      kind: oneOf(field(form, 'kind', 20, true), KINDS),
      name: field(form, 'name', 100, true),
      email: emailField(form),
      phone: field(form, 'phone', 20),
      course: oneOf(field(form, 'course', 20), COURSES),
      company: field(form, 'company', 150),
      service: oneOf(field(form, 'service', 60), SERVICES),
      teamSize: field(form, 'teamSize', 6),
      slot: oneOf(field(form, 'slot', 60), SLOTS),
      message: field(form, 'message', 2000),
    };
    if (lead.phone && !PHONE_RE.test(lead.phone)) throw new InputError('invalid_option');
    if (lead.teamSize && !/^\d{1,5}$/.test(lead.teamSize)) throw new InputError('invalid_option');
    if (lead.kind === 'corporate' && !lead.company) throw new InputError('missing');
    if (field(form, 'consent', 5) !== 'yes') throw new InputError('consent');
    // The courses are for adults only (privacy policy), so every form asks for confirmation.
    if (field(form, 'adult', 5) !== 'yes') throw new InputError('adult');

    // Old enquiries are deleted by lib/housekeeping.ts (LEAD_RETENTION_DAYS), not here.
    await env.DB.prepare(
      `INSERT INTO leads (kind, name, email, phone, course, company, service, team_size, slot, message, consent_text, ip_hash, user_agent)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`,
    ).bind(lead.kind, lead.name, lead.email, lead.phone, lead.course, lead.company, lead.service, lead.teamSize, lead.slot, lead.message, CONSENT_VERSION, locals.ipHash, userAgent(request)).run();
    if (env.NOTIFY_EMAIL) {
      const lines = Object.entries(lead).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
      try {
        await sendEmail(env, { to: env.NOTIFY_EMAIL, subject: `New ${lead.kind} enquiry${lead.course ? ` (${lead.course})` : ''}`, text: lines.join('\n'), replyTo: lead.email }, url.hostname);
      } catch (err) {
        console.error(JSON.stringify({ event: 'lead.notify_failed', error: String(err) }));
      }
    }
    await audit(env.DB, 'lead.accepted', { ipHash: locals.ipHash, detail: { kind: lead.kind } });
    return respond(request, 200);
  } catch (err) {
    if (err instanceof InputError) return respond(request, 400, ERRORS[err.code] ?? ERRORS.server);
    console.error(JSON.stringify({ event: 'lead.error', error: String(err) }));
    return respond(request, 500, ERRORS.server);
  }
};

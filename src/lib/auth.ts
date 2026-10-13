// Accounts, sessions and email one-time codes.
//
// Sign-in is two steps for every account: password (plus Turnstile), then a 6-digit code
// sent to the account's email. A session is only created after both succeed.
import { hmacSha256Hex, randomDigits, randomToken, sha1Hex, sha256Hex, timingSafeEqual } from './crypto';
import { audit, clearCookie, rateLimit, rateLimitRefund, readCookie, setCookie } from './http';
import { site } from '../data/content';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'admin';
}

export const SESSION_COOKIE = 'ss_session';
export const CHALLENGE_COOKIE = 'ss_challenge';
/** Non-secret hint so static pages can show "My account" instead of "Sign in". */
export const HINT_COOKIE = 'ss_signed_in';

const STUDENT_IDLE_SECONDS = 7 * 24 * 3600;
const ADMIN_IDLE_SECONDS = 12 * 3600;
const ABSOLUTE_SECONDS = 30 * 24 * 3600;
const LAST_SEEN_UPDATE_SECONDS = 600;

export const CHALLENGE_TTL_SECONDS = 600;
export const MAX_CODE_ATTEMPTS = 5;
export const MAX_CODE_SENDS = 4;
export const RESEND_GAP_SECONDS = 60;
/** Wrong codes allowed per account and purpose in each window, across all of its challenges. */
export const MAX_CODE_FAILURES = 10;
const CODE_FAILURE_WINDOW_SECONDS = 24 * 3600;

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
/** Follows the "Policies last updated" date, so a policy edit changes the version recorded. */
export const CONSENT_VERSION = `privacy-policy-${site.lastPolicyUpdate}`;

const sqlTime = (d: Date) => d.toISOString().replace('T', ' ').slice(0, 19);
export const sqlNow = () => sqlTime(new Date());
const sqlIn = (seconds: number) => sqlTime(new Date(Date.now() + seconds * 1000));

export function isAdminEmail(env: Env, email: string): boolean {
  return (env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

/** Salted hash of an address for rate-limit keys, so the rate_limits table holds no email addresses. */
export async function emailRateKey(env: Env, email: string): Promise<string> {
  return (await sha256Hex((env.IP_HASH_SALT || '') + email.toLowerCase())).slice(0, 32);
}

/** True while a rateLimit() counter is below its limit. Reads the counter without adding to it. */
export async function underRateLimit(db: D1Database, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare('SELECT count FROM rate_limits WHERE key = ?1 AND window_start = ?2')
    .bind(key, now - (now % windowSeconds))
    .first<{ count: number }>();
  return (row?.count ?? 0) < limit;
}

// Password policy (NIST SP 800-63B style: length, no composition rules, breached-list check)

export type PasswordProblem = 'too_short' | 'too_long' | 'same_as_email' | 'breached';

export async function checkPassword(password: string, email: string): Promise<PasswordProblem | null> {
  if (password.length < PASSWORD_MIN) return 'too_short';
  if (password.length > PASSWORD_MAX) return 'too_long';
  const lower = password.toLowerCase();
  if (lower === email.toLowerCase() || lower === email.split('@')[0].toLowerCase()) return 'same_as_email';
  if (await isBreachedPassword(password)) return 'breached';
  return null;
}

/** Have I Been Pwned k-anonymity lookup: only the first 5 characters of the SHA-1 leave the server. */
async function isBreachedPassword(password: string): Promise<boolean> {
  try {
    const hash = await sha1Hex(password);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'shivshield.com' },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return false;
    const suffix = hash.slice(5);
    for (const line of (await res.text()).split('\n')) {
      const [s, count] = line.trim().split(':');
      if (s === suffix && Number(count) > 0) return true;
    }
    return false;
  } catch {
    return false; // Fail open: the service being down must not block sign-ups.
  }
}

// Sessions ------------------------------------------------------------------------------

export async function createSession(
  env: Env,
  url: URL,
  user: { id: string; role: string },
  meta: { ipHash: string; userAgent: string },
): Promise<string[]> {
  const token = randomToken(32);
  const id = await sha256Hex(token);
  const idle = user.role === 'admin' ? ADMIN_IDLE_SECONDS : STUDENT_IDLE_SECONDS;
  await env.DB.prepare(
    'INSERT INTO sessions (id, user_id, expires_at, ip_hash, user_agent) VALUES (?1, ?2, ?3, ?4, ?5)',
  )
    .bind(id, user.id, sqlIn(idle), meta.ipHash, meta.userAgent)
    .run();
  return [setCookie(url, SESSION_COOKIE, token, idle), setCookie(url, HINT_COOKIE, '1', idle, false)];
}

export async function loadSession(
  env: Env,
  request: Request,
  url: URL,
): Promise<{ user: SessionUser; sessionId: string } | null> {
  const token = readCookie(request, url, SESSION_COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT s.id AS sid, s.created_at, s.last_seen_at, s.expires_at, u.id, u.email, u.name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ?1 AND u.deleted_at IS NULL`,
  )
    .bind(id)
    .first<{ sid: string; created_at: string; last_seen_at: string; expires_at: string; id: string; email: string; name: string; role: 'student' | 'admin' }>();
  if (!row) return null;
  const now = Date.now();
  const expires = Date.parse(row.expires_at + 'Z');
  const created = Date.parse(row.created_at + 'Z');
  if (!(expires > now) || now - created > ABSOLUTE_SECONDS * 1000) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(id).run();
    return null;
  }
  // Admin needs both the stored role and the ADMIN_EMAILS secret, checked on every request, so
  // removing an address from the secret ends admin access at once. The stored role is brought
  // back in line and the account's other sessions end. Adding an address takes effect at the
  // next password sign-in (login.ts), never in a session that already exists.
  const role = row.role === 'admin' && isAdminEmail(env, row.email) ? 'admin' : 'student';
  if (role !== row.role) {
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET role = ?2 WHERE id = ?1').bind(row.id, role),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1 AND id != ?2').bind(row.id, id),
    ]);
    await audit(env.DB, 'auth.admin_role_removed', { userId: row.id });
  }
  // Sliding expiry, written at most every 10 minutes to keep database writes low.
  if (now - Date.parse(row.last_seen_at + 'Z') > LAST_SEEN_UPDATE_SECONDS * 1000) {
    const idle = role === 'admin' ? ADMIN_IDLE_SECONDS : STUDENT_IDLE_SECONDS;
    await env.DB.prepare('UPDATE sessions SET last_seen_at = ?2, expires_at = ?3 WHERE id = ?1')
      .bind(id, sqlNow(), sqlIn(idle))
      .run();
  }
  return { user: { id: row.id, email: row.email, name: row.name, role }, sessionId: id };
}

export async function destroySession(env: Env, url: URL, sessionId: string | null): Promise<string[]> {
  if (sessionId) await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(sessionId).run();
  return [clearCookie(url, SESSION_COOKIE), clearCookie(url, HINT_COOKIE, false)];
}

export async function destroyOtherSessions(env: Env, userId: string, keepSessionId: string | null): Promise<void> {
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1 AND id != ?2').bind(userId, keepSessionId ?? '').run();
}

// Email one-time codes ------------------------------------------------------------------

async function codeHash(env: Env, challengeId: string, code: string): Promise<string> {
  return hmacSha256Hex(env.AUTH_SECRET, `${challengeId}:${code}`);
}

/**
 * Prepares a challenge: the cookie to set, the code to email and save(), which writes it. A caller
 * that must answer before any database write (so known and unknown emails look the same) runs
 * save() after the response.
 */
export async function prepareChallenge(
  env: Env,
  url: URL,
  userId: string,
  purpose: 'login' | 'reset',
  nextPath: string | null,
): Promise<{ cookie: string; code: string; save: () => Promise<unknown> }> {
  const token = randomToken(32);
  const id = await sha256Hex(token);
  const code = randomDigits(6);
  const hash = await codeHash(env, id, code);
  const expiresAt = sqlIn(CHALLENGE_TTL_SECONDS);
  // Only one open challenge per account and purpose.
  const save = () =>
    env.DB.batch([
      env.DB.prepare('DELETE FROM challenges WHERE user_id = ?1 AND purpose = ?2').bind(userId, purpose),
      env.DB.prepare(
        'INSERT INTO challenges (id, user_id, purpose, code_hash, expires_at, next_path) VALUES (?1, ?2, ?3, ?4, ?5, ?6)',
      ).bind(id, userId, purpose, hash, expiresAt, nextPath),
    ]);
  return { cookie: setCookie(url, CHALLENGE_COOKIE, token, CHALLENGE_TTL_SECONDS), code, save };
}

/** Creates a challenge and returns the cookie to set plus the code to email. */
export async function createChallenge(
  env: Env,
  url: URL,
  userId: string,
  purpose: 'login' | 'reset',
  nextPath: string | null,
): Promise<{ cookie: string; code: string }> {
  const { cookie, code, save } = await prepareChallenge(env, url, userId, purpose, nextPath);
  await save();
  return { cookie, code };
}

/** A cookie for a challenge that does not exist, so unknown emails look identical to known ones. */
export function decoyChallengeCookie(url: URL): string {
  return setCookie(url, CHALLENGE_COOKIE, randomToken(32), CHALLENGE_TTL_SECONDS);
}

export function clearChallengeCookie(url: URL): string {
  return clearCookie(url, CHALLENGE_COOKIE);
}

interface ChallengeRow {
  id: string;
  user_id: string;
  purpose: 'login' | 'reset';
  code_hash: string;
  attempts: number;
  sends: number;
  last_sent_at: string;
  expires_at: string;
  next_path: string | null;
  email: string;
  name: string;
  role: 'student' | 'admin';
}

export async function findChallenge(env: Env, request: Request, url: URL, purpose: 'login' | 'reset'): Promise<ChallengeRow | null> {
  const token = readCookie(request, url, CHALLENGE_COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT c.*, u.email, u.name, u.role FROM challenges c JOIN users u ON u.id = c.user_id
      WHERE c.id = ?1 AND c.purpose = ?2 AND c.consumed_at IS NULL AND u.deleted_at IS NULL`,
  )
    .bind(id, purpose)
    .first<ChallengeRow>();
  if (!row || !(Date.parse(row.expires_at + 'Z') > Date.now())) return null;
  return row;
}

/** 'locked' means the account has had too many wrong codes for this purpose recently. */
export type CodeResult = 'ok' | 'wrong' | 'expired' | 'locked';

/** Marks a challenge used. Returns false if it was already used, so only one request can win. */
export async function consumeChallenge(env: Env, challengeId: string): Promise<boolean> {
  const consumed = await env.DB.prepare(
    'UPDATE challenges SET consumed_at = ?2 WHERE id = ?1 AND consumed_at IS NULL RETURNING id',
  )
    .bind(challengeId, sqlNow())
    .first();
  return !!consumed;
}

/**
 * Checks a code. A challenge allows MAX_CODE_ATTEMPTS guesses in all (a resend does not add any)
 * and is closed once they are used. Each account also allows MAX_CODE_FAILURES wrong codes a day
 * per purpose across all its challenges, so new challenges do not bring new guesses. Both are
 * counted before the comparison so parallel guesses cannot exceed them; a right code is then
 * taken back off the account's count. With consume = false a right code leaves the challenge
 * open, and the caller calls consumeChallenge once the rest of the request is accepted.
 */
export async function checkCode(env: Env, challenge: ChallengeRow, code: string, consume = true): Promise<CodeResult> {
  const updated = await env.DB.prepare(
    'UPDATE challenges SET attempts = attempts + 1 WHERE id = ?1 AND attempts < ?2 AND consumed_at IS NULL RETURNING attempts',
  )
    .bind(challenge.id, MAX_CODE_ATTEMPTS)
    .first<{ attempts: number }>();
  if (!updated) {
    await consumeChallenge(env, challenge.id);
    return 'expired';
  }
  const failureKey = `codefail:${challenge.purpose}:${challenge.user_id}`;
  if (!(await rateLimit(env.DB, failureKey, MAX_CODE_FAILURES, CODE_FAILURE_WINDOW_SECONDS))) return 'locked';
  const ok = /^\d{6}$/.test(code) && timingSafeEqual(await codeHash(env, challenge.id, code), challenge.code_hash);
  if (!ok) {
    if (updated.attempts < MAX_CODE_ATTEMPTS) return 'wrong';
    await consumeChallenge(env, challenge.id);
    return 'expired';
  }
  await rateLimitRefund(env.DB, failureKey, CODE_FAILURE_WINDOW_SECONDS);
  if (!consume) return 'ok';
  return (await consumeChallenge(env, challenge.id)) ? 'ok' : 'expired';
}

/**
 * Issues a fresh code for an open challenge, respecting the resend gap and send limit. The new
 * code shares the challenge's remaining guesses; it does not bring new ones.
 */
export async function resendCode(env: Env, challenge: ChallengeRow): Promise<string | null> {
  if (challenge.sends >= MAX_CODE_SENDS || challenge.attempts >= MAX_CODE_ATTEMPTS) return null;
  if (Date.now() - Date.parse(challenge.last_sent_at + 'Z') < RESEND_GAP_SECONDS * 1000) return null;
  const code = randomDigits(6);
  const updated = await env.DB.prepare(
    `UPDATE challenges SET code_hash = ?2, sends = sends + 1, last_sent_at = ?3, expires_at = ?4
      WHERE id = ?1 AND sends = ?5 AND attempts < ?6 AND consumed_at IS NULL RETURNING id`,
  )
    .bind(challenge.id, await codeHash(env, challenge.id, code), sqlNow(), sqlIn(CHALLENGE_TTL_SECONDS), challenge.sends, MAX_CODE_ATTEMPTS)
    .first();
  return updated ? code : null;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}${'•'.repeat(Math.max(2, Math.min(6, local.length - visible.length)))}@${domain}`;
}

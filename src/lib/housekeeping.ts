// Retention: deletes personal data once the privacy policy says it is no longer kept.
//
// Pages Functions cannot run on a schedule, so the middleware calls housekeeping() after each
// server-rendered response. It does the work at most about once an hour, and a failure here is
// logged and never affects the visitor's request.

const DAY_MS = 24 * 3600 * 1000;

/** Privacy policy: enquiries are deleted 12 months after our last contact, at the latest. */
export const LEAD_RETENTION_DAYS = 365;
/** Privacy policy and CERT-In: security logs are kept for 180 days. */
export const AUDIT_RETENTION_DAYS = 180;
/** Privacy policy: a session never lasts more than 30 days. */
const SESSION_MAX_DAYS = 30;
/** Privacy policy: course access records are kept 3 years after access ends. */
const ACCESS_RECORD_YEARS = 3;
/** Accounts whose email address is never confirmed are removed after this long. */
export const UNVERIFIED_ACCOUNT_DAYS = 2;
/** The longest rate-limit window in use (wrong-code counter, one day). Raise it if a longer one is added. */
const RATE_LIMIT_MAX_WINDOW_SECONDS = 86_400;

/** A rate_limits row per hour is the lock, so only one request in each hour does the work. */
const LOCK_KEY = 'housekeeping';
const LOCK_WINDOW_SECONDS = 3600;
/** How long one Worker instance waits before it asks the database for the lock again. */
const CHECK_GAP_MS = 5 * 60 * 1000;
let nextCheck = 0;

const sqlTime = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);

/** Deletes everything past its retention period, in one transaction. */
export async function purgeExpired(db: D1Database, now = Date.now()): Promise<void> {
  const accessEnded = new Date(now);
  accessEnded.setUTCFullYear(accessEnded.getUTCFullYear() - ACCESS_RECORD_YEARS);
  // Accounts never confirmed by email (the address may not belong to whoever registered it).
  // Orders must be kept for tax law, so an account that has one is left alone, and so is one
  // given course access in the Studio.
  const unverified = `SELECT id FROM users WHERE email_verified_at IS NULL AND created_at < ?1
    AND NOT EXISTS (SELECT 1 FROM orders WHERE orders.user_id = users.id)
    AND NOT EXISTS (SELECT 1 FROM enrollments WHERE enrollments.user_id = users.id AND enrollments.revoked_at IS NULL)`;
  const unverifiedBefore = sqlTime(now - UNVERIFIED_ACCOUNT_DAYS * DAY_MS);
  await db.batch([
    db.prepare('DELETE FROM audit_log WHERE at < ?1').bind(sqlTime(now - AUDIT_RETENTION_DAYS * DAY_MS)),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?1 OR created_at < ?2').bind(sqlTime(now), sqlTime(now - SESSION_MAX_DAYS * DAY_MS)),
    // A code stops working after 10 minutes, and the policy keeps sign-in codes no longer.
    db.prepare('DELETE FROM challenges WHERE expires_at < ?1').bind(sqlTime(now)),
    db.prepare('DELETE FROM rate_limits WHERE window_start < ?1').bind(Math.floor(now / 1000) - RATE_LIMIT_MAX_WINDOW_SECONDS),
    db.prepare('DELETE FROM enrollments WHERE revoked_at < ?1').bind(sqlTime(accessEnded.getTime())),
    db.prepare('DELETE FROM leads WHERE created_at < ?1').bind(sqlTime(now - LEAD_RETENTION_DAYS * DAY_MS)),
    ...['sessions', 'challenges', 'progress', 'enrollments'].map((table) =>
      db.prepare(`DELETE FROM ${table} WHERE user_id IN (${unverified})`).bind(unverifiedBefore),
    ),
    db.prepare(`DELETE FROM users WHERE id IN (${unverified})`).bind(unverifiedBefore),
  ]);
}

/**
 * Runs purgeExpired() if no other request has in the current hour. Each Worker instance checks
 * the database at most every few minutes, so most requests cost nothing. Never throws.
 */
export async function housekeeping(db: D1Database, now = Date.now()): Promise<boolean> {
  if (now < nextCheck) return false;
  nextCheck = now + CHECK_GAP_MS;
  try {
    const seconds = Math.floor(now / 1000);
    const claimed = await db
      .prepare(
        `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
         ON CONFLICT (key, window_start) DO NOTHING RETURNING count`,
      )
      .bind(LOCK_KEY, seconds - (seconds % LOCK_WINDOW_SECONDS))
      .first();
    if (!claimed) return false;
    await purgeExpired(db, now);
    console.log(JSON.stringify({ event: 'housekeeping.done' }));
    return true;
  } catch (err) {
    console.error(JSON.stringify({ event: 'housekeeping.failed', error: String(err) }));
    return false;
  }
}

// Retention clean-up against the real schema, using Node's built-in SQLite as a stand-in for D1.
// Skipped on Node versions without node:sqlite.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { housekeeping, purgeExpired } from '../src/lib/housekeeping';

const sqlite = await import('node:sqlite').catch(() => null);

type Row = Record<string, unknown>;

function fakeD1() {
  const db = new sqlite!.DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  const plain = (r: unknown) => (r ? { ...(r as Row) } : null);
  class Stmt {
    constructor(readonly sql: string, readonly args: unknown[] = []) {}
    bind(...args: unknown[]) {
      return new Stmt(this.sql, args);
    }
    async first() {
      return plain(db.prepare(this.sql).get(...(this.args as never[])));
    }
    async run() {
      db.prepare(this.sql).run(...(this.args as never[]));
      return { success: true };
    }
    async all() {
      return { results: db.prepare(this.sql).all(...(this.args as never[])).map(plain) };
    }
  }
  return {
    prepare: (sql: string) => new Stmt(sql),
    async batch(stmts: Stmt[]) {
      db.exec('BEGIN');
      try {
        const out = stmts.map((s) => ({ results: db.prepare(s.sql).all(...(s.args as never[])).map(plain) }));
        db.exec('COMMIT');
        return out;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    run: (sql: string, ...args: unknown[]) => db.prepare(sql).run(...(args as never[])),
    ids: (sql: string) => db.prepare(sql).all().map((r) => String(Object.values(r as Row)[0])),
  };
}

const NOW = Date.UTC(2026, 9, 13, 12, 0, 0);
const DAY = 24 * 3600 * 1000;
/** A stored timestamp the given number of days before NOW (negative for the future). */
const ago = (days: number) => new Date(NOW - days * DAY).toISOString().replace('T', ' ').slice(0, 19);

beforeAll(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe.skipIf(!sqlite)('retention purge', () => {
  function seeded() {
    const db = fakeD1();
    const user = (id: string, createdDaysAgo: number, verified: boolean) =>
      db.run(
        "INSERT INTO users (id, email, name, password_hash, consent_version, created_at, email_verified_at) VALUES (?1, ?2, 'T', 'x', '', ?3, ?4)",
        id, `${id}@example.com`, ago(createdDaysAgo), verified ? ago(createdDaysAgo) : null,
      );
    user('active', 400, true);
    user('fresh-unverified', 1, false);
    user('old-unverified', 3, false);
    user('old-unverified-paid', 3, false);
    user('old-unverified-granted', 3, false);

    db.run("INSERT INTO audit_log (at, event) VALUES (?1, 'old'), (?2, 'recent')", ago(181), ago(179));
    db.run(
      `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES
        ('expired', 'active', ?1, ?2), ('too-old', 'active', ?3, ?4), ('live', 'active', ?1, ?4), ('unverified', 'old-unverified', ?1, ?4)`,
      ago(2), ago(1), ago(31), ago(-1),
    );
    db.run(
      `INSERT INTO challenges (id, user_id, purpose, code_hash, expires_at) VALUES
        ('expired', 'active', 'login', 'h', ?1), ('open', 'active', 'reset', 'h', ?2), ('unverified', 'old-unverified', 'login', 'h', ?2)`,
      ago(0.001), ago(-0.005),
    );
    const nowSeconds = Math.floor(NOW / 1000);
    db.run(
      "INSERT INTO rate_limits (key, window_start, count) VALUES ('old', ?1, 1), ('day', ?2, 1)",
      nowSeconds - 86_400 - 1, nowSeconds - 3600,
    );
    db.run(
      `INSERT INTO enrollments (user_id, platform, kind, revoked_at) VALUES
        ('active', 'okta', 'selfpaced', ?1), ('active', 'entra', 'selfpaced', ?2), ('active', 'idira', 'live', NULL), ('old-unverified', 'idira', 'selfpaced', ?3),
        ('old-unverified-granted', 'okta', 'selfpaced', NULL)`,
      ago(3 * 365 + 2), ago(3 * 365 - 2), ago(1),
    );
    db.run("INSERT INTO progress (user_id, platform, module) VALUES ('old-unverified', 'idira', 1), ('active', 'idira', 1)");
    db.run(
      "INSERT INTO leads (kind, name, email, consent_text, created_at) VALUES ('contact', 'Old', 'o@example.com', 'v', ?1), ('contact', 'New', 'n@example.com', 'v', ?2)",
      ago(366), ago(364),
    );
    db.run(
      "INSERT INTO orders (id, user_id, product, platform, kind, currency, amount, provider) VALUES ('o1', 'old-unverified-paid', 'selfpaced-idira', 'idira', 'selfpaced', 'INR', 100, 'manual')",
    );
    return db;
  }

  it('deletes what the privacy policy no longer allows and keeps the rest', async () => {
    const db = seeded();
    await purgeExpired(db as unknown as D1Database, NOW);
    expect(db.ids('SELECT event FROM audit_log')).toEqual(['recent']);
    expect(db.ids('SELECT id FROM sessions')).toEqual(['live']);
    expect(db.ids('SELECT id FROM challenges')).toEqual(['open']);
    expect(db.ids('SELECT key FROM rate_limits')).toEqual(['day']);
    expect(db.ids("SELECT platform FROM enrollments WHERE user_id = 'active' ORDER BY platform")).toEqual(['entra', 'idira']);
    expect(db.ids('SELECT name FROM leads')).toEqual(['New']);
  });

  it('removes accounts never confirmed within 2 days, with everything linked to them, unless they have an order or course access', async () => {
    const db = seeded();
    await purgeExpired(db as unknown as D1Database, NOW);
    expect(db.ids('SELECT id FROM users ORDER BY id')).toEqual(['active', 'fresh-unverified', 'old-unverified-granted', 'old-unverified-paid']);
    for (const table of ['sessions', 'challenges', 'enrollments', 'progress']) {
      expect(db.ids(`SELECT COUNT(*) FROM ${table} WHERE user_id = 'old-unverified'`)).toEqual(['0']);
    }
    expect(db.ids('SELECT id FROM orders')).toEqual(['o1']);
  });
});

describe.skipIf(!sqlite)('housekeeping schedule', () => {
  it('runs at most once an hour and never throws', async () => {
    const db = fakeD1() as unknown as D1Database;
    const hour = Date.UTC(2030, 0, 1, 10, 0, 0);
    const min = 60 * 1000;
    expect(await housekeeping(db, hour)).toBe(true);
    // Same Worker instance a minute later: no database call at all.
    const broken = { prepare: () => { throw new Error('should not be called'); } } as unknown as D1Database;
    expect(await housekeeping(broken, hour + min)).toBe(false);
    // Another check later in the same hour finds the lock already taken.
    expect(await housekeeping(db, hour + 10 * min)).toBe(false);
    expect(await housekeeping(db, hour + 61 * min)).toBe(true);
    // A database failure is logged, not thrown.
    expect(await housekeeping(broken, hour + 200 * min)).toBe(false);
    expect(console.error).toHaveBeenCalled();
  });
});

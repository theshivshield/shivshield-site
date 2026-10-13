// Sign-in codes, sessions and admin checks against the real schema, using Node's built-in
// SQLite as a stand-in for D1. Skipped on Node versions without node:sqlite.
import { readFileSync } from 'node:fs';
import type { APIContext } from 'astro';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  checkCode,
  consumeChallenge,
  createChallenge,
  createSession,
  findChallenge,
  loadSession,
  resendCode,
  underRateLimit,
  MAX_CODE_ATTEMPTS,
  MAX_CODE_FAILURES,
} from '../src/lib/auth';
import { rateLimit } from '../src/lib/http';
import { requireAdmin } from '../src/lib/studio';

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
    get: (sql: string, ...args: unknown[]) => plain(db.prepare(sql).get(...(args as never[]))),
    exec: (sql: string) => db.exec(sql),
  };
}

const url = new URL('http://localhost/api/auth/verify');
const cookieValue = (setCookie: string) => setCookie.split(';')[0].split('=')[1];
const withCookie = (name: string, value: string) => new Request(url, { headers: { Cookie: `${name}=${value}` } });

function setup(adminEmails = 'admin@example.com') {
  const db = fakeD1();
  const env = { DB: db, AUTH_SECRET: 'test-secret', IP_HASH_SALT: 'salt', ADMIN_EMAILS: adminEmails } as unknown as Env;
  const addUser = (id: string, email: string, role = 'student') =>
    db.exec(`INSERT INTO users (id, email, name, password_hash, role, consent_version) VALUES ('${id}', '${email}', 'Test', 'x', '${role}', '')`);
  return { db, env, addUser };
}

async function openChallenge(env: Env, userId: string, purpose: 'login' | 'reset') {
  const { cookie, code } = await createChallenge(env, url, userId, purpose, '/account');
  const request = withCookie('ss_challenge', cookieValue(cookie));
  return { code, wrong: code === '000000' ? '111111' : '000000', find: () => findChallenge(env, request, url, purpose) };
}

beforeAll(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

describe.skipIf(!sqlite)('email codes', () => {
  it('keeps one guess budget per challenge, even after a resend, and closes it when used up', async () => {
    const { db, env, addUser } = setup();
    addUser('u1', 'one@example.com');
    const c = await openChallenge(env, 'u1', 'login');
    for (let i = 1; i < MAX_CODE_ATTEMPTS; i++) expect(await checkCode(env, (await c.find())!, c.wrong)).toBe('wrong');

    db.exec("UPDATE challenges SET last_sent_at = datetime('now', '-120 seconds')");
    const fresh = await resendCode(env, (await c.find())!);
    expect(fresh).toMatch(/^\d{6}$/);
    expect(db.get('SELECT attempts FROM challenges')).toEqual({ attempts: MAX_CODE_ATTEMPTS - 1 });

    const last = (await c.find())!;
    expect(await checkCode(env, last, fresh === '000000' ? '111111' : '000000')).toBe('expired');
    expect(db.get('SELECT consumed_at IS NOT NULL AS closed FROM challenges')).toEqual({ closed: 1 });
    expect(await c.find()).toBeNull();
    expect(await resendCode(env, last)).toBeNull();
    expect(await checkCode(env, last, fresh!)).toBe('expired');
  });

  it('caps wrong codes per account across challenges, separately for each purpose', async () => {
    const { env, addUser } = setup();
    addUser('u2', 'two@example.com');
    let failures = 0;
    while (failures < MAX_CODE_FAILURES) {
      const c = await openChallenge(env, 'u2', 'reset');
      for (let i = 0; i < MAX_CODE_ATTEMPTS && failures < MAX_CODE_FAILURES; i++, failures++) {
        expect(['wrong', 'expired']).toContain(await checkCode(env, (await c.find())!, c.wrong));
      }
    }
    const reset = await openChallenge(env, 'u2', 'reset');
    expect(await checkCode(env, (await reset.find())!, reset.code)).toBe('locked');

    const login = await openChallenge(env, 'u2', 'login');
    expect(await checkCode(env, (await login.find())!, login.code)).toBe('ok');
  });

  it('does not count right codes against the account', async () => {
    const { db, env, addUser } = setup();
    addUser('u3', 'three@example.com');
    const c = await openChallenge(env, 'u3', 'login');
    expect(await checkCode(env, (await c.find())!, c.wrong)).toBe('wrong');
    expect(await checkCode(env, (await c.find())!, c.code)).toBe('ok');
    expect(db.get("SELECT count FROM rate_limits WHERE key = 'codefail:login:u3'")).toEqual({ count: 1 });
  });

  it('can leave a right code open until the caller consumes it', async () => {
    const { env, addUser } = setup();
    addUser('u4', 'four@example.com');
    const c = await openChallenge(env, 'u4', 'reset');
    expect(await checkCode(env, (await c.find())!, c.code, false)).toBe('ok');
    const open = await c.find();
    expect(open).not.toBeNull();
    expect(await consumeChallenge(env, open!.id)).toBe(true);
    expect(await consumeChallenge(env, open!.id)).toBe(false);
    expect(await c.find()).toBeNull();
  });
});

describe.skipIf(!sqlite)('rate-limit counters', () => {
  it('reads a counter without adding to it', async () => {
    const { db, env } = setup();
    await rateLimit(env.DB, 'k', 2, 900);
    await rateLimit(env.DB, 'k', 2, 900);
    expect(await underRateLimit(env.DB, 'k', 2, 900)).toBe(false);
    expect(await underRateLimit(env.DB, 'k', 3, 900)).toBe(true);
    expect(await underRateLimit(env.DB, 'other', 1, 900)).toBe(true);
    expect(db.get("SELECT count FROM rate_limits WHERE key = 'k'")).toEqual({ count: 2 });
  });
});

describe.skipIf(!sqlite)('admin role follows ADMIN_EMAILS', () => {
  async function adminWithTwoSessions(adminEmails: string) {
    const s = setup(adminEmails);
    s.addUser('a1', 'admin@example.com', 'admin');
    const meta = { ipHash: '', userAgent: 'test' };
    const first = cookieValue((await createSession(s.env, url, { id: 'a1', role: 'admin' }, meta))[0]);
    await createSession(s.env, url, { id: 'a1', role: 'admin' }, meta);
    const load = () => loadSession(s.env, withCookie('ss_session', first), url);
    return { ...s, load };
  }

  it('keeps admin while the address is listed', async () => {
    const { db, load } = await adminWithTwoSessions('owner@example.com, admin@example.com');
    expect((await load())?.user.role).toBe('admin');
    expect(db.get('SELECT COUNT(*) AS n FROM sessions')).toEqual({ n: 2 });
  });

  it('removes admin at once when the address is taken out, and ends the other sessions', async () => {
    const { db, load } = await adminWithTwoSessions('owner@example.com');
    expect((await load())?.user.role).toBe('student');
    expect(db.get("SELECT role FROM users WHERE id = 'a1'")).toEqual({ role: 'student' });
    expect(db.get('SELECT COUNT(*) AS n FROM sessions')).toEqual({ n: 1 });
    expect((await load())?.user.role).toBe('student');
  });

  it('does not promote an existing session when an address is added', async () => {
    const { env, addUser } = setup('new-admin@example.com');
    addUser('s1', 'new-admin@example.com');
    const token = cookieValue((await createSession(env, url, { id: 's1', role: 'student' }, { ipHash: '', userAgent: 'test' }))[0]);
    expect((await loadSession(env, withCookie('ss_session', token), url))?.user.role).toBe('student');
  });

  it('refuses studio routes unless the address is still listed', () => {
    const context = (adminEmails: string) =>
      ({
        locals: { user: { id: 'a1', email: 'admin@example.com', name: 'A', role: 'admin' }, runtime: { env: { ADMIN_EMAILS: adminEmails } } },
      }) as unknown as APIContext;
    expect(requireAdmin(context('admin@example.com')).id).toBe('a1');
    expect(() => requireAdmin(context('owner@example.com'))).toThrow('forbidden');
  });
});

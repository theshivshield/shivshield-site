-- ShivShield database (Cloudflare D1). Apply with:
--   npx wrangler d1 execute shivshield --remote --file=db/schema.sql
-- Every statement is idempotent so the file can be re-applied safely.

-- Enquiries from the website forms.
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  kind TEXT NOT NULL CHECK (kind IN ('demo', 'waitlist', 'corporate', 'contact')),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  course TEXT,
  company TEXT,
  service TEXT,
  team_size TEXT,
  slot TEXT,
  message TEXT,
  consent_text TEXT NOT NULL,   -- which privacy policy version the person agreed to
  ip_hash TEXT,                 -- salted SHA-256 of the IP address, never the IP itself
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS leads_ip_time ON leads (ip_hash, created_at);
CREATE INDEX IF NOT EXISTS leads_created ON leads (created_at);

-- Student and admin accounts. One login for everyone; admins are listed in the ADMIN_EMAILS secret.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,          -- pbkdf2-sha256 with per-user salt and server pepper
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  email_verified_at TEXT,
  consent_version TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  password_changed_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
-- Accounts never confirmed by email are deleted after 2 days (src/lib/housekeeping.ts).
CREATE INDEX IF NOT EXISTS users_unverified ON users (created_at) WHERE email_verified_at IS NULL;

-- Signed-in sessions. Only a SHA-256 hash of the cookie token is stored.
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS sessions_created ON sessions (created_at);

-- One-time email codes for sign-in MFA and password reset.
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,                  -- SHA-256 of the random challenge cookie value
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'reset')),
  code_hash TEXT NOT NULL,              -- HMAC of the 6-digit code; the code itself is never stored
  attempts INTEGER NOT NULL DEFAULT 0,
  sends INTEGER NOT NULL DEFAULT 1,
  last_sent_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  next_path TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS challenges_user ON challenges (user_id);
CREATE INDEX IF NOT EXISTS challenges_expires ON challenges (expires_at);

-- Fixed-window rate limit counters.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window_start)
);

-- Security and business audit trail (sign-ins, payments, downloads, admin actions).
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  user_id TEXT,
  event TEXT NOT NULL,
  ip_hash TEXT,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS audit_at ON audit_log (at);
CREATE INDEX IF NOT EXISTS audit_user ON audit_log (user_id, at);

-- Orders. Amounts are in minor units (paise or cents). Card details never reach this system.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  product TEXT NOT NULL,                -- e.g. selfpaced-idira, live-idira
  platform TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('selfpaced', 'live')),
  currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'stripe', 'manual')),
  provider_order_id TEXT,
  provider_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'failed', 'refunded')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT,
  refunded_at TEXT
);
CREATE INDEX IF NOT EXISTS orders_user ON orders (user_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS orders_provider_order ON orders (provider, provider_order_id);

-- Webhook events already processed, so a retried event is never applied twice.
CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  type TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Payments the provider refunded or charged back before they were confirmed here. A late
-- confirmation of one of these is refused; another payment on the same order can still complete it.
CREATE TABLE IF NOT EXISTS reversed_payments (
  provider TEXT NOT NULL,
  payment_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (provider, payment_id)
);

-- Course access. A live-batch enrolment also includes the self-paced material.
CREATE TABLE IF NOT EXISTS enrollments (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('selfpaced', 'live')),
  order_id TEXT,
  granted_by TEXT,                      -- admin user id for manual grants
  granted_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT,
  PRIMARY KEY (user_id, platform, kind)
);

-- Uploaded course media. Documents live in R2; videos live in Cloudflare Stream.
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  module INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('video', 'document')),
  title TEXT NOT NULL,
  filename TEXT,
  r2_key TEXT,
  stream_uid TEXT,
  mime TEXT,
  size INTEGER,
  duration_seconds INTEGER,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('uploading', 'processing', 'ready', 'failed')),
  sort INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS assets_module ON assets (platform, module, kind, sort);

-- Learning progress per module.
CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  module INTEGER NOT NULL,
  lesson_done_at TEXT,
  lab_done_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, platform, module)
);

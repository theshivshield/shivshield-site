-- Enquiries from the website forms (Cloudflare D1).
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

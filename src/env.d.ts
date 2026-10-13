/// <reference types="astro/client" />

interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  ASSETS: Fetcher;
  // Secrets (Cloudflare Pages > Settings > Variables and secrets)
  AUTH_SECRET: string; // 32+ random bytes; signs email codes
  PASSWORD_PEPPER: string; // 32+ random bytes; mixed into every password hash
  IP_HASH_SALT: string;
  TURNSTILE_SECRET_KEY: string;
  ADMIN_EMAILS?: string; // comma-separated
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string; // e.g. "ShivShield <no-reply@shivshield.com>"
  NOTIFY_EMAIL?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** "true" only on a Preview environment with its own D1 database: allows test-mode payment keys. */
  PAYMENTS_TEST_MODE?: string;
  STREAM_ACCOUNT_ID?: string;
  STREAM_API_TOKEN?: string;
  STREAM_CUSTOMER_CODE?: string; // the "customer-xxxx" subdomain code
  STREAM_SIGNING_KEY_ID?: string;
  STREAM_SIGNING_JWK?: string; // base64 JWK from the Stream signing keys API
  DEV_LOG_EMAILS?: string; // "true" only for local development: print emails instead of sending
}

type Runtime = import('@astrojs/cloudflare').Runtime<Env>;

declare namespace App {
  interface Locals extends Runtime {
    user: import('./lib/auth').SessionUser | null;
    sessionId: string | null;
    ipHash: string;
  }
}

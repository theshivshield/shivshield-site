# shivshield.com

The ShivShield website and learning portal: an identity security academy for Idira (formerly CyberArk), SailPoint, Okta, BeyondTrust and Microsoft Entra ID.

## How it works

| Part | What | Where |
|---|---|---|
| Public pages | Astro, pre-built to static HTML: courses, batches, articles, free resources | `src/pages`, `src/components`, `src/layouts` |
| Learning portal | Server-rendered pages on Cloudflare Pages: sign-in, account, course player, checkout, studio | `src/pages/login*`, `account`, `learn`, `checkout`, `studio` |
| Server routes | Sign-in with email codes, payments, uploads, downloads, progress, enquiries | `src/pages/api`, shared code in `src/lib` |
| Editable content | Courses, batches, trainer, articles, resources, module notes and labs | `src/content` (JSON and Markdown), validated in `src/data/content.ts` and `src/content.config.ts` |
| Content editor | Sveltia CMS at `/admin`; each save is a GitHub commit and triggers a rebuild | `public/admin` |
| Course media | Videos in Cloudflare Stream (signed links); documents in a private R2 bucket | uploaded in the Studio at `/studio` |
| Database | Cloudflare D1: accounts, sessions, orders, enrolments, progress, enquiries, audit log | `db/schema.sql` |
| Security headers | Static pages: `public/_headers`. Server pages: `src/middleware.ts` (per-route CSP) | |
| Old URL redirects | 301s from the GoDaddy site and the old blog | `public/_redirects` |

A bad content edit (missing field, wrong price type, module hours that don't add up to the course hours) fails the build, so the live site keeps the last good version.

### Accounts and sign-in

- One account per student for courses, labs, downloads and receipts.
- Sign-in is always two steps: password plus a Cloudflare Turnstile check, then a 6-digit code sent by email. A code lasts 10 minutes. Each sign-in allows 5 wrong codes in total (a resend brings a new code but no new tries) and at most 4 sends, and each account allows 10 wrong codes a day for sign-in and, separately, for password reset.
- Limits per account are only counted after the bot check (sign-in counts wrong passwords only), so nobody can lock an account without solving a Turnstile check each time. Rate-limit keys store a salted hash of the address, not the address. Changing `IP_HASH_SALT` resets those counters.
- Sign-in, password reset and resend answer the same way whether or not an account exists.
- Passwords: at least 12 characters, checked against the Have I Been Pwned breach list (k-anonymity: only 5 hash characters leave the server), stored as PBKDF2-SHA256 with a per-user salt and a server-side pepper.
- Sessions: random tokens stored only as SHA-256 hashes, `__Host-` HttpOnly SameSite cookies, 7 days idle for students and 12 hours for admins, 30 days maximum. Password changes and resets sign out other devices and cancel any sign-in code already sent.
- Admins are the emails listed in the `ADMIN_EMAILS` secret. They see the Studio instead of the student dashboard. Removing an address ends admin access on that person's next request and signs them out of their other devices; adding one takes effect at their next sign-in.
- Students can download their data (account, orders, progress, enquiries and account activity) and delete their account themselves (DPDP Act and GDPR rights).
- Consent is recorded when the person confirms the address with an emailed code (at the first sign-in, or on a password reset, which asks for it again), against the current "Policies last updated" date. Sign-up and enquiry forms ask people to confirm they are 18 or older.
- Old data is deleted automatically by `src/lib/housekeeping.ts`, which the middleware runs at most once an hour: security log after 180 days, sessions after 30 days, expired sign-in codes, enquiries after 12 months, access records 3 years after access ends, and accounts never confirmed within 2 days (unless they have an order or course access).

### Self-paced courses

Every module has four parts: a video (Cloudflare Stream), learning notes and a practice lab (Markdown in `src/content/lessons/<course>/<NN>.md` and `src/content/labs/<course>/<NN>.md`), and downloads (R2). Module 1 of every course is free for any signed-in student. Buying a self-paced or live course unlocks every module of that course.

Video links are signed, expire after 4 hours, work only in the country the viewer was in when the page loaded (a student who switches VPN must reload), and play only on shivshield.com. Each video shows the student's email as a moving watermark.

Images added to module notes and labs in the editor are saved next to the module file and published only under hashed `/_astro/` addresses. Anything in `public/images` is public to anyone, so never put paid material there.

### Payments

- India: Razorpay (UPI, cards, netbanking, EMI). The order and amount are created on the server; the browser opens Razorpay's window; the signed result is verified on the server, and a webhook confirms it again.
- Everywhere else: Stripe Checkout (hosted page). Access is granted only by the signed webhook.
- Prices always come from `src/content/platforms/*.json`. Paid amount and currency are checked against the order before access is granted, in the same database transaction that grants it.
- A full refund or a lost chargeback removes access, unless another paid order for the same course remains. Partial refunds are only recorded in the audit log. A refund reported before the payment is confirmed stops that payment from granting access later.
- Test-mode keys (`rzp_test_`, `sk_test_`) only work on localhost, or where `PAYMENTS_TEST_MODE=true`. Set that only on a Preview environment that has its own D1 database: Pages previews and the `*.pages.dev` address otherwise share the live database, so a test payment there would grant real access.
- Card details never reach ShivShield (PCI DSS SAQ A).

## Local development

```sh
npm install
npm run build
npx wrangler d1 execute shivshield-db --local --file=db/schema.sql
cp .dev.vars.example .dev.vars
npx wrangler pages dev dist           # http://127.0.0.1:8788, full site with server routes
npm test                              # unit tests (passwords, signatures, uploads)
python3 tests/e2e_local.py http://127.0.0.1:8788 wrangler.log   # end-to-end checks
```

For the end-to-end checks, run `wrangler pages dev` with its output saved to `wrangler.log`. With `DEV_LOG_EMAILS=true`, sign-in codes are printed to that log instead of being emailed (on localhost and 127.0.0.1 only). Sign in as one of the `ADMIN_EMAILS` to use the Studio locally.

## Launch checklist

1. **GitHub**: push this folder to the `shivshield-site` repository. Keep the repository **private**: every paid lesson and lab, and their images, live in it. Require MFA for everyone with write access and protect `main`.
2. **Cloudflare Pages**: connect the repository. Build command `npm run build`, output `dist`, Node 22.
3. **D1**: `npx wrangler d1 create shivshield-db`, put the id in `wrangler.toml`, run `db/schema.sql` against it (`--remote`). Run it again after any update to the schema file; it only adds what is missing.
4. **R2**: `npx wrangler r2 bucket create shivshield-files`. Keep the bucket private (no public access, no custom domain).
5. **Turnstile**: create a widget for shivshield.com. Set `PUBLIC_TURNSTILE_SITE_KEY` (build variable) and `TURNSTILE_SECRET_KEY` (secret).
6. **Email (Resend)**: verify shivshield.com in Resend (SPF, DKIM, DMARC records), then set `RESEND_API_KEY` and `EMAIL_FROM` (for example `ShivShield <no-reply@shivshield.com>`). Optional `NOTIFY_EMAIL` for new enquiries.
7. **Core secrets**: `AUTH_SECRET`, `PASSWORD_PEPPER`, `IP_HASH_SALT` (each 32+ random characters, for example `openssl rand -base64 48`), and `ADMIN_EMAILS`. Never change `PASSWORD_PEPPER` after launch: every password would stop working.
8. **Cloudflare Stream**: enable Stream, create an API token with Stream edit rights, create a signing key (`POST /accounts/{id}/stream/keys`), then set `STREAM_ACCOUNT_ID`, `STREAM_API_TOKEN`, `STREAM_CUSTOMER_CODE` (from the `customer-xxxx.cloudflarestream.com` address), `STREAM_SIGNING_KEY_ID` and `STREAM_SIGNING_JWK`. New uploads are limited to shivshield.com automatically; after the first real upload, check that the Studio audit entry `studio.video_upload_started` shows `originsLocked: true`.
9. **Razorpay**: complete KYC, then set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Use `rzp_live_` keys on the live site; test keys are ignored there. Add a webhook to `https://shivshield.com/api/pay/razorpay/webhook` for `order.paid`, `payment.captured`, `refund.processed`, `payment.refunded` and `payment.dispute.lost`, and set its secret as `RAZORPAY_WEBHOOK_SECRET`.
10. **Stripe**: set `STRIPE_SECRET_KEY` (a live key; test keys and test-mode events are ignored on the live site). Add a webhook to `https://shivshield.com/api/pay/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded` and `charge.dispute.closed`, and set its signing secret as `STRIPE_WEBHOOK_SECRET`.
11. **Editor login**: deploy the Sveltia CMS auth worker (github.com/sveltia/sveltia-cms-auth) with a GitHub OAuth app, then set `repo` and `base_url` in `public/admin/config.yml`. Also put `/admin` behind Cloudflare Access with email one-time codes as a second lock. Open `/admin` once after deploying: the editor script is pinned with an integrity hash, and if the hash is wrong the editor will not load. When upgrading Sveltia CMS, change the version in `public/admin/index.html` and in the `/admin` script-src in `public/_headers`, and replace the hash (`curl -s <script url> | openssl dgst -sha384 -binary | openssl base64 -A`).
12. **Logs**: enable Workers Logs, and Logpush to R2 with 180-day retention for CERT-In. Database clean-up is automatic (see Accounts and sign-in).
13. **Domain**: add shivshield.com to Cloudflare, copy the email (MX) records from GoDaddy first, then switch nameservers. Turn on "Always use HTTPS", TLS 1.2 minimum, and DNSSEC.
14. **Analytics and search**: Cloudflare Web Analytics (cookieless). Google Search Console and Bing Webmaster Tools; submit `/sitemap-index.xml`.

`DEV_LOG_EMAILS` must never be set in production: it prints sign-in codes to the logs. It only works when the site is opened as localhost or 127.0.0.1 and is ignored on any other hostname.

## Compliance map

| Requirement | How the site meets it | Still needs a person |
|---|---|---|
| India DPDP Act 2023 and Rules | Consent with purpose at sign-up and on forms, recorded against the policy version once the address is confirmed; 18+ confirmation; privacy notice; grievance contact; self-service data download and account deletion; automatic deletion of old enquiries, logs, sessions, codes, old access records and unconfirmed accounts; IPs stored only as salted hashes | Lawyer review of the policy; a process to answer emailed requests within 30 days |
| IT Act 2000 and CERT-In directions (2022) | Security events written to an audit log and to Workers Logs; 180-day retention via Logpush; incident reporting stated in the policy | Report incidents to CERT-In within 6 hours; keep a contact registered |
| GDPR and UK GDPR | Lawful bases, rights and transfers described; only strictly necessary cookies; data export and erasure built in | Lawyer review; data processing terms with each provider (Cloudflare, Resend, Razorpay, Stripe) |
| PCI DSS v4.0 | Payments only on Razorpay's and Stripe's own pages; no card data on our servers (SAQ A scope) | Complete SAQ A once payments are live |
| OWASP ASVS (level 2 targets) | Email MFA on every sign-in; breached-password check; slow salted hashes; session rotation and revocation; rate limits; bot check; request size limits; origin checks (CSRF); parameterised SQL; allow-listed uploads with file signature checks; private storage with access checks; signed, expiring, country-bound video links; strict per-route CSP with no inline scripts; HSTS; audit log | Keep dependencies updated (Dependabot); an external penetration test before taking payments at scale |
| Consumer Protection (E-Commerce) Rules 2020 | Prices, refund and cancellation policy, grievance contact and seller details shown; receipts emailed | Add registered business name and GST number when available |
| WCAG 2.2 AA | Semantic HTML, keyboard focus styles, skip link, labelled form fields, colour contrast, reduced-motion support | Test with a screen reader before launch |

## Still to fill in

- Trainer: full name, photo, LinkedIn, certifications with verification links (`src/content/settings/trainer.json`)
- WhatsApp number, LinkedIn and YouTube links, registered business name (`src/content/settings/site.json`)
- Confirmed batch dates (`src/content/settings/batches.json`; set `provisional` to false)
- Course videos and lab files: upload them per module in the Studio
- Lab infrastructure and the open points in `docs/content-to-confirm.md`
- Student testimonials (the home page shows a placeholder until real ones exist)
- Lawyer review of the privacy, refund and terms pages

# shivshield.com

The ShivShield website: an identity security academy for Idira (formerly CyberArk), SailPoint, Okta, BeyondTrust and Microsoft Entra ID.

## How it works

| Part | What | Where |
|---|---|---|
| Pages | Astro, pre-built to static HTML | `src/pages`, `src/components`, `src/layouts` |
| Editable content | Courses, batches, trainer, contact details, blog | `src/content` (JSON and Markdown), validated in `src/data/content.ts` and `src/content.config.ts` |
| Content editor | Sveltia CMS at `/admin`; each save is a GitHub commit and triggers a rebuild | `public/admin` |
| Forms | Cloudflare Pages Function with Turnstile, validation, rate limit and D1 storage | `functions/api/lead.ts`, `db/schema.sql` |
| Security headers | CSP, HSTS and others | `public/_headers` |
| Old URL redirects | 301s from the GoDaddy site | `public/_redirects` |
| Hosting | Cloudflare Pages | `wrangler.toml` |

A bad content edit (missing field, wrong price type, module hours that don't add up to the course hours) fails the build, so the live site keeps the last good version.

## Local development

```sh
npm install
npm run dev            # http://localhost:4321 (pages only)
npm run build
npx wrangler d1 execute shivshield-leads --local --file=db/schema.sql
npx wrangler pages dev dist   # pages + /api/lead + headers, needs .dev.vars
```

`.dev.vars` for local testing (never commit it):

```
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
IP_HASH_SALT=any-random-string
```

## Launch checklist

1. **GitHub**: push this folder to the `shivshield-site` repository. Require MFA for everyone with write access and protect `main`.
2. **Cloudflare Pages**: connect the repository. Build command `npm run build`, output `dist`, Node 22.
3. **D1**: `wrangler d1 create shivshield-leads`, put the id in `wrangler.toml`, run `db/schema.sql` against it, bind it as `DB`.
4. **Turnstile**: create a widget for shivshield.com. Set `PUBLIC_TURNSTILE_SITE_KEY` (build variable) and `TURNSTILE_SECRET_KEY` (secret).
5. **Secrets**: `IP_HASH_SALT` (32+ random characters); optionally `RESEND_API_KEY`, `NOTIFY_EMAIL`, `FROM_EMAIL` for email alerts.
6. **Editor login**: deploy the Sveltia CMS auth worker (github.com/sveltia/sveltia-cms-auth) with a GitHub OAuth app, then set `repo` and `base_url` in `public/admin/config.yml`. Also put `/admin` behind Cloudflare Access (free plan) with email one-time codes as a second lock.
7. **Logs**: enable Workers Logs, and Logpush to R2 with 180-day retention for CERT-In.
8. **Domain**: add shivshield.com to Cloudflare, copy the email (MX) records from GoDaddy first, then switch nameservers. Turn on "Always use HTTPS", TLS 1.2 minimum, and DNSSEC.
9. **Analytics**: Cloudflare Web Analytics (cookieless, so no cookie banner is needed).
10. **Search**: Google Search Console and Bing Webmaster Tools; submit `/sitemap-index.xml`.

## Compliance map

| Requirement | How the site meets it | Still needs a person |
|---|---|---|
| India DPDP Act 2023 and Rules | Consent checkbox with purpose and withdrawal; privacy notice; grievance contact; retention (enquiries deleted after about 13 months automatically); IPs stored only as salted hashes | Lawyer review of the policy; a process to answer data requests within 30 days |
| IT Act 2000 and CERT-In directions (2022) | Security event logs; 180-day log retention via Logpush; incident reporting stated in policy | Report incidents to CERT-In within 6 hours; keep a contact registered |
| GDPR and UK GDPR | Lawful bases, rights and transfers described; no tracking cookies | Lawyer review; data processing terms with each provider |
| PCI DSS v4.0 | Payments only on Razorpay or Stripe hosted pages; no card data on our servers (SAQ A scope) | Complete SAQ A once payments are live |
| OWASP Top 10 / ASVS | Server-side validation and allow-lists, parameterised SQL, origin check (CSRF), bot check, rate limiting, honeypot, no inline scripts, strict CSP, HSTS, no secrets in the repository | Keep dependencies updated (Dependabot) |
| Consumer Protection (E-Commerce) Rules 2020 | Prices, refund and cancellation policy, grievance contact and seller details shown | Add registered business name and GST number when available |
| WCAG 2.2 AA | Semantic HTML, keyboard focus styles, skip link, labelled form fields, colour contrast | Test with a screen reader before launch |

## Still to fill in

- Trainer: full name, photo, LinkedIn, certifications with verification links (`src/content/settings/trainer.json`)
- WhatsApp number, LinkedIn and YouTube links, registered business name (`src/content/settings/site.json`)
- Confirmed batch dates (`src/content/settings/batches.json`; set `provisional` to false)
- Course platform URL once Graphy or Teachable is set up
- Student testimonials (the home page shows a placeholder until real ones exist)
- Lawyer review of the privacy, refund and terms pages

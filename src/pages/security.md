---
layout: ../layouts/Legal.astro
title: Security
description: How ShivShield protects its website and students' data, and how to report a security issue.
---

We teach security, so we hold our own site to the same standard.

## How the site is protected

- Pages are pre-built and served from Cloudflare's network, so there is no public database or admin login exposed on the main site.
- All traffic uses HTTPS with HSTS. Strict browser security headers, including a Content Security Policy, block injected scripts and framing.
- Forms are protected against bots with Cloudflare Turnstile, validated on the server, rate-limited, and stored in an access-controlled database.
- Payments are taken on Razorpay's and Stripe's own PCI DSS certified pages. Card details never reach our servers.
- Changes to the site go through version control with reviews, and editors sign in with multi-factor authentication.
- We keep security logs for 180 days and report incidents to CERT-In as Indian law requires.

## Reporting a vulnerability

If you find a security issue on shivshield.com, please email [info@shivshield.com](mailto:info@shivshield.com) with the details and how to reproduce it. We will acknowledge your report within 3 working days and keep you updated until it is fixed.

Please test only against your own account and data, do not access or change other people's data, do not run denial-of-service or automated scanning that degrades the site, and give us reasonable time to fix the issue before disclosing it. We will not take legal action against good-faith research that follows these rules.

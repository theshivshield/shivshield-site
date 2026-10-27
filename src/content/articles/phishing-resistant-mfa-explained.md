---
title: "Phishing-resistant MFA explained: passkeys, FIDO2 and number matching"
description: "Why SMS codes and push approvals can still be phished, how FIDO2 passkeys and certificates resist it, where number matching fits, and how to roll it out in Entra and Okta."
date: 2026-09-15
updated: 2026-10-26
platform: "general"
author: "ShivShield"
tags: ["mfa", "passkeys", "fido2", "phishing", "access-management"]
draft: false
---

Multi-factor authentication (MFA) is one of the most effective controls in identity security. It is also widely misunderstood. Many organisations switched on MFA years ago and assumed the phishing problem was solved, then watched attackers sign in anyway, with a valid second factor.

The reason is that most traditional MFA methods prove that the user has something, but not that they are talking to the real website. **Phishing-resistant MFA** closes that gap. This article explains how ordinary MFA gets phished, what makes a method phishing-resistant, how passkeys and FIDO2 work, where number matching fits, and how to roll phishing-resistant MFA out in Microsoft Entra ID (formerly Azure Active Directory) and Okta.

## How ordinary MFA gets phished

### Attacker-in-the-middle phishing

The most important technique to understand is **attacker-in-the-middle (AiTM)** phishing. The attacker sends the user to a fake sign-in page that acts as a proxy to the real one. The user types their password into the fake page; the proxy passes it to the real site. The real site asks for a one-time code or a push approval; the fake page asks the user for the same; the user completes it. The real site issues a session cookie, and the proxy captures it.

The attacker now has a signed-in session. The user did everything "right": they used MFA. The problem is that nothing in the process checked which website the user was actually on.

Phishing kits that automate this are readily available, so this is not an advanced attack any more.

### Other weaknesses

- **SMS and voice codes** can be intercepted or redirected through SIM swap fraud, as well as typed into fake pages.
- **Authenticator app codes (TOTP)** are better than SMS, but a code typed into a fake page can be relayed in real time just as easily.
- **Simple push approvals** suffer from **MFA fatigue**: the attacker, who already has the password, triggers prompt after prompt until the user taps Approve to make them stop.
- **Help desk social engineering** bypasses MFA entirely by persuading staff to reset a user's methods.

## What makes MFA phishing-resistant

A phishing-resistant method has two properties:

1. **It is bound to the real website.** The cryptographic proof the authenticator produces only works for the genuine domain. A proxy on a look-alike domain cannot get a valid response.
2. **There is no shared secret for the user to hand over.** There is no code to type and no approval that can be relayed. The secret is a private key that never leaves the authenticator.

Guidance from the US Cybersecurity and Infrastructure Security Agency (CISA) and others recognises two families of methods that meet this bar:

- **FIDO2 / WebAuthn**, including passkeys, security keys and platform authenticators such as Windows Hello for Business.
- **Public key infrastructure (PKI)** methods, such as smart cards and certificate-based authentication.

## How FIDO2 and WebAuthn work

FIDO2 combines the W3C **WebAuthn** standard (how websites talk to the browser) with the FIDO Alliance's **CTAP** protocol (how the browser talks to an authenticator such as a security key or phone).

When a user **registers**, the authenticator creates a new key pair just for that website, identified by its **relying party ID** (usually the domain). The private key stays in the authenticator; the public key goes to the server.

When the user **signs in**, the flow looks like this:

```text
1. Server to browser:        a random challenge and the relying party ID
2. Browser:                  checks the relying party ID is valid for the site it actually loaded
3. Browser to authenticator: the relying party ID, plus a hash of the client data
                             (the challenge and the real origin)
4. Authenticator:            verifies the user with a PIN or biometric, then signs its
                             data and the client data hash with the private key
                             it holds for that relying party
5. Browser to server:        the signature, authenticator data and client data
6. Server:                   verifies the signature with the stored public key and
                             checks the challenge, origin and relying party ID
```

The browser, not the user, reports the origin. If the user is on `login.examp1e.com` instead of `login.example.com`, the browser will not let that page ask for the real site's credential, the authenticator has no key for the look-alike domain, and a relayed response would carry the wrong origin, which the server rejects. There is nothing the user can be tricked into handing over.

The PIN or biometric is checked locally by the authenticator. It is never sent to the server, which is another reason these methods are hard to phish.

## Passkeys: device-bound and synced

A **passkey** is a FIDO credential designed to replace passwords. The term covers two kinds, and the difference matters for enterprises:

- **Device-bound passkeys** live on one piece of hardware and cannot be copied: a FIDO2 security key, a computer's TPM through Windows Hello for Business, or an authenticator app that stores device-bound passkeys. They give the strongest assurance and support **attestation**, which lets an organisation verify which make and model of authenticator is being registered.
- **Synced passkeys** are stored by a platform or password manager (for example, Apple, Google or a third-party manager) and synchronised across the user's devices. They are much easier for users and recover well when a phone is lost, but the organisation depends on the security of the user's sync account.

A common enterprise pattern is to require device-bound passkeys or security keys for administrators and other high-risk users, and to consider synced passkeys for the wider workforce where policy allows. Platform support for each type changes regularly, so check your identity provider's current documentation before deciding.

## Where number matching fits

**Number matching** is a safeguard for push notifications. The sign-in screen shows a number, and the user must type that number into their authenticator app to approve. Microsoft made number matching the default for Microsoft Authenticator push notifications in May 2023, and Okta Verify supports a similar number challenge.

Number matching is very effective against **MFA fatigue**. An attacker cannot simply spam approval requests, because the user would need to see the number on the attacker's screen.

But number matching is **not phishing-resistant**. In an AiTM attack, the fake page shows the user the real number from the real sign-in, the user types it into their app, and the attacker's proxy still captures the session. Number matching makes push MFA better; it does not make it phishing-proof. Treat it as a minimum standard for push, not the end goal.

## Methods compared

| Method | Phishing-resistant? | Notes |
| --- | --- | --- |
| SMS or voice code | No | Vulnerable to SIM swap and relay; use only as a last-resort fallback. Microsoft is retiring its own SMS and voice delivery in Entra ID from February 2027 |
| Authenticator app code (TOTP) | No | Codes can be relayed in real time |
| Push approve or deny | No | Vulnerable to MFA fatigue |
| Push with number matching | No | Resists MFA fatigue, but can still be relayed by AiTM |
| Okta FastPass | Yes, when configured for phishing resistance | Device-bound credential in Okta Verify |
| Windows Hello for Business | Yes | Key bound to the device, normally protected by its TPM |
| FIDO2 security key or passkey | Yes | Origin-bound, no shared secret |
| Smart card or certificate-based authentication | Yes | Strong, but needs PKI to manage |

## Rolling it out in Microsoft Entra ID

1. **Enable methods** in the authentication methods policy: Passkey (FIDO2) and, where you have PKI, certificate-based authentication. For passkeys, you can enforce attestation and restrict which authenticator models are allowed. Windows Hello for Business is deployed separately, usually through Intune or Group Policy.
2. **Use authentication strengths** in Conditional Access. The built-in **phishing-resistant MFA** strength accepts only phishing-resistant methods. Require it first for users with administrator roles, then expand.
3. **Run in report-only mode** before enforcing, and check the sign-in logs for who would be blocked.
4. **Bootstrap safely** with a **Temporary Access Pass**, so users can register a passkey without first registering a weaker method that attackers could later abuse.
5. **Remove weaker fallbacks** for protected groups. If a user can still choose SMS, an attacker can try to force a downgrade.
6. **Plan for Microsoft's own timeline.** From 1 September 2026, passkeys are the default sign-in experience in Entra ID and users enabled for SMS or voice are nudged to register one. From 1 February 2027, Microsoft stops providing SMS and voice delivery (1 July 2027 for Global Administrators and external users), and users whose only method is SMS or voice must register a passkey before they can continue. Organisations that still need SMS or voice will have to contract a telephony provider through Microsoft Security Store ([Microsoft Learn](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-sms-voice-retirement)).

## Rolling it out in Okta

1. **Enable authenticators** such as FIDO2 (WebAuthn), Okta Verify with FastPass and, where relevant, smart card authentication.
2. **Write app sign-in policies** (formerly called authentication policies) for sensitive applications and the Admin Console that require a phishing-resistant possession factor.
3. **Turn on number challenge** for Okta Verify push as an interim protection for users who are not yet on phishing-resistant methods.
4. **Review enrolment and recovery** so that a user who loses a device cannot recover with a weaker method that bypasses your policy.

## Practical lessons

- **Start with administrators.** They are the most targeted and the most valuable accounts, and they are usually willing to carry a security key.
- **Issue two authenticators** to high-risk users, so a lost key does not mean a weak recovery process.
- **Fix the help desk process.** Strong MFA is undone by a help desk that resets methods after a phone call. Define how identity is verified before any reset.
- **Plan for shared and kiosk devices**, legacy applications that cannot use modern authentication, and users without smartphones.
- **Communicate.** Passkeys are faster than passwords plus codes. Lead with convenience and users will adopt them more readily.

## Next steps

- Understand the sign-in protocols that MFA protects in [SAML vs OIDC explained](/articles/saml-vs-oidc-explained).
- Apply strong MFA to privileged roles with [just-in-time privileged access](/articles/just-in-time-privileged-access).
- Revise the key settings with the [Microsoft Entra ID cheat sheet](/resources/entra-id-cheat-sheet) and the [Okta cheat sheet](/resources/okta-cheat-sheet).
- Build a passkey lab using the [home lab guide](/resources/home-lab-guide), or learn with guided labs in our [Microsoft Entra ID training](/microsoft-entra-id-training) and [Okta training](/okta-training).

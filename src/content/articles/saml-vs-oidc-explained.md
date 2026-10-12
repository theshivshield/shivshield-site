---
title: "SAML vs OIDC: how single sign-on actually works, with Okta and Entra examples"
description: "How SAML 2.0 and OpenID Connect deliver single sign-on, where they differ, and how to configure and troubleshoot each in Okta and Microsoft Entra ID."
date: 2026-09-26
platform: "general"
author: "ShivShield"
tags: ["sso", "saml", "oidc", "okta", "entra-id"]
draft: false
---

Single sign-on (SSO) is the part of identity security that every user notices. Sign in once, and every application opens without another password prompt. Behind that convenience are two standards that do most of the work in enterprises today: **SAML 2.0** and **OpenID Connect (OIDC)**.

If you work in access management, you will configure both, often in the same week. Interviewers love to ask about the difference, and most SSO tickets come down to a small mismatch in one of them. This article explains how each protocol works, compares them side by side, and walks through the settings you will see in Okta and Microsoft Entra ID (formerly Azure Active Directory).

## The common idea: trust and tokens

Both protocols share the same basic model:

- An **identity provider (IdP)**, such as Okta or Microsoft Entra ID, authenticates the user.
- An application trusts the IdP. In SAML it is called the **service provider (SP)**; in OIDC it is the **relying party (RP)** or client.
- After authentication, the IdP sends the application a **signed token** that says who the user is. The application checks the signature and, if it is valid, creates its own session.

The application never sees the user's password. It trusts the IdP's signature instead. That trust is set up once, by exchanging configuration (certificates, URLs and identifiers) between the IdP and the application. Most SSO problems are mistakes in that exchange.

## How SAML 2.0 works

SAML (Security Assertion Markup Language) 2.0 was published by OASIS in 2005 and is still widely used for enterprise web applications.

A typical **SP-initiated** sign-in goes like this:

1. The user opens the application.
2. The application sees no session and creates a SAML authentication request, then redirects the browser to the IdP's SSO URL.
3. The IdP authenticates the user (password, MFA, conditional access checks).
4. The IdP builds a **SAML response** containing a signed **assertion** and sends it back through the browser, usually as an HTTP POST to the application's **Assertion Consumer Service (ACS) URL**.
5. The application validates the signature with the IdP's certificate, checks that the assertion was meant for it (the audience), checks the time window, then signs the user in.

In an **IdP-initiated** flow, the user starts from the IdP's dashboard, such as the Okta End-User Dashboard or Microsoft My Apps, and the IdP sends an assertion without a request from the application.

A trimmed assertion looks like this:

```xml
<saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_a1b2c3" IssueInstant="2026-09-26T09:15:00Z" Version="2.0">
  <saml:Issuer>http://www.okta.com/exk0example</saml:Issuer>
  <saml:Subject>
    <saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">asha.rao@example.com</saml:NameID>
  </saml:Subject>
  <saml:Conditions NotBefore="2026-09-26T09:10:00Z" NotOnOrAfter="2026-09-26T09:20:00Z">
    <saml:AudienceRestriction>
      <saml:Audience>https://app.example.com/saml/metadata</saml:Audience>
    </saml:AudienceRestriction>
  </saml:Conditions>
  <saml:AttributeStatement>
    <saml:Attribute Name="department">
      <saml:AttributeValue>Finance</saml:AttributeValue>
    </saml:Attribute>
  </saml:AttributeStatement>
</saml:Assertion>
```

The parts to remember are the **Issuer** (who sent it), the **NameID** (who the user is), the **Audience** (who it is for), the **validity window**, and the **attributes** the application uses for authorisation or provisioning decisions.

## How OpenID Connect works

OpenID Connect is an identity layer built on top of OAuth 2.0. OpenID Connect Core 1.0 was finalised by the OpenID Foundation in 2014. OAuth 2.0 on its own is about **authorisation** (letting an application call an API on the user's behalf); OIDC adds **authentication** by introducing the **ID token**, a signed JSON Web Token (JWT) that describes the user.

The recommended flow for web, mobile and single-page applications is the **authorisation code flow with PKCE** (Proof Key for Code Exchange):

1. The application redirects the browser to the IdP's authorise endpoint with its client ID, redirect URI, requested scopes (which must include `openid`), a `state` value, a `nonce` and a PKCE code challenge.
2. The IdP authenticates the user and redirects back to the redirect URI with a short-lived **authorisation code**.
3. The application exchanges the code at the IdP's **token endpoint**, over a direct back-channel call, for an **ID token**, an **access token** and sometimes a **refresh token**.
4. The application validates the ID token: signature (using the keys published at the IdP's JWKS endpoint), issuer, audience, expiry and nonce.

An authorisation request to an Okta custom authorisation server looks like this:

```http
GET /oauth2/default/v1/authorize?client_id=0oa0example&response_type=code&scope=openid%20profile%20email&redirect_uri=https%3A%2F%2Fapp.example.com%2Fcallback&state=8f1c2d&nonce=4b9e7a&code_challenge=E9Mel...&code_challenge_method=S256 HTTP/1.1
Host: example.okta.com
```

A decoded ID token from Microsoft Entra ID contains claims like these:

```json
{
  "iss": "https://login.microsoftonline.com/<tenant-id>/v2.0",
  "aud": "<application-client-id>",
  "sub": "<pairwise-subject-identifier>",
  "exp": 1790414100,
  "iat": 1790410500,
  "nonce": "4b9e7a",
  "name": "Asha Rao",
  "preferred_username": "asha.rao@example.com",
  "tid": "<tenant-id>"
}
```

OIDC providers publish a **discovery document** at `/.well-known/openid-configuration` under the issuer URL. It lists the authorise, token and JWKS endpoints, so most libraries only need the issuer, client ID and client secret (or PKCE) to work.

## SAML and OIDC side by side

| | SAML 2.0 | OpenID Connect |
| --- | --- | --- |
| Standard body | OASIS (2005) | OpenID Foundation (2014), built on OAuth 2.0 |
| Token format | XML assertion | JSON Web Token (ID token) |
| How tokens travel | Browser redirects and POSTs | Browser redirect for the code, back-channel call for tokens |
| Typical use | Enterprise and older SaaS web apps | Modern web, mobile and single-page apps, APIs |
| Configuration | Metadata XML, signing certificate, entity ID, ACS URL | Issuer, client ID, client secret or PKCE, redirect URI |
| API access | Not designed for it | Access tokens from OAuth 2.0 |
| Key validation checks | Signature, audience, recipient, time window | Signature, issuer, audience, expiry, nonce |

Neither is "more secure" by default. Both are safe when implemented and configured properly, and both fail when an application skips validation checks. The practical rule: use whatever the application supports well. For new applications you build yourself, OIDC is usually the better choice because of its JSON tokens, library support and natural fit with APIs.

## Setting up SAML in Okta

In the Okta Admin Console, go to **Applications**, then **Create App Integration**, and choose **SAML 2.0**. The key fields are:

- **Single sign-on URL**: the application's ACS URL.
- **Audience URI (SP Entity ID)**: the identifier the application expects in the Audience element.
- **Name ID format** and **Application username**: what Okta sends as the NameID, often the email address.
- **Attribute statements** and **group attribute statements**: extra attributes the application needs, such as department or group membership.

After saving, Okta provides the IdP metadata (SSO URL, issuer and signing certificate) to give to the application owner. Finally, assign the application to users or groups. Gallery integrations from the Okta Integration Network pre-fill many of these settings.

## Setting up SAML in Microsoft Entra ID

In the Microsoft Entra admin center, go to **Enterprise applications**, then **New application**. Pick an app from the gallery or **Create your own application** for a custom integration, then open **Single sign-on** and choose **SAML**. The **Basic SAML Configuration** section has:

- **Identifier (Entity ID)**: the audience the application expects.
- **Reply URL (Assertion Consumer Service URL)**: where Entra sends the response.
- **Sign on URL**, **Relay State** and **Logout URL**: optional, depending on the application.

**Attributes & Claims** controls the NameID and extra claims. The **SAML Certificates** section gives you the signing certificate and the App Federation Metadata URL to share with the application. Assign users and groups, then use the built-in test option to try a sign-in.

## Setting up OIDC in Okta and Entra

In **Okta**, choose **Create App Integration**, then **OIDC (OpenID Connect)** as the sign-in method, and the application type (web, single-page or native). Set the **sign-in redirect URIs**, select the authorisation code grant, and note the client ID and client secret. Decide whether the app uses the org authorisation server (issuer `https://<your-okta-domain>`) or a custom authorisation server such as `default` (issuer `https://<your-okta-domain>/oauth2/default`). Getting this wrong is a common cause of token validation errors.

In **Microsoft Entra ID**, go to **App registrations**, then **New registration**. Add a redirect URI under the correct platform type (web or single-page application), create a client secret or upload a certificate under **Certificates & secrets**, and add optional claims under **Token configuration** if needed. The **Endpoints** button lists the v2.0 authorise and token endpoints and the discovery document. The issuer for v2.0 tokens is `https://login.microsoftonline.com/<tenant-id>/v2.0`.

## Troubleshooting common failures

For SAML:

- **Audience or entity ID mismatch.** In Entra this often shows as error `AADSTS700016` (application not found in the directory), because the identifier the app sent does not match the configuration.
- **Wrong ACS (reply) URL**, including small differences such as a trailing slash or `http` instead of `https`. In Entra this usually shows as `AADSTS50011`.
- **Expired or rotated certificate** on one side but not the other.
- **Clock skew** between servers, which makes assertions look expired or not yet valid.
- **NameID format mismatch**, where the app expects an email address but receives a username.

For OIDC:

- **Redirect URI mismatch**, shown in Entra as the same `AADSTS50011` error. The URI must match exactly.
- **Wrong issuer or endpoint version**, such as mixing Okta authorisation servers or Entra v1.0 and v2.0 endpoints.
- **Expired client secret**, a frequent cause of sudden failures months after go-live.
- **Missing `openid` scope**, which means no ID token is returned.

Useful tools: a SAML tracing browser extension to capture assertions, a JWT decoder such as Microsoft's `jwt.ms` for ID tokens, the Okta System Log, and the Microsoft Entra sign-in logs, which show the error code and the application involved.

## Next steps

- Build both flows yourself using the [home lab guide](/resources/home-lab-guide), with one SAML and one OIDC application.
- Keep the [Okta cheat sheet](/resources/okta-cheat-sheet) and [Microsoft Entra ID cheat sheet](/resources/entra-id-cheat-sheet) nearby when configuring apps.
- Practise explaining the flows with the [Okta interview questions](/resources/okta-interview-questions).
- Strengthen what happens at step three with [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- For guided labs, see our [Okta training](/okta-training) and [Microsoft Entra ID training](/microsoft-entra-id-training).

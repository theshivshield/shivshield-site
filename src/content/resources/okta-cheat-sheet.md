---
title: "Okta cheat sheet: objects, policies, SSO, SCIM, Workflows and System Log"
description: "Okta Workforce Identity quick reference: core objects, policy evaluation order, SAML and OIDC setup checklists, SCIM provisioning, Workflows and useful System Log queries."
kind: "cheat-sheet"
platform: "okta"
updated: 2026-10-26
---

A quick reference for Okta Workforce Identity administrators and engineers. Most organisations now run Okta Identity Engine (OIE), so this sheet uses OIE names. If your org is still on Classic Engine, the objects are similar but the policy model is different, and Okta has announced that it ends support for Self-Service Registration, Desktop SSO (IWA) and Device Trust on Classic Engine on 5 March 2027, so plan the upgrade to Identity Engine ([Okta developer blog](https://developer.okta.com/blog/2026/09/18/okta-classic-engine-deprecation)).

## Core objects

| Object | What it is |
|---|---|
| Users | People and service users, with profiles stored in Universal Directory |
| Groups | Okta groups, directory-sourced groups and app-sourced groups. Group rules add users automatically based on profile attributes |
| Applications | App integrations from the Okta Integration Network (OIN) or your own: SAML, OIDC, SWA and bookmark apps |
| Profile Editor | The schema for Okta and app user profiles, and the attribute mappings between them |
| Directory integrations | The AD agent and LDAP agent, plus HR sources as profile sources (formerly profile masters) |
| Authenticators | Password, Okta Verify, FIDO2 (WebAuthn), email, phone and others |
| Policies | Rules for sign-in, app access, passwords, authenticator enrolment and more (see below) |
| Network zones | IP zones and dynamic zones (for example by location, ASN or proxy type) used in policy conditions |
| Authorization servers | The org authorization server, and custom authorization servers (including one called `default`) for your own APIs |
| Admin roles | Built-in roles such as Super Administrator, Organization Administrator and Application Administrator, plus custom roles with resource sets |
| Hooks | Event hooks (asynchronous notifications) and inline hooks (synchronous calls that change a process) |
| Workflows | No-code automation for identity tasks |

## Policy evaluation order

**What happens when a user signs in to an app**

1. **Identification and routing:** the user enters an identifier, and identity provider routing rules decide whether they authenticate with Okta or an external IdP.
2. **Global session policy:** decides whether the user can establish an Okta session, which authenticators are needed for it and how long it lasts.
3. **App sign-in policy** (also called the authentication policy): decides what the user must prove to reach this particular app, for example two factors, a managed device or a trusted network zone.
4. **Authenticator enrollment policy:** applies if the user must enrol an authenticator they do not have yet.

**How policies and rules are chosen**

- Group-based policies (global session, password, authenticator enrollment) are checked in priority order. If a policy's conditions do not match the user, Okta moves to the next one.
- Inside a matching policy, rules are checked in priority order. The first rule whose conditions all match is applied. If no rule matches, evaluation moves on to the next policy.
- The default policy cannot be deleted and is always last, and its default rule is always the last rule, so something always applies.
- A policy needs at least one rule before it is applied.
- App sign-in policies work differently: they are not ranked against each other. Each app has exactly one, several apps can share it, and its rules are checked in priority order.
- Put the most restrictive rules at the top.

| Policy type | Controls | Applies to |
|---|---|---|
| Global session | Okta session, sign-in authenticators, session lifetime | Groups |
| App sign-in (authentication) | Assurance needed to access an app | Apps |
| Password | Complexity, age, lockout and recovery | Groups |
| Authenticator enrollment | Which authenticators users must or may enrol | Groups |
| User profile | Self-service registration and progressive profiling | Apps |
| Okta account management | Requirements for enrolling authenticators, recovery and unlock | The org |
| Session protection | Monitoring for changes in session context that could indicate session hijacking | Check the documentation for your licence |
| IdP routing rules | Which identity provider a user is sent to | Rules matched on user, app or network |
| API access (authorization server) | Token lifetimes and allowed grants and scopes | Custom authorization servers |

To see which policy and rule actually applied, search the System Log for `policy.evaluate_sign_on` events.

## SSO setup checklist

**SAML 2.0**

- [ ] Get the service provider's details: ACS (single sign-on) URL, Audience URI (SP Entity ID), required Name ID format
- [ ] Use the OIN integration if one exists; otherwise create a SAML 2.0 app in the App Integration Wizard
- [ ] Set the application username format and the attribute and group attribute statements the SP expects
- [ ] Give the SP Okta's metadata URL, or the SSO URL, issuer and signing certificate
- [ ] Decide on SP-initiated, IdP-initiated or both
- [ ] Assign a test group, sign in as a test user and inspect the assertion with a SAML tracer
- [ ] Attach the right app sign-in policy
- [ ] Record the certificate expiry date and plan the rotation

**OpenID Connect (OIDC)**

- [ ] Choose the app type: Web (confidential client), Single-Page App or Native (public clients with PKCE), or API Services (client credentials)
- [ ] Enable only the grant types you need: authorization code with PKCE, refresh token, client credentials
- [ ] Enter exact sign-in and sign-out redirect URIs
- [ ] Choose the authorization server: the org server for Okta sign-in, a custom server for your own APIs, custom scopes and claims (needs API Access Management)
- [ ] Decide which scopes and claims the app needs: `openid`, `profile`, `email`, and a groups claim if used
- [ ] Assign users, attach the app sign-in policy and test

```text
Org authorization server:     https://{yourOktaDomain}/.well-known/openid-configuration
Custom authorization server:  https://{yourOktaDomain}/oauth2/{authServerId}/.well-known/openid-configuration
The "default" custom server:  https://{yourOktaDomain}/oauth2/default/.well-known/openid-configuration
```

## SCIM provisioning

- Okta is the SCIM client; the application hosts the SCIM server.
- Use an OIN app that supports provisioning, or enable SCIM on your own app integration.
- Connection settings: SCIM connector base URL, unique identifier field for users (usually `userName`), supported actions (import users and groups, push new users, push profile updates, push groups) and the authentication mode (HTTP header, basic or OAuth 2.0).
- "To App" settings: Create Users, Update User Attributes, Deactivate Users and, if supported, Sync Password.
- Okta deactivates users by setting `active` to `false`. It does not delete them.
- Attribute mappings live under the app's Provisioning tab and in Profile Editor.
- Assigning a group to an app gives its members access. **Push Groups** is separate: it creates and syncs the group itself in the target.

```http
PATCH /scim/v2/Users/2819c223 HTTP/1.1
Content-Type: application/scim+json

{
  "schemas": ["urn:ietf:params:scim:api:messages:2.0:PatchOp"],
  "Operations": [{ "op": "replace", "value": { "active": false } }]
}
```

## Workflows quick reference

| Term | Meaning |
|---|---|
| Flow | A sequence of cards. A main flow starts from an event, a schedule or an API endpoint |
| Event card | Starts a flow from an Okta event (for example User Deactivated) or a connector event |
| Action card | Does something in Okta or a connected application |
| Function card | Logic: branching, lists, text, dates and error handling |
| Helper flow | A flow called by another flow, often once per item in a list |
| Table | Simple data storage inside Workflows |
| Connection | An authorised connection to Okta or another application |
| Delegated flow | A flow that selected non-super administrators can run |
| Template | A flow or set of flows from Okta that demonstrates a use case, which you can add to your environment and adapt |
| Export and import | Flows export as `.flow` files and folders as `.folder` files, useful for backup and for moving flows between orgs |

Good first flows: leaver clean-up (transfer files, notify the manager), copying an attribute to an app that lacks SCIM, and a scheduled report of inactive users.

## System Log queries

Use these in the Admin Console (Reports > System Log) or with the API. System Log data is kept for 90 days, so stream it to your SIEM if you need longer.

```text
eventType eq "user.session.start" and outcome.result eq "FAILURE"
eventType eq "user.account.lock"
eventType eq "user.lifecycle.deactivate"
eventType eq "user.authentication.sso" and target.id eq "<appId>"
eventType eq "policy.evaluate_sign_on" and actor.alternateId eq "priya@example.com"
eventType eq "group.user_membership.add"
eventType eq "application.user_membership.add"
```

```bash
curl -s -G "https://{yourOktaDomain}/api/v1/logs" \
  -H "Authorization: SSWS ${OKTA_API_TOKEN}" \
  --data-urlencode 'filter=eventType eq "user.session.start" and outcome.result eq "FAILURE"' \
  --data-urlencode 'since=2026-10-01T00:00:00Z'
```

For automation, prefer an OAuth 2.0 service app with scoped access over a long-lived API token.

## Common issues and first checks

| Symptom | First checks |
|---|---|
| SAML error after setup | ACS URL or Audience mismatch, Name ID format, user not assigned, certificate, clock skew |
| Unexpected MFA prompts, or none | Which global session and app sign-in rules matched (`policy.evaluate_sign_on`), network zones, rule order |
| AD user cannot sign in | AD agent status, delegated authentication, user's OU in import scope |
| SCIM push fails | Base URL, credentials, unique identifier, required attributes mapped; check Tasks and the System Log |
| Group push missing members | Push status for that group; remember assignment and push are separate |
| OIDC redirect error | Exact redirect URI, grant type enabled, correct authorization server |

## Next steps

- Test yourself with the [Okta interview questions](/resources/okta-interview-questions).
- Read [SAML vs OIDC explained](/articles/saml-vs-oidc-explained) and [phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- Get a free Okta org for practice using the [home lab guide](/resources/home-lab-guide).
- For guided labs with a trainer, see the [Okta training](/okta-training) or [book a demo](/book-demo).

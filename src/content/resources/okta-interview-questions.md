---
title: "Okta interview questions: 32 questions with model answers"
description: "Okta interview questions by topic: Universal Directory, AD integration, SAML and OIDC SSO, MFA and policies, Lifecycle Management, Workflows, APIs and scenarios."
kind: "interview-questions"
platform: "okta"
updated: 2026-10-26
---

These questions come up in interviews for Okta administrator, IAM engineer and access management roles. They are grouped by topic, and each has a short model answer to check yourself against.

**How to use this page:** answer each question out loud before you read the model answer. Okta interviews usually include at least one "walk me through it" question, such as setting up a SAML app or tracing a sign-in failure, so practise those in a free developer or trial org until you can describe every step without notes.

## Fundamentals

**1. What is the difference between authentication and authorisation, and where does Okta fit?**

Authentication proves who someone is; authorisation decides what they are allowed to do. Okta is primarily an identity provider: it authenticates users with passwords, MFA or passwordless methods, then passes their identity to applications through single sign-on. It also helps with authorisation, by deciding which users can access which applications and by issuing OAuth access tokens with scopes for APIs.

**2. What is the difference between Okta Identity Engine and Okta Classic Engine?**

Okta Identity Engine (OIE) is the current platform, and Classic Engine is the older one that Okta has been upgrading customers from. OIE replaces factors with authenticators, splits sign-on rules into a global session policy and per-app sign-in policies, and adds features such as Okta FastPass and more flexible sign-in flows. When you read documentation or answers online, check which engine they describe, because the menus and policy names differ. Okta has also announced that on 5 March 2027 it ends support for Self-Service Registration, Desktop SSO (IWA) and Device Trust on Classic Engine, so remaining Classic orgs need to upgrade, which Okta says has no additional licensing cost.

**3. What is an Okta org, and why would you have a preview org?**

An org is your Okta tenant, with its own URL, users, applications and policies. A preview org receives Okta's releases before production orgs do, so teams use it to test new features and configuration changes before applying them to production. Changes are not copied between orgs automatically, so many teams manage configuration with tools such as Terraform to keep them consistent.

## Universal Directory and directory integration

**4. What is Universal Directory?**

Universal Directory is Okta's user store. It holds the Okta user profile, which you can extend with custom attributes, and separate app user profiles for each integrated application. Profile mappings move attribute values between the Okta profile and directories or applications in both directions.

**5. How does the Okta Active Directory agent work?**

The agent is installed on Windows servers in the domain and makes outbound HTTPS connections to Okta, so no inbound firewall rules are needed. It imports users and groups into Okta, handles delegated authentication, and can write changes such as new accounts or password resets back to AD. You should install at least two agents per domain so integration continues if one server is down.

**6. What is delegated authentication?**

With delegated authentication, Okta does not store or check the user's AD password itself. When a user signs in, Okta passes the credentials to the AD agent, which checks them against a domain controller and returns the result. This keeps AD as the source of truth for passwords, so existing password policies and account lockouts still apply.

**7. What is profile sourcing?**

Profile sourcing (previously called profile mastering) decides which system is the source of truth for a user's profile. If Active Directory or an HR system such as Workday sources a user, their sourced attributes are read-only in Okta and updated from that system. Attribute-level sourcing lets different attributes come from different sources, for example job title from HR and phone number from AD.

**8. How do group rules work?**

A group rule adds users to an Okta group automatically when their profile matches an expression written in the Okta Expression Language, for example `user.department == "Finance"`. When the attribute changes, membership updates, so access granted through the group follows the user's job. Group rules only manage Okta groups, not groups imported from directories, and they are the basis of most automated app assignment.

## Single sign-on and federation

**9. What is the difference between SP-initiated and IdP-initiated SAML sign-in?**

In SP-initiated sign-in, the user starts at the application, which redirects them to Okta with a SAML request, and Okta sends back an assertion after authentication. In IdP-initiated sign-in, the user starts in Okta, for example by clicking a tile on the dashboard, and Okta sends an assertion without a request. SP-initiated is generally preferred because the application can link the response to a request it actually made.

**10. How would you set up a custom SAML application in Okta?**

Create a SAML 2.0 app integration and enter the application's single sign-on URL (its assertion consumer service URL) and audience URI (its entity ID). Choose the name ID format and value, usually email or user name, and add any attribute statements the application needs. Then give the application Okta's metadata or certificate and sign-on URL, assign a test group, and test both sign-in and sign-out before rolling out.

**11. What is the difference between OAuth 2.0 and OpenID Connect?**

OAuth 2.0 is an authorisation framework: it lets an application get an access token to call an API on a user's behalf, but does not say who the user is. OpenID Connect (OIDC) adds an identity layer on top, with an ID token that tells the application who signed in. In short, the ID token is for the application to know the user, and the access token is for the API.

**12. What is the difference between the org authorisation server and a custom authorisation server?**

The org authorisation server is built into every org: it issues ID tokens for single sign-on into your apps and access tokens for Okta's own APIs. A custom authorisation server, which needs API Access Management, issues access tokens for your own APIs, with your own scopes, claims and access policies. If you are protecting your own API, use a custom authorisation server, because access tokens from the org server are meant for Okta.

**13. Which OAuth flow would you use for which kind of application?**

Web, single-page and mobile applications acting for a user should use the authorisation code flow with PKCE. Service-to-service calls with no user involved use the client credentials flow. The implicit flow and the resource owner password flow are legacy approaches and should be avoided in new designs.

## MFA and policies

**14. Which Okta authenticators are phishing-resistant?**

Okta supports authenticators such as Okta Verify (push, one-time code and FastPass), security keys and biometrics through WebAuthn (FIDO2), smart cards, phone (SMS or voice) and email. The phishing-resistant ones are FIDO2 WebAuthn authenticators, smart cards and Okta FastPass, because they are tied to the real site or device and cannot be replayed through a fake login page. SMS, voice, email and one-time codes can all be phished, so they should not protect high-risk access.

**15. What is the difference between the global session policy and an app sign-in policy?**

The global session policy controls the Okta session itself: who can sign in to Okta, which authenticators establish the session and how long it lasts. App sign-in policies (previously called authentication policies, a name you will still see) are attached to applications and decide what assurance a user needs to open that app, such as two factor types, a phishing-resistant authenticator or a managed device. In both, rules are evaluated in priority order and the first matching rule applies.

**16. What is Okta FastPass?**

FastPass is a passwordless authenticator delivered through the Okta Verify app on the user's device. The device holds a cryptographic key, so the user can sign in without a password, often with a biometric check, and Okta can check device signals at the same time. Because it verifies the origin of the sign-in request, it is phishing-resistant on supported platforms.

**17. How does Okta make access decisions adaptive?**

Policies can use network zones (IP ranges, countries or anonymising proxies), device assurance rules (such as minimum operating system version and disk encryption), and behaviour detection, such as a new device or an unusual location. Okta ThreatInsight can also log or block requests from IP addresses associated with credential attacks. Together these let you ask for more proof, or deny access, only when the risk is higher.

**18. How would you set up password policies and self-service recovery?**

Password policies are applied by group, so you can set stronger rules for administrators than for other staff, and AD-sourced users follow the AD password policy. Self-service recovery should use strong methods, such as Okta Verify, rather than security questions or SMS alone. Test recovery from the user's point of view, because a weak recovery flow undoes strong sign-in.

## Lifecycle Management and provisioning

**19. What is SCIM, and how does Okta use it?**

SCIM (System for Cross-domain Identity Management) is an open standard for creating, updating and deactivating user accounts through a REST API. Okta uses SCIM, or app-specific APIs, to provide provisioning features: create users, update user attributes, deactivate users, sync passwords and push groups. Not every application supports every feature, so check the integration's documentation before you promise automatic deprovisioning.

**20. What are imports, matching rules and just-in-time provisioning?**

An import reads users from a directory, HR system or application into Okta. Matching rules decide whether an imported user is the same person as an existing Okta user, for example by user name or email, and you can confirm matches manually or automatically. Just-in-time (JIT) provisioning creates or updates the Okta user at sign-in instead, for example when a user first authenticates through AD.

**21. What is the difference between suspending and deactivating a user?**

A suspended user cannot sign in, but keeps their app assignments, so unsuspending restores access quickly; it suits a short absence or an investigation. Deactivating ends the user's access to Okta, removes their app assignments and, where deprovisioning is enabled, deactivates their accounts in those apps; their group memberships are kept. It suits leavers. A user must be deactivated before they can be deleted.

**22. What is HR-driven provisioning?**

The HR system, such as Workday, becomes the profile source in Okta, so a new hire in HR creates the Okta user automatically, with attributes such as department and manager. Group rules then assign the right applications, and Okta can create the AD account through the agent. When HR records a termination, Okta deactivates the user and deprovisions their accounts, which makes leaver processing timely and auditable.

## Workflows, APIs and logs

**23. What is Okta Workflows?**

Okta Workflows is a no-code automation tool for identity processes. A flow starts from an event, a schedule or an API call, and then runs actions through connectors to Okta and other applications, with logic such as branching, lists and tables. Typical uses include leaver tasks beyond deprovisioning, scheduled clean-ups of inactive accounts and notifications to managers.

**24. What is the difference between an API token and an OAuth service app for calling Okta APIs?**

An API token (sent with the `SSWS` scheme) is created by an administrator, has that administrator's permissions, and is revoked if it is not used for 30 days or if the administrator is deactivated. An OAuth 2.0 service app uses the client credentials flow, authenticating with a private key (Okta does not accept a client secret for calls to its own APIs), and is granted only the scopes it needs, such as `okta.users.read`. OAuth service apps are the better practice, because access is scoped and not tied to a person.

**25. What is the System Log, and how do you use it?**

The System Log records events in the org, such as sign-ins, MFA challenges, policy decisions, admin changes and provisioning. Each event has a type, an actor, a target, an outcome and debug details, and you can filter by expressions such as `eventType eq "user.session.start"`. Okta keeps System Log events for 90 days, so stream them to a SIEM for longer retention and alerting.

**26. What is the difference between event hooks and inline hooks?**

Event hooks are asynchronous: when an event happens, such as a user being deactivated, Okta sends a notification to your service, which reacts in its own time. Inline hooks are synchronous: Okta calls your service in the middle of a process and waits for a response that can change the outcome, for example adding claims to a token or checking a registration. Inline hooks are powerful but sit in the sign-in path, so they must be fast and reliable.

## Troubleshooting

**27. A user signs in to Okta but gets an error from a SAML application. How do you troubleshoot it?**

Check the System Log for the SSO event first, then capture the SAML response with a browser SAML tracer. Compare it with what the application expects: the assertion consumer service URL, the audience, the name ID format and value, attribute names, and the signing certificate. Also check that the user is assigned to the app and that clocks are in sync, because many errors come down to one mismatched value.

**28. A user was assigned an application but no account was created in it. What do you check?**

Confirm the assignment, directly or through a group, and that provisioning is enabled with "create users" turned on. Check that the API credentials for the integration are still valid and that required attributes are mapped and populated for this user. The provisioning tasks and System Log show the error, and once fixed you can retry the failed task.

## Scenario questions

**29. A user reports dozens of unexpected Okta Verify push notifications. What would you do?**

I would treat it as a likely MFA fatigue attack, which means the attacker probably has the password. I would reset the user's password, clear their sessions, and check the System Log for the source IP addresses, any successful sign-ins and any new authenticators the attacker may have enrolled. Then I would reduce the risk for everyone: turn on number challenge for Okta Verify push, move high-risk users and apps to FastPass or FIDO2, and use ThreatInsight and network zones to block suspicious sources.

**30. Your company wants to move 150 applications from AD FS to Okta. How would you plan it?**

I would start with an inventory of AD FS relying party trusts: protocol, owner, users, claim rules and how critical each app is. Apps with ready-made Okta integrations go first, starting with low-risk ones and a pilot group, then custom SAML and OIDC apps. I would recreate claim rules as attribute statements, test each app with its owner, keep AD FS running until the last app moves, and treat Microsoft 365 as a separately planned cutover.

**31. A senior executive has lost the phone with Okta Verify and needs access urgently while travelling. What would you do?**

I would not skip identity verification because the person is senior, because that is exactly what attackers rely on. I would verify them through a strong process, such as a video call with their manager or a known contact, then reset the Okta Verify authenticator and help them enrol another authenticator allowed by policy. I would also check the System Log for misuse and ask the device team to lock or wipe the lost phone.

**32. Design joiner, mover, leaver processes using Workday, Active Directory and Okta.**

Workday would be the profile source, so new hires create Okta users automatically and Okta creates their AD accounts through the agent. Group rules based on department, location and job would assign applications, with SCIM provisioning creating accounts in each app. Movers update in Workday, group rules recalculate and access follows the new job; leavers are deactivated in Okta on their termination date, which deprovisions their accounts. Okta Workflows handles the extras, such as notifying the manager and transferring files.

## Next steps

- Revise the terms with the [Okta cheat sheet](/resources/okta-cheat-sheet), and make sure you can explain [SAML vs OIDC](/articles/saml-vs-oidc-explained) clearly.
- Read [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained) before any interview that touches MFA policy.
- Check the [identity security certifications guide](/resources/identity-security-certifications-guide) if you plan to take the Okta Certified Professional or Administrator exam.
- For guided labs, real integrations and mock interviews, see the [Okta training](/okta-training) or [book a demo](/book-demo).

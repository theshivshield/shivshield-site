---
title: "Microsoft Entra ID interview questions: 34 questions with model answers"
description: "Microsoft Entra ID (formerly Azure Active Directory) interview questions by topic: hybrid identity, MFA, Conditional Access, apps, PIM, ID Governance, monitoring and scenarios."
kind: "interview-questions"
platform: "entra"
updated: 2026-10-26
---

These questions come up in interviews for identity engineer, Microsoft 365 and Azure administrator, and IAM analyst roles that involve Microsoft Entra ID (formerly Azure Active Directory). They are grouped by topic, and each has a short model answer to check yourself against.

**How to use this page:** answer each question out loud before you read the model answer. Interviewers often follow up with "how would you do that in the portal?" or "how would you check it?", so practise in a test tenant until you can find every setting and log mentioned here. Many questions also overlap with the SC-300 exam objectives.

## Fundamentals

**1. What is Microsoft Entra ID, and how is it different from Active Directory Domain Services?**

Entra ID is Microsoft's cloud identity service: it signs users in to Microsoft 365, Azure and other applications using modern protocols such as SAML, OpenID Connect and OAuth 2.0, and is managed through the portal and Microsoft Graph. Active Directory Domain Services (AD DS) is the on-premises directory, using Kerberos, NTLM and LDAP, with domain controllers, organisational units and Group Policy. Entra ID has no OUs or Group Policy, and most organisations run both, connected as a hybrid identity.

**2. What is the difference between Entra roles and Azure RBAC roles?**

Entra roles, such as Global Administrator or User Administrator, control what someone can do in Entra ID and Microsoft 365 services, such as managing users, groups and applications. Azure RBAC roles, such as Owner, Contributor and Reader, control access to Azure resources like subscriptions, resource groups and virtual machines. They are separate systems with separate scopes, which is a common source of confusion and a favourite interview question.

**3. What are administrative units?**

Administrative units are containers for users, groups or devices that let you scope an Entra role to a subset of the directory. For example, a service desk team in India can be given the Helpdesk Administrator role over an administrative unit holding only Indian users, so they cannot reset passwords anywhere else. They are the Entra ID answer to delegating administration by OU in AD.

**4. How does licensing affect identity features?**

The free tier covers core directory features, single sign-on and security defaults. Microsoft Entra ID P1 adds Conditional Access, dynamic groups and hybrid features such as password writeback, and P2 adds ID Protection risk-based access and Privileged Identity Management (PIM). Advanced governance features, such as lifecycle workflows, need Microsoft Entra ID Governance licences. Features move between tiers over time, so check Microsoft's current licensing pages before you design around one.

**5. What is the difference between member users and guest users?**

Members are normally the organisation's own staff, while guests are external users invited through B2B collaboration who sign in with their own identity, such as their home tenant account. Guests have more restricted default permissions in the directory. Cross-tenant access settings control collaboration with other Entra tenants, including whether you trust their MFA and device claims, so guests are not asked to register MFA again.

## Hybrid identity

**6. What is the difference between Entra Connect Sync and Entra Cloud Sync?**

Entra Connect Sync (formerly Azure AD Connect) is a Windows server application that synchronises AD to Entra ID, with a full sync engine that supports complex custom rules and a staging server for recovery. Entra Cloud Sync uses lightweight agents with the configuration held in the cloud, supports several agents for high availability, and suits scenarios such as multiple disconnected forests after an acquisition. Microsoft describes Cloud Sync as its strategic direction, develops new sync features primarily on it, and in 2026 began a phased transition of tenants from Connect Sync to Cloud Sync, notifying each organisation of its transition window. Check the current feature comparison when you plan, because tenants that rely on advanced Connect Sync features are moved later.

**7. Compare password hash synchronisation, pass-through authentication and federation.**

With password hash synchronisation (PHS), a hash of the AD password hash is synchronised to Entra ID, so users authenticate in the cloud, which is simple and resilient and enables leaked credential detection. With pass-through authentication (PTA), on-premises agents check the password against AD in real time, so on-premises account states and policies apply immediately. With federation, such as AD FS, authentication happens entirely on-premises, which is the most complex option, and Microsoft recommends moving federated domains to cloud authentication where possible.

**8. What is the source anchor, and what are soft match and hard match?**

The source anchor is an immutable value that links an AD object to its Entra ID object for life; by default it is stored in the `ms-DS-ConsistencyGuid` attribute. When an AD user is first synchronised and a cloud user already exists, a soft match links them by user principal name or primary SMTP address. A hard match links them by setting the cloud user's immutable ID to the source anchor value, which you use when soft matching is not possible. Since 1 June 2026, Entra ID blocks hard matching onto an existing cloud-managed user that holds a Microsoft Entra role, so an attacker who controls on-premises AD cannot take over a privileged cloud account that way.

**9. How do you trigger a sync and check sync health?**

On the Entra Connect server you can check the scheduler and start a delta sync with PowerShell:

```powershell
Import-Module ADSync
Get-ADSyncScheduler
Start-ADSyncSyncCycle -PolicyType Delta
```

The default cycle runs every 30 minutes, so you rarely need to force one except when testing. Sync errors appear in the Microsoft Entra admin center and in Entra Connect Health, and the Synchronization Service Manager on the server shows the detail of each run.

## Authentication

**10. What is the authentication methods policy?**

It is the central place to enable sign-in and MFA methods and target them at groups. Methods include Microsoft Authenticator (with number matching), passkeys and FIDO2 security keys, certificate-based authentication, Temporary Access Pass, hardware and software OATH tokens, SMS, voice and email one-time passcodes. Since 30 September 2025, methods can no longer be managed in the legacy MFA and SSPR policies, so this policy is where you manage them today. Windows Hello for Business is configured separately, usually through Intune or Group Policy. Two changes are worth mentioning in an interview: passkeys became the default sign-in experience from 1 September 2026, and Microsoft-provided SMS and voice delivery retires from 1 February 2027 (1 July 2027 for Global Administrators and external users), with a telephony provider from Microsoft Security Store as the option for organisations that still need SMS or voice.

**11. What is phishing-resistant MFA, and how do authentication strengths help?**

Phishing-resistant MFA uses methods bound to the real site or device, such as passkeys and FIDO2 security keys, Windows Hello for Business and certificate-based authentication, so a fake login page cannot capture and replay them. Authentication strengths are a Conditional Access grant control that specifies which methods are acceptable, with built-in strengths for MFA, passwordless MFA and phishing-resistant MFA. A common use is requiring phishing-resistant MFA for all administrator roles.

**12. What is the difference between security defaults and Conditional Access?**

Security defaults are a free, one-size-fits-all baseline: everyone registers for MFA, administrators are challenged for MFA, and legacy authentication is blocked. Conditional Access, which needs P1, lets you build targeted policies with conditions and exceptions. You cannot use both at once, so organisations turn off security defaults when they move to Conditional Access, and must make sure their policies cover at least the same protections.

**13. What are Temporary Access Pass and self-service password reset used for?**

A Temporary Access Pass (TAP) is a time-limited passcode an administrator issues so a user can sign in and register passwordless methods, or recover after losing their authenticator. Self-service password reset (SSPR) lets users reset their own passwords after proving their identity with registered methods. For hybrid users, password writeback sends the new password to AD, which is configured through Entra Connect or Cloud Sync.

## Conditional Access

**14. How are Conditional Access policies evaluated?**

Each policy is an if-then statement: if the assignments match (users, target resources and conditions such as location, device platform, client app and risk), then the access controls apply, either block or grant with requirements such as MFA or a compliant device, plus session controls. Policies are evaluated after the first authentication factor, and every policy that applies is enforced together. If any applicable policy blocks, access is blocked.

**15. What baseline Conditional Access policies would you set up?**

Require MFA for all users, with a phishing-resistant authentication strength for administrators. Block legacy authentication, which cannot do MFA. With P2, add risk-based policies, such as requiring MFA for risky sign-ins and a secure password change for high user risk, and where devices are managed, require compliant or hybrid joined devices for corporate data. Microsoft's policy templates are a good starting point, and every policy should exclude the emergency access accounts.

**16. What are emergency access (break-glass) accounts, and how do you manage them?**

They are at least two cloud-only accounts with Global Administrator rights, kept for when normal administrator access fails, for example because a Conditional Access policy locks everyone out or MFA is down. They are excluded from policies that could block them, protected with strong methods such as FIDO2 security keys stored securely, and never used day to day. Every sign-in to them should trigger an alert, and they should be tested regularly.

**17. How do you test a Conditional Access policy safely?**

Create it in report-only mode first, which evaluates and logs the result for every sign-in without enforcing it. Review the impact in the sign-in logs and the Conditional Access insights workbook, and use the What If tool to simulate specific users, applications and conditions. Only switch the policy on when you understand who it would affect, and roll it out to a pilot group first.

## Applications

**18. What is the difference between an app registration and an enterprise application?**

An app registration is the application object in the tenant where the app is developed: it defines the client ID, redirect URIs, credentials, API permissions and app roles. An enterprise application is the service principal, the local instance of the app in each tenant that uses it, where you manage user assignment, single sign-on, provisioning and consent. A multi-tenant app has one app registration but a service principal in every tenant that uses it.

**19. What is the difference between delegated and application permissions?**

Delegated permissions let an app act on behalf of a signed-in user, and it can never do more than that user can. Application permissions let an app act as itself with no user, often across the whole tenant, such as reading every mailbox, so they always need admin consent. Restricting user consent and using the admin consent workflow protects against illicit consent grant attacks, where users are tricked into approving malicious apps.

**20. What are managed identities?**

Managed identities give Azure resources, such as virtual machines, App Service and Functions, an identity in Entra ID without anyone handling secrets, because Azure manages the credentials. A system-assigned identity is tied to one resource and deleted with it, while a user-assigned identity is a standalone resource that can be shared. They are the preferred way for Azure workloads to access services such as Key Vault and Storage.

**21. How would you set up SAML single sign-on and provisioning for a gallery application?**

Add the application from the Entra gallery, open single sign-on and choose SAML, then enter the identifier (entity ID) and reply URL (assertion consumer service URL), and check the claims. Download the certificate or federation metadata, configure the application's side, assign users or groups, and test. For provisioning, set the mode to automatic, enter the application's SCIM endpoint and token, review attribute mappings and scoping, and check the provisioning logs after the first cycle.

## Privileged Identity Management and ID Governance

**22. What is the difference between eligible and active assignments in PIM?**

An active assignment gives the role permanently or for a fixed period, while an eligible assignment means the user must activate the role when they need it. Activation can require MFA, a justification, a ticket number and approval, and lasts only for a set number of hours. This turns standing administrator access into just-in-time access, and PIM also covers Azure resource roles and group membership through PIM for Groups.

**23. What are access reviews?**

Access reviews ask reviewers, such as group owners, managers or the users themselves, to confirm whether people still need access to groups, applications, access packages or privileged roles. Reviews can be recurring, show recommendations based on sign-in activity, and apply results automatically so denied access is removed. They are the main way to prove to auditors that access is checked regularly.

**24. What is entitlement management?**

Entitlement management lets you bundle groups, applications and SharePoint sites into access packages, held in catalogues. Each access package has policies that define who can request it, who approves, and when access expires or is reviewed. It works well for external users too: connected organisations can request access, and guests can be removed automatically when their last access package expires.

**25. What are lifecycle workflows?**

Lifecycle workflows automate joiner, mover and leaver tasks based on attributes such as the employee hire date and leave date. For example, before a start date a workflow can generate a Temporary Access Pass and send it to the manager, and on the last day it can remove group memberships and disable the account. They need Microsoft Entra ID Governance licences.

## Protection and monitoring

**26. What is the difference between user risk and sign-in risk in ID Protection?**

Sign-in risk is the probability that a particular sign-in is not by the account owner, based on detections such as anonymous IP addresses, atypical travel or unfamiliar sign-in properties. User risk is the probability that the account itself is compromised, based on detections such as leaked credentials. Typical responses are requiring MFA for risky sign-ins and a secure password change for risky users, and Microsoft recommends configuring these as Conditional Access policies.

**27. Which logs does Entra ID provide, and how long are they kept?**

The main logs are sign-in logs (interactive, non-interactive, service principal and managed identity sign-ins), audit logs for changes, and provisioning logs. In the portal, audit and sign-in logs are kept for seven days on the free tier and 30 days with P1 or P2. For longer retention and alerting, export them with diagnostic settings to a Log Analytics workspace, Microsoft Sentinel, a storage account or an event hub.

**28. How do you manage Entra ID with PowerShell?**

Use the Microsoft Graph PowerShell SDK, connecting with only the scopes you need:

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -Filter "accountEnabled eq false" -All | Select-Object DisplayName, UserPrincipalName
```

The MSOnline module was retired in 2025 and the AzureAD module is deprecated and past the end of its support period, so new scripts should use Microsoft Graph PowerShell (or the newer Microsoft Entra PowerShell module), and existing scripts should be migrated.

## Troubleshooting

**29. A user says they are blocked when signing in to an application. How do you investigate?**

Find the failed sign-in in the sign-in logs and read the error, for example AADSTS53003, which means access was blocked by Conditional Access. The Conditional Access tab shows which policies applied, which failed and why, such as the device not being compliant or the sign-in coming from an unexpected location. Use the What If tool to confirm the cause, then fix the device, the user's assignments or the policy, whichever is actually wrong.

**30. Entra Connect reports a duplicate attribute sync error. What do you do?**

A duplicate attribute error means the object's user principal name or one of its proxy addresses is already used by another object in Entra ID. Find both objects through the sync errors in the Microsoft Entra admin center or Entra Connect Health, decide which one is correct, and fix the value in on-premises AD, then the next sync clears the error. Before a first sync, Microsoft's IdFix tool helps find duplicates and invalid values in advance.

## Scenario questions

**31. ID Protection flags a password spray attack against your tenant. What would you do?**

I would identify the source IP addresses and targeted accounts from the sign-in logs and the risk detections, and check which accounts had a successful sign-in. For those, I would reset the password, revoke sessions with `Revoke-MgUserSignInSession`, and review their recent activity. Then I would close the gaps: make sure MFA applies everywhere, block legacy authentication, and use Microsoft Entra Password Protection to ban common passwords, including in on-premises AD.

**32. You find 25 Global Administrators in the tenant. What would you do?**

I would list who holds the role and what each person actually does with it. Most tasks map to less privileged roles, such as User Administrator, Helpdesk Administrator or Exchange Administrator, so I would assign those instead. The few people who need Global Administrator would get eligible assignments in PIM with MFA and approval, keeping the number under five as Microsoft recommends, plus the emergency access accounts. Recurring access reviews and PIM alerts would stop the number growing again.

**33. Your company acquires another company with its own Entra tenant. How would you give their staff access quickly and safely?**

In the short term I would use B2B collaboration with cross-tenant access settings that trust the other tenant's MFA and compliant device claims, so their staff can reach shared applications without new passwords. If they need to appear as members, cross-tenant synchronisation can provision them automatically. I would apply our Conditional Access baseline to their access from day one, and plan the longer-term decision on whether to merge tenants separately, because that is a much bigger project.

**34. A new Conditional Access policy has locked every administrator out of the tenant. What would you do?**

I would sign in with one of the emergency access accounts, which should be excluded from the policy for exactly this reason, and use the sign-in logs to confirm which policy caused the block. Then I would switch that policy to report-only or turn it off, check that administrators can sign in again, and find the mistake, for example a policy that targeted all users and all resources without excluding the emergency accounts. Afterwards I would fix the change process: new policies start in report-only mode, are checked with the What If tool and go to a pilot group first. I would also confirm that the alert on emergency account sign-ins fired, because if the emergency accounts had been caught by the policy too, the only way back in would have been through Microsoft support.

## Next steps

- Revise portal locations, roles and cmdlets with the [Entra ID cheat sheet](/resources/entra-id-cheat-sheet), and read [Azure AD is now Entra ID](/articles/azure-ad-is-now-entra-id) for the naming history.
- Read [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained), [designing Conditional Access policies](/articles/entra-conditional-access-policy-design) and [Just-in-time privileged access](/articles/just-in-time-privileged-access) for the concepts behind Conditional Access and PIM.
- If you are preparing for SC-300, see the [identity security certifications guide](/resources/identity-security-certifications-guide).
- For a guided tenant, labs and mock interviews, see the [Microsoft Entra ID training](/microsoft-entra-id-training) or [book a demo](/book-demo).

---
title: "Azure AD is now Microsoft Entra ID: what changed for administrators"
description: "Microsoft renamed Azure Active Directory as Microsoft Entra ID. What changed for administrators, what stayed the same, and what to update in scripts and runbooks."
date: 2026-10-04
updated: 2026-10-26
platform: "entra"
author: "ShivShield"
tags: ["entra-id", "azure-ad", "microsoft", "access-management"]
draft: false
---

On 11 July 2023, Microsoft announced that Azure Active Directory would be renamed **Microsoft Entra ID** ([Microsoft identity developer blog](https://devblogs.microsoft.com/identity/aad-rebrand/)). The new name started appearing across Microsoft's portals and documentation from 15 August 2023, and licence (SKU and service plan) display names changed on 1 October 2023.

Three years later, the old name has not disappeared. Job listings still ask for "Azure AD", older scripts still use AzureAD cmdlets, and plenty of runbooks still say "log in to the Azure AD portal". If you administer Microsoft Entra ID (formerly Azure Active Directory), or you are learning it, this article sets out what actually changed, what did not, and what you should update.

## What Microsoft renamed

The rename covered the product and its features. These are the mappings you will meet most often, taken from Microsoft's [new name guidance](https://learn.microsoft.com/en-us/entra/fundamentals/new-name):

| Previous name | Current name |
| --- | --- |
| Azure Active Directory (Azure AD) | Microsoft Entra ID |
| Azure AD Free / Premium P1 / Premium P2 | Microsoft Entra ID Free / P1 / P2 |
| Azure AD Connect, Azure AD Connect Sync | Microsoft Entra Connect, Microsoft Entra Connect Sync |
| Azure AD Conditional Access | Microsoft Entra Conditional Access |
| Azure AD multifactor authentication | Microsoft Entra multifactor authentication |
| Azure AD Identity Protection | Microsoft Entra ID Protection |
| Azure AD Privileged Identity Management | Microsoft Entra Privileged Identity Management |
| Azure AD application proxy | Microsoft Entra application proxy |
| Azure AD join, hybrid Azure AD join, Azure AD registered | Microsoft Entra join, Microsoft Entra hybrid join, Microsoft Entra registered |
| Azure AD Domain Services | Microsoft Entra Domain Services |
| Azure AD B2B | Microsoft Entra B2B |
| Azure AD External Identities | Microsoft Entra External ID |
| Azure AD audit and activity logs | Microsoft Entra audit and activity logs |

Microsoft's guidance also says to avoid the "AAD" acronym. Where a short form is unavoidable, it suggests "ME-ID". In practice, most people simply say "Entra ID" or "Entra".

## What did not change

The rename was a change of name, not of technology. Microsoft was explicit that existing login URLs, APIs, PowerShell cmdlets and authentication libraries stayed the same, and that existing deployments, configurations and integrations would keep working. Licensing plans, pricing and service levels were not changed by the rename.

In practical terms:

- **Sign-in endpoints** such as `login.microsoftonline.com` are the same. Your SAML and OIDC integrations did not need reconfiguring.
- **Tenant IDs, app registrations, enterprise applications, users and groups** were untouched.
- **Microsoft Graph** and the **Microsoft Authentication Library (MSAL)** kept their names.
- **Windows Server Active Directory**, **AD DS** and **AD FS** were not renamed. This matters: "Active Directory" on its own still means the on-premises directory service, which is a different product from Microsoft Entra ID.
- **Azure AD B2C** was not renamed. Microsoft has since stopped selling it to new customers (from 1 May 2025), and Microsoft Entra External ID is the direction for new customer identity projects.

## Microsoft Entra is a family, not one product

Part of the reason for the rename was to bring Microsoft's identity products under one brand. Microsoft Entra is the umbrella; Microsoft Entra ID is the directory and access management service inside it. Other members of the family include Microsoft Entra ID Governance (lifecycle workflows, access reviews and entitlement management), Microsoft Entra External ID, Microsoft Entra Verified ID, and the Global Secure Access products, Microsoft Entra Internet Access and Microsoft Entra Private Access.

The admin experience reflects this. The **Microsoft Entra admin center** at `entra.microsoft.com` is the main console for identity work, while the Azure portal still shows Microsoft Entra ID for administrators who live there. When someone says "go to Entra", they usually mean the admin center.

## The change that matters more: PowerShell

The rename itself did not break any scripts. A separate change did. Microsoft deprecated the older **MSOnline** and **AzureAD** PowerShell modules, which depend on legacy back-end services (the AzureAD module, for example, is built on the Azure AD Graph API), from 30 March 2024, with support limited to critical security fixes until 30 March 2025. MSOnline was then retired in stages from April 2025, and Microsoft's migration FAQ lists it as retired from 30 May 2025. The AzureAD module was given a separate, later retirement timeline, but it is past the end of its support, and the Azure AD Graph API it depends on reached the end of extended access on 31 August 2025, so treat both as retired: if a runbook still begins with `Connect-MsolService` or `Connect-AzureAD`, it needs rewriting ([Microsoft migration FAQ](https://learn.microsoft.com/en-us/powershell/azure/active-directory/migration-faq?view=azureadps-2.0)).

The replacements are:

- **Microsoft Graph PowerShell SDK**: the general-purpose module for everything in Microsoft Graph, including users, groups, applications and policies.
- **Microsoft Entra PowerShell**: a newer module from Microsoft focused on Entra administration, designed to make migrating from the AzureAD module easier.

A simple before and after:

```powershell
# Old: AzureAD module (retired)
Connect-AzureAD
Get-AzureADUser -ObjectId "priya@contoso.com"

# New: Microsoft Graph PowerShell SDK
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -UserId "priya@contoso.com" |
  Select-Object DisplayName, UserPrincipalName, AccountEnabled
```

Two habits help with the migration. First, ask for the narrowest permission scopes you need in `Connect-MgGraph` rather than consenting to broad permissions out of convenience. Second, for unattended scripts, use an app registration with certificate-based authentication or a managed identity instead of a stored user password.

## Other changes worth knowing about

Several things changed in Microsoft Entra ID around the same period. They are not part of the rename, but administrators often lump them together:

- **Authentication methods policy.** Microsoft has moved MFA and self-service password reset (SSPR) method settings into a single, unified authentication methods policy. From 30 September 2025, methods can no longer be managed in the legacy MFA and SSPR policies, so documentation that still points there is out of date.
- **Number matching** became the default for Microsoft Authenticator push notifications in May 2023, to reduce MFA fatigue attacks.
- **Mandatory MFA for Azure administration.** Microsoft enforces MFA in phases. Phase 1, from October 2024, covers the Azure portal, the Microsoft Entra admin center and the Intune admin center. Phase 2, rolling out gradually from 1 October 2025, covers create, update and delete operations through Azure CLI, Azure PowerShell, the Azure mobile app, infrastructure as code tools and the REST API. Postponement of phase 2 was only available until 1 July 2026, so check your tenant's status in Microsoft's [mandatory MFA documentation](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-mandatory-multifactor-authentication) and make sure automation uses workload identities rather than user accounts.
- **Azure AD Graph**, the older API behind the AzureAD module, was retired in stages between August 2024 and the end of extended access on 31 August 2025. Applications and scripts should use Microsoft Graph.
- **Passkeys by default and the end of Microsoft-provided SMS and voice.** From 1 September 2026, passkeys are the default sign-in experience, and from 1 February 2027 Microsoft stops providing SMS and voice delivery for authentication (1 July 2027 for Global Administrators and external users). Organisations that still need SMS or voice must use a telephony provider from Microsoft Security Store ([Microsoft Learn](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-sms-voice-retirement)).
- **From Connect Sync to Cloud Sync.** In 2026 Microsoft began a phased transition of tenants from Microsoft Entra Connect Sync to Microsoft Entra Cloud Sync, notifying each organisation of its transition window, and it now develops new sync features primarily on Cloud Sync.

## What administrators should update now

If you have not done a clean-up since the rename, here is a practical checklist:

1. **Runbooks and documentation.** Replace "Azure AD" with "Microsoft Entra ID", and update screenshots and navigation steps to the Microsoft Entra admin center.
2. **Scripts.** Search your repositories and scheduled tasks for `MSOnline`, `AzureAD`, `Connect-MsolService` and `Connect-AzureAD`, and migrate them.
3. **Licensing records.** Update procurement and asset records from Azure AD Premium P1 and P2 to Microsoft Entra ID P1 and P2, so that finance and IT are talking about the same thing.
4. **Architecture diagrams.** Label the cloud directory as Microsoft Entra ID and the on-premises directory as Active Directory, with Microsoft Entra Connect Sync or Cloud Sync between them, and note any planned move to Cloud Sync.
5. **MFA methods.** If users still rely on SMS or voice, plan their move to passkeys or Microsoft Authenticator before the February 2027 retirement.
6. **Training material.** Make sure new starters learn the current names, while still recognising the old ones in older tickets.

## How to describe your skills

Recruiters and applicant tracking systems still search for both names. Use both on your resume:

> Access management: Microsoft Entra ID (formerly Azure Active Directory), including Conditional Access, Privileged Identity Management, Microsoft Entra Connect and enterprise application SSO.

On LinkedIn, list "Microsoft Entra ID" and "Azure Active Directory" as separate skills. The relevant Microsoft certification is SC-300 (Microsoft Identity and Access Administrator), which is built around Microsoft Entra; check Microsoft Learn for the current skills outline before you study.

## A common interview question

"What is the difference between Active Directory and Microsoft Entra ID?" comes up in almost every Microsoft identity interview. A good short answer: Active Directory Domain Services is the on-premises directory that uses Kerberos, LDAP and Group Policy to manage domain-joined computers and users. Microsoft Entra ID is a cloud identity service that uses web protocols such as SAML 2.0, OAuth 2.0 and OpenID Connect to sign users in to cloud applications. Many organisations run both, synchronised with Microsoft Entra Connect. The rename made this distinction clearer, because the cloud product no longer shares a name with the on-premises one.

## Next steps

- Keep the [Microsoft Entra ID cheat sheet](/resources/entra-id-cheat-sheet) open while you update your runbooks, and review your policies against [designing Conditional Access policies](/articles/entra-conditional-access-policy-design).
- Test yourself with the [Microsoft Entra ID interview questions](/resources/entra-id-interview-questions).
- Learn how sign-in works under the hood in [SAML vs OIDC explained](/articles/saml-vs-oidc-explained), and how to strengthen it in [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- For structured, lab-based learning, see our [Microsoft Entra ID training](/microsoft-entra-id-training).

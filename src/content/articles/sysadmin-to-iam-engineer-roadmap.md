---
title: "From system administrator to IAM engineer: a six-month plan"
description: "A month-by-month plan for system administrators moving into IAM engineering: core concepts, a home lab, one platform in depth, a portfolio and the job search."
date: 2026-09-22
platform: "general"
author: "ShivShield"
tags: ["careers", "iam", "roadmap", "home-lab"]
draft: false
---

If you are a Windows or Linux system administrator, you are closer to an identity and access management (IAM) role than you might think. You already create accounts, manage groups, reset passwords, troubleshoot logins, look after service accounts and argue with people about who should have admin rights. IAM engineering takes those tasks, adds standards, automation and governance, and turns them into a specialism.

This plan breaks the move into six months. It assumes you are working full time and can give it around eight to ten hours a week. That is our planning assumption, not a rule: if you have more time, move faster; if you have less, stretch each month. What matters is finishing each stage with something you can show.

## What you already bring

Before learning anything new, recognise what transfers directly:

| Sysadmin skill | How it is used in IAM |
| --- | --- |
| Active Directory users, groups and OUs | The source directory for most enterprise identity platforms |
| Group Policy and delegation | Understanding least privilege and admin tiering |
| Service accounts | A core PAM and machine identity concern |
| DNS, certificates and TLS | Essential for federation, SSO and connector troubleshooting |
| PowerShell or Bash scripting | Automating provisioning, reports and API calls |
| Change management and incident handling | How identity changes are made safely in production |
| Reading logs under pressure | Diagnosing failed sign-ins, provisioning errors and session issues |

On your resume, these are not "just sysadmin work". They are the foundation of identity operations.

## Before you start: pick a direction

Identity security has three main pillars, explained in detail in [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained):

- **Access management**: SSO, MFA and conditional access, with platforms such as Okta and Microsoft Entra ID (formerly Azure Active Directory).
- **Identity governance and administration (IGA)**: joiner, mover and leaver processes, provisioning and access reviews, with platforms such as SailPoint.
- **Privileged access management (PAM)**: vaulting, rotation and session control for admin accounts, with platforms such as Idira (formerly CyberArk) and BeyondTrust.

You do not have to decide on day one, but by the end of month three you should choose one to go deep on. Many sysadmins find PAM the most natural fit, while those with Microsoft 365 experience often start with Entra ID.

## Month 1: identity fundamentals

Goal: understand the concepts well enough to explain them to a non-technical manager.

Study these topics:

- Identification, authentication and authorisation, and why they are different.
- Authentication factors and MFA, including why some methods can be phished.
- Directories and protocols you already half-know: LDAP and Kerberos.
- Federation and SSO: SAML 2.0, OAuth 2.0 and OpenID Connect.
- Provisioning standards, especially SCIM.
- Access models: role-based (RBAC) and attribute-based (ABAC) access control, least privilege and separation of duties.
- The joiner, mover, leaver lifecycle.

**Deliverable:** a one-page glossary in your own words, and a diagram of how a user signs in to a SaaS app through SSO. If you cannot draw it, you do not understand it yet.

## Month 2: build a home lab

Goal: a small environment you can break and fix.

A practical lab for IAM learning includes:

- A Windows Server virtual machine running Active Directory Domain Services, with a few OUs, users and groups.
- A Linux virtual machine for SSH targets and basic service account work.
- A Microsoft Entra tenant for cloud identity practice. Microsoft's options for trial and developer tenants change from time to time, so check what is currently available to you.
- A free Okta account for developers or integrators. Again, check Okta's developer site for the current plan.
- A simple web application that supports SAML or OIDC, or a test application from your IdP's integration catalogue.

Our [home lab guide](/resources/home-lab-guide) walks through a sensible setup. Keep the lab documented from the start: what you built, why, and what broke.

**Deliverable:** a working lab and a short write-up of its design.

## Month 3: access management hands-on

Goal: do the tasks a junior IAM engineer does in their first months.

In your lab:

1. Synchronise users from Active Directory to Microsoft Entra ID with Microsoft Entra Cloud Sync (the path Microsoft now recommends for most organisations) or Connect Sync.
2. Configure one SAML application and one OIDC application for SSO, in Entra ID, Okta or both.
3. Enable MFA, ideally with passkeys, and write a simple Conditional Access policy or Okta app sign-in policy.
4. Break things on purpose: change a redirect URI, expire a certificate, and practise reading the sign-in logs to find the cause.
5. Automate one repetitive task with Microsoft Graph PowerShell, for example a report of disabled accounts:

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -Filter "accountEnabled eq false" -All -Property DisplayName, UserPrincipalName, AccountEnabled |
  Select-Object DisplayName, UserPrincipalName |
  Export-Csv -Path .\disabled-users.csv -NoTypeInformation
```

**Deliverable:** notes and screenshots for each integration, plus your script. By the end of this month, choose your specialism for month four.

## Month 4: go deep on one platform

Goal: real depth in one platform that employers in your target market use.

Search job listings in your city and target countries, and count which platforms appear most. Then pick one and work through its core tasks:

- **PAM (Idira or BeyondTrust):** install or access a lab environment, onboard Windows and Linux accounts, set up automatic password rotation, record a privileged session and troubleshoot a failed password change.
- **IGA (SailPoint Identity Security Cloud or IdentityIQ):** connect an authoritative source, build identity attributes with transforms, provision an account to a target, configure an access request and run an access review.
- **Access management (Okta or Entra ID):** go beyond basic SSO into lifecycle provisioning with SCIM, group rules, device-aware policies, Privileged Identity Management in Entra or workflows in Okta.

Vendor trials and sandboxes vary, and some enterprise PAM and IGA products are hard to get hands-on access to on your own. This is one reason structured training with provided lab environments is popular for these platforms.

**Deliverable:** a step-by-step runbook for one complete task on your chosen platform, written as if for a new colleague.

## Month 5: automation and a portfolio

Goal: show that you can do more than click through a console.

- Learn the platform's API: authenticate, list objects and make one controlled change.
- Script one joiner, mover or leaver step end to end, such as creating a user in AD from a CSV file and assigning groups based on department.
- Write two or three short articles or posts on what you learned, such as "Why my SAML integration failed and how I fixed it".
- Put scripts and documentation in a public repository, with every secret, tenant name and internal detail removed.

**Deliverable:** a small, tidy portfolio you can link from your resume.

## Month 6: certification and job search

Goal: credentials, a resume that speaks identity, and interview practice.

**Certification.** One relevant certification helps your resume get past filters. Choose one that matches your specialism, for example SC-300 (Microsoft Identity and Access Administrator), Okta Certified Professional, CyberArk Defender, or a SailPoint certification such as the SailPoint Certified Identity Security Engineer. The [identity security certifications guide](/resources/identity-security-certifications-guide) compares the options. Check the vendor's site for current exam details before booking.

**Resume.** Rewrite your sysadmin experience in identity terms. "Managed AD accounts" becomes "Administered Active Directory identities for a large user base, including group-based access, service account management and access clean-ups." Only claim what you did, and be ready to talk about it.

**Applications.** Realistic first roles include IAM analyst, IAM administrator, identity operations engineer, PAM administrator and junior IGA engineer. Do not overlook an internal move: your current employer already trusts you, and its identity team may welcome someone who understands the infrastructure.

**Interview practice.** Practise explaining SSO, MFA, least privilege and the joiner, mover, leaver lifecycle out loud. Use the interview question sets for your platform.

## Mistakes to avoid

- **Collecting certificates without hands-on practice.** Interviewers quickly find out whether you have done the work.
- **Trying to learn every platform at once.** Depth in one beats a shallow tour of five.
- **Skipping fundamentals.** Platform skills date quickly; protocols and principles last much longer.
- **Ignoring communication.** IAM engineers spend a lot of time with application owners, auditors and managers. Explaining access decisions clearly is part of the job.
- **Neglecting scripting.** Automation is what lifts an engineer above an administrator.

## Next steps

- Read the full [identity security career roadmap](/resources/identity-security-career-roadmap) for longer-term progression.
- Start month one with the [identity security glossary](/resources/identity-security-glossary).
- Set up your environment with the [home lab guide](/resources/home-lab-guide).
- When you are ready to specialise, explore our [Idira (CyberArk) training](/idira-cyberark-training), [BeyondTrust training](/beyondtrust-training), [SailPoint training](/sailpoint-training), [Okta training](/okta-training) or [Microsoft Entra ID training](/microsoft-entra-id-training), or [book a demo](/book-demo) to talk through your plan.

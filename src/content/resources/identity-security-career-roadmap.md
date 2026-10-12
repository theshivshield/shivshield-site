---
title: "Identity security career roadmap: roles, skills, first platform and interviews"
description: "A practical roadmap into identity security: the main roles, a skills ladder from foundations to architecture, which platform to learn first, building a portfolio and preparing for interviews."
kind: "guide"
platform: "general"
updated: 2026-10-12
---

Identity security is one of the most practical ways into cyber security for people who already work in IT. Every organisation has to control who can sign in, what they can reach and what the most powerful accounts can do. The people who build and run those controls come from system administration, help desks, development, networking and audit.

This guide sets out the main roles, the skills you need at each stage, how to choose your first platform, how to prove your skills without a job title that says "IAM", and how to prepare for interviews. It applies whether you are in India and targeting local or global employers, or working elsewhere.

## The three areas of identity security

Most roles sit in one of three areas, and senior roles span all three:

- **Privileged access management (PAM):** controlling the accounts that can change systems, such as domain administrators, root and database owners. Typical platforms: Idira (formerly CyberArk) and BeyondTrust.
- **Identity governance and administration (IGA):** who should have what access, joiner-mover-leaver processes, access requests and access reviews. Typical platform: SailPoint.
- **Access management (AM):** sign-in, single sign-on (SSO), multi-factor authentication (MFA) and Conditional Access. Typical platforms: Okta and Microsoft Entra ID (formerly Azure Active Directory).

If these feel blurred, read [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained) first.

## The main roles

| Role | What you do day to day | Platforms you will meet | Good starting background |
|---|---|---|---|
| IAM analyst or administrator | Access requests, account issues, joiner and leaver tasks, basic reports | Entra ID, Okta, AD, IGA consoles | Service desk, AD administration |
| Access management (SSO) engineer | Onboard apps to SSO, design MFA and Conditional Access, troubleshoot sign-in | Okta, Entra ID | Microsoft 365 or web application support |
| PAM engineer | Install and run the vault, onboard privileged accounts, session recording, rotation failures | Idira, BeyondTrust | Windows, Linux or infrastructure administration |
| IGA engineer or developer | Connect sources, build identity lifecycles, roles, certifications and custom logic | SailPoint Identity Security Cloud (formerly IdentityNow) and IdentityIQ | Developers, AD administrators with scripting skills |
| CIAM engineer | Sign-up and sign-in for customers, social login, APIs | Auth0 (part of Okta), Microsoft Entra External ID | Web and mobile developers |
| Access governance analyst | Run access reviews, separation of duties checks and audit evidence | IGA platforms, spreadsheets, GRC tools | Audit, risk or compliance |
| Identity security analyst | Investigate identity-based attacks and risky sign-ins | Entra ID Protection, Okta System Log, SIEM, PAM threat analytics | Security operations |
| IAM consultant | Deliver projects for clients: requirements, design, build, handover | Several, depending on the partner | Any of the above plus client skills |
| IAM architect | Design identity across PAM, IGA and AM; standards, roadmaps and risk decisions | All of them, plus cloud IAM | Several years in two or more areas |

Job titles vary widely. "IAM engineer" can mean any of the above, so read the responsibilities, not just the title.

## The skills ladder

Think of your progress as five levels. You do not need to finish one level completely before starting the next, but gaps in the lower levels show up quickly in interviews and on the job.

### Level 1: IT foundations

- Windows Server and Active Directory: users, groups, organisational units, Group Policy, service accounts, Kerberos and NTLM basics.
- Linux basics: users, `sudo`, SSH keys, file permissions, services.
- Networking: DNS, TCP and UDP ports, firewalls, load balancers, proxies.
- TLS and certificates: what a certificate chain is, why expiry breaks sign-in.
- Scripting: enough PowerShell to read and change a script, and basic Python or Bash.

**You are ready to move on when** you can build a small AD domain from scratch and explain what happens when a user logs on.

### Level 2: identity concepts

- Authentication and authorisation, and why they are different.
- MFA, and what makes it phishing-resistant ([phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained)).
- Federation protocols: SAML, OpenID Connect (OIDC) and OAuth 2.0 ([SAML vs OIDC explained](/articles/saml-vs-oidc-explained)).
- Provisioning: SCIM, connectors and authoritative sources.
- Least privilege, just-in-time access, role-based and attribute-based access control.
- Joiner-mover-leaver, access reviews and separation of duties.
- Types of privileged account: domain, local, service, application and cloud.

**You are ready to move on when** you can explain these to a non-technical manager and draw a sign-in flow from memory. The [identity security glossary](/resources/identity-security-glossary) is a good checklist.

### Level 3: one platform in depth

Pick one platform and learn it the way an engineer uses it, not just the way a user sees it: install or configure it, onboard real targets, break it and fix it, read its logs, upgrade it. Depth in one platform beats a shallow tour of five.

**You are ready to move on when** you can complete common tasks without a guide and troubleshoot the usual failures using the logs.

### Level 4: engineering and automation

- REST APIs and authentication to them (API keys, OAuth client credentials).
- Automation in PowerShell or Python: bulk onboarding, reports, health checks.
- Platform-specific code: transforms and BeanShell rules for SailPoint, Workflows and hooks for Okta, Graph for Entra ID.
- Configuration as code: Terraform providers for Okta and Entra ID, version control, peer review.
- Logging: getting identity events into a SIEM and writing useful alerts.

### Level 5: architecture and leadership

- Designing across PAM, IGA and AM so they work as one programme.
- Cloud identity: AWS IAM, Azure role-based access control, workload and machine identities.
- Zero trust principles applied to identity.
- Writing standards, estimating projects and explaining risk in business terms.
- Mentoring and leading a team.

## Which platform to learn first

There is no single best answer. Choose the platform that builds on what you already know and that employers in your target market ask for.

| Your background | Good first platform | Why |
|---|---|---|
| Windows or AD administrator | Idira or Entra ID | You already understand the targets PAM protects, and Entra ID extends your AD knowledge |
| Microsoft 365 or Azure administrator | Entra ID | You already use the admin centre; Conditional Access and PIM are the next step |
| Service desk | Entra ID or Okta | Account and sign-in issues are already your daily work |
| Linux, network or infrastructure engineer | Idira or BeyondTrust | Rotation, session management and SSH access build on your skills |
| Java or web developer | SailPoint, or Okta for developer-heavy roles | IdentityIQ uses Java and BeanShell; Okta and OIDC suit application developers |
| Audit, risk or compliance | SailPoint (IGA concepts) | Access reviews and separation of duties match your experience |

Two practical checks before you commit:

1. **Search job listings** in the cities or countries you are targeting. Note which platforms appear most often in roles one step above your current level.
2. **Check access to a lab.** Okta and Entra ID have free or low-cost options for practice. PAM and IGA platforms are licensed software, so plan how you will get hands-on time, through your employer, a training provider or a vendor programme.

Entra ID is worth learning alongside any other choice, because almost every organisation that uses Microsoft 365 uses it. Once you are confident in one area, add a second from a different area, for example PAM plus access management, which makes you far more useful on real projects.

## Build a portfolio

Employers want evidence that you can do the work. If your current title does not say "IAM", a portfolio is how you show it.

**What to include**

- **Lab write-ups:** what you built, a diagram, what went wrong and how you fixed it. Troubleshooting stories are more convincing than screenshots of success.
- **Scripts on GitHub:** a Graph PowerShell report of users without MFA, an Okta API script that lists inactive users, a set of SailPoint transforms with explanations. Use synthetic data and never commit secrets.
- **Runbooks:** short, numbered procedures such as "rotate a PAM component's credential file" or "onboard a SAML app to SSO".
- **Short explainers:** LinkedIn posts or blog articles explaining one concept clearly. Teaching shows understanding.

**Project ideas**

| Project | Shows |
|---|---|
| AD domain synced to a free Entra tenant, with Conditional Access policies designed in report-only mode during a P1 or P2 trial (Conditional Access is not in Entra ID Free) | Hybrid identity and policy design |
| Three apps connected to Okta with SAML and OIDC, plus a SCIM test app | SSO and provisioning |
| A PAM lab that rotates a Windows local admin password and records an RDP session | Core PAM operations |
| A set of transforms that build a username and lifecycle state from fake HR data | IGA logic |
| An Okta Workflows leaver process that notifies the manager and removes access (the free Integrator plan allows a small number of flows) | Automation |

**Respect confidentiality.** Never publish your employer's configuration, host names, screenshots with real names or anything covered by an NDA. Rebuild it in your lab with made-up data instead.

## Your home lab

A home lab is where you get the hands-on time that turns concepts into skills. At minimum you want a small AD domain, a free cloud identity tenant and one or two target servers. The [home lab guide](/resources/home-lab-guide) covers hardware, cloud options, free tenants, snapshots and the safety rules.

## Interview preparation

**What interviewers test**

1. **Fundamentals:** protocols, MFA, Kerberos, least privilege, joiner-mover-leaver.
2. **Platform depth:** components, objects and how they connect.
3. **Troubleshooting:** "Sign-in fails for one app, what do you check?"
4. **Scenarios:** "A vendor needs access to a production server for a week."
5. **Communication:** whether you can explain clearly to a non-specialist.

**How to prepare**

- Work through the question banks for your platform: [Idira](/resources/idira-interview-questions), [BeyondTrust](/resources/beyondtrust-interview-questions), [SailPoint](/resources/sailpoint-interview-questions), [Okta](/resources/okta-interview-questions) and [Entra ID](/resources/entra-id-interview-questions). Answer out loud before reading the model answers.
- Prepare five or six short stories using situation, task, action and result: a difficult outage, an automation you built, a time you pushed back on risky access, a project you delivered.
- Use one troubleshooting method every time: define the scope, check recent changes, read the logs, test a fix, then prevent a repeat.
- Practise drawing an architecture on a whiteboard or a shared screen while talking.
- Do at least one mock interview with someone who works in the field.
- Be honest about lab versus production experience. "I have done this in my lab, and here is what I learned" is a strong answer. Overclaiming is not.
- Prepare questions for them: which platforms and versions they run, how the team splits work, what the first three months look like.

## A sample six-month plan

For someone working full-time and studying in evenings and at weekends:

| Month | Focus |
|---|---|
| 1 | Foundations review, build the AD domain in your lab |
| 2 | Identity concepts and protocols, connect a free cloud tenant |
| 3 and 4 | Your first platform in depth: course or structured study, daily lab time |
| 5 | Automation and a portfolio project, first write-ups published |
| 6 | Interview preparation, certification if it suits your target roles, applications |

Adjust the pace to your life. Steady weekly progress matters more than intensity.

## Next steps

- Read the [sysadmin to IAM engineer roadmap](/articles/sysadmin-to-iam-engineer-roadmap) if you are coming from system administration.
- Decide whether a certification will help with the [identity security certifications guide](/resources/identity-security-certifications-guide).
- Start your lab with the [home lab guide](/resources/home-lab-guide).
- Explore the courses: [Idira (formerly CyberArk)](/idira-cyberark-training), [BeyondTrust](/beyondtrust-training), [SailPoint](/sailpoint-training), [Okta](/okta-training) and [Microsoft Entra ID](/microsoft-entra-id-training), or [book a demo](/book-demo) to talk through which path suits you.

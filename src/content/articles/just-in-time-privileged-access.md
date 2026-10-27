---
title: "Just-in-time privileged access: why standing admin rights are the real risk"
description: "Why always-on admin rights are a security risk, how just-in-time privileged access works, and how Entra PIM, Idira and BeyondTrust put it into practice."
date: 2026-09-18
platform: "general"
author: "ShivShield"
tags: ["pam", "just-in-time", "zero-standing-privilege", "entra-id"]
draft: false
---

Most organisations know which of their accounts are powerful. The harder question is: how many of those accounts are powerful **right now**, while nobody is using them?

In many environments the honest answer is "all of them". Domain admin group memberships, Global Administrator roles, root access and cloud owner permissions stay switched on 24 hours a day, even though the people who hold them use them for a small fraction of that time. This is **standing privilege**, and it is one of the biggest gaps between how privileged access is supposed to work and how it often does.

**Just-in-time (JIT) privileged access** closes that gap by granting privilege only when it is needed, for as long as it is needed, and then removing it automatically. This article explains why standing privilege is the real risk, the different ways JIT is implemented, and what it looks like in Microsoft Entra, Idira (formerly CyberArk) and BeyondTrust.

## What standing privilege looks like

Standing privilege is any powerful access that exists permanently, whether or not it is being used. Common examples:

- Administrators who are permanent members of Domain Admins or Enterprise Admins.
- Users with permanently active Global Administrator or other high-impact roles in Microsoft Entra ID (formerly Azure Active Directory).
- Engineers with permanent Owner rights on cloud subscriptions or accounts.
- IT staff who are local administrators on every workstation "for convenience".
- Shared admin passwords that do not change, known by several people.

Each of these was usually granted for a good reason. The problem is that it was never taken away.

## Why standing privilege is the real risk

### Attackers go after it

Modern attacks rarely break encryption or exploit exotic flaws to reach their goal. They steal or abuse identities. An attacker who phishes an administrator, steals a session token, or extracts credentials from a compromised machine gets whatever that identity has at that moment. If the administrator has standing Global Administrator rights, so does the attacker, immediately.

With JIT, the same stolen identity has very little privilege most of the time. To do damage, the attacker must also pass an activation step that can require fresh MFA, an approval, a ticket number or a specific device. That buys time and creates alerts.

### Mistakes are bigger

Not every incident is malicious. An administrator who is permanently privileged can run a destructive script in the wrong window or apply a change to the wrong tenant. When privilege must be activated for a task, people are more aware of when they are holding it.

### Privilege creep

When people change roles, their old access often stays. Over time, long-serving staff accumulate far more access than any one job needs. Standing privileges make this creep invisible; JIT makes every use of privilege a deliberate event.

### Audit and accountability

Auditors want to know who had privileged access, when and why. With standing privilege, the answer is "these people, all the time". With JIT, every activation has a timestamp, a justification and often an approver, which makes evidence far easier to produce.

## Three ways to deliver just-in-time access

"Just in time" covers several technical patterns. It helps to know which one you are looking at.

### 1. Eligible roles that are activated

The user has an **eligible** assignment to a privileged role but does not hold it until they activate it. Activation lasts for a limited time, then the role is removed. Microsoft Entra Privileged Identity Management (PIM) is the best-known example.

### 2. Time-limited credential checkout

The privileged account itself always exists, but its credential is locked in a vault. A user requests access, possibly with approval, and gets to use the account for a set window, ideally through a recorded session without seeing the password. After the window, the password is rotated so it cannot be reused. This is the classic PAM vault model, made just in time by approval workflows, exclusive access and rotation after use.

### 3. Ephemeral access (zero standing privilege)

Nothing privileged exists until it is needed. When a user needs access, the platform creates a temporary account, a short-lived certificate, or a temporary group or cloud role assignment, and removes it at the end. This is often called **zero standing privilege (ZSP)** and is increasingly common for cloud consoles, Kubernetes and Linux infrastructure.

On endpoints, the equivalent idea is **application elevation**: users have no local admin rights, and endpoint privilege management software elevates specific approved applications when needed.

## What good JIT controls include

Whichever pattern you use, a well-designed JIT control has:

- **A clear request**, with justification and, where useful, a ticket reference.
- **Strong authentication at activation**, preferably phishing-resistant MFA.
- **Approval** for the highest-risk roles, without making every request wait for a human.
- **A short, appropriate time limit**, with automatic removal.
- **Narrow scope**, so activating access to one server does not grant access to all of them.
- **Monitoring and recording** during the elevated window.
- **Logging** that feeds your SIEM, so unusual activations raise alerts.

## How the main platforms do it

### Microsoft Entra Privileged Identity Management

PIM lets you make users **eligible** for Microsoft Entra roles, Azure resource roles and group memberships (PIM for Groups). Role settings control how activation works: maximum activation duration, whether MFA or a Conditional Access authentication context is required, whether justification or ticket information is required, and whether approval is needed. PIM also supports access reviews of who remains eligible. It requires a Microsoft Entra ID P2 or Microsoft Entra ID Governance licence ([Microsoft Learn](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-getting-started)).

A useful first step is to list currently active directory role assignments, then look for permanent ones that could be converted to eligible:

```powershell
Connect-MgGraph -Scopes "RoleManagement.Read.Directory"

# Currently active role assignments (permanent ones, plus any eligible roles activated right now)
Get-MgRoleManagementDirectoryRoleAssignment -All -ExpandProperty RoleDefinition |
  Select-Object PrincipalId, @{ Name = "Role"; Expression = { $_.RoleDefinition.DisplayName } } |
  Sort-Object Role
```

Cross-check the results in Privileged Identity Management in the Microsoft Entra admin center before changing anything, and leave your emergency access accounts out of scope.

### Idira

In Idira's vault-based PAM, JIT is built from Master Policy and platform settings: **dual control** (approval before use), **exclusive access** (only one user at a time, with check-out and check-in), and **one-time passwords** (rotation after each use). Combined with Privileged Session Manager, users work through recorded sessions without ever seeing the credential. Idira PAM can also grant just-in-time access to some targets without a shared vaulted account, for example through short-lived SSH certificates on Linux; check the current documentation for which target types your edition supports.

The wider Idira platform puts **zero standing privileges and just-in-time elevation** at the centre of its design for cloud, infrastructure and web applications, with privileges created at the moment of use rather than kept permanently. In the Idira documentation, Secure Infrastructure Access and Secure Cloud Access are the services that apply this to servers and to cloud consoles. Endpoint Privilege Manager applies the same idea on workstations and servers by removing local admin rights, elevating specific applications under policy and, on request, granting temporary elevation for a fixed period.

### BeyondTrust

In BeyondTrust Password Safe, users request access to managed accounts or sessions, requests can require approval, and access is released for a limited period. Passwords can be rotated after release so that a checked-out credential does not stay valid. **Entitle**, which BeyondTrust acquired in 2024, provides just-in-time access requests for cloud and SaaS permissions, granting and removing entitlements automatically. **Endpoint Privilege Management** removes local admin rights on Windows, Mac, Unix and Linux and elevates approved applications instead.

### Okta

Okta offers just-in-time patterns through Okta Privileged Access, which covers access to servers among other resources, and through time-bound access requests in Okta Identity Governance. If your organisation uses Okta as its main identity platform, these are worth evaluating alongside dedicated PAM tools.

## What JIT does not solve

JIT is powerful, but it is not a complete answer:

- **Activated sessions can still be hijacked.** If an attacker controls the administrator's device during an elevation window, they inherit the privilege. Protect admin workstations and use phishing-resistant MFA.
- **Over-broad roles stay over-broad.** Activating Global Administrator for one hour is better than holding it permanently, but a smaller role would be better still.
- **Emergency access accounts must stay standing.** You need a small number of break-glass accounts that are permanently assigned and do not depend on PIM activation, federation or the same MFA setup as everyone else. Protect them with strong, separate controls (Microsoft now recommends phishing-resistant methods such as passkeys or certificate-based authentication for them) and alert on every use.
- **Machine identities need different tools.** Service accounts, scripts and pipelines cannot click "activate". They need secrets management, credential rotation and workload identity.
- **Approval fatigue is real.** If every request needs a manager's approval at midnight, people will find workarounds. Reserve approval for the highest-risk access.

## A practical rollout plan

1. **Inventory** privileged accounts, roles and group memberships across directories, cloud platforms and servers.
2. **Classify** them by impact. Start with the access that would cause the most damage if abused.
3. **Convert** the highest tier first, such as Global Administrator and Domain Admins, to eligible or vaulted access.
4. **Set activation rules**: phishing-resistant MFA, justification, short durations and approval only where it is justified.
5. **Keep break-glass accounts** outside the system, documented and monitored.
6. **Measure** activations and failed requests, and adjust durations and scopes based on real use.
7. **Expand** to the next tier, including cloud subscriptions, servers and endpoints.

## Next steps

- Learn the vocabulary in the [identity security glossary](/resources/identity-security-glossary).
- Compare the PAM platforms in [Idira (formerly CyberArk) vs BeyondTrust](/articles/cyberark-vs-beyondtrust).
- Make activation stronger with [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- Practise JIT configuration hands-on in our [Idira (CyberArk) training](/idira-cyberark-training), [BeyondTrust training](/beyondtrust-training) or [Microsoft Entra ID training](/microsoft-entra-id-training).

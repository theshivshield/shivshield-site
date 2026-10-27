---
title: "Build an identity security home lab on a budget"
description: "How to build an identity security home lab cheaply: your own hardware or the cloud, a Windows AD domain, free Okta and Microsoft tenants, snapshots and the safety rules that keep it legal and safe."
kind: "guide"
platform: "general"
updated: 2026-10-26
---

You learn identity security by doing it: building a domain, connecting it to a cloud identity provider, onboarding accounts, breaking sign-in and fixing it. A home lab gives you a place to do that without risking anyone's production systems, and it gives you material for your portfolio and your interview answers.

This guide shows how to build a useful lab on a budget, using either a computer you own or a small amount of cloud spending, plus free cloud identity tenants.

## What your lab needs

A good identity lab has three layers:

1. **An on-premises directory:** a Windows Active Directory (AD) domain with users, groups, service accounts and a couple of servers. Almost every identity platform connects to AD.
2. **A cloud identity provider:** a free Okta org and a Microsoft Entra ID (formerly Azure Active Directory) tenant, so you can practise SSO, MFA, provisioning and hybrid sync.
3. **Targets and tools:** Windows and Linux servers that a PAM tool can manage, and apps you can connect to SSO.

Start with the first two. Add the third as you pick a platform to specialise in.

## Option 1: your own hardware

**What you need**

| Component | Minimum that works | Comfortable |
|---|---|---|
| RAM | 16 GB (a domain controller, one server and one client, run a few at a time) | 32 GB or more, especially if you will install PAM or IGA software |
| Storage | 256 GB SSD free | 500 GB or more on SSD |
| CPU | A recent 4-core processor with virtualisation enabled in the BIOS or UEFI | 6 cores or more |

A refurbished business desktop or a second-hand mini PC with extra RAM is often the cheapest way to get a dedicated lab machine. If you use your everyday laptop, close the lab VMs when you are not using them.

**Hypervisor choices**

| Hypervisor | Notes |
|---|---|
| Hyper-V | Built into Windows Pro, Enterprise and Education editions. Supports virtual TPM, which Windows 11 guests need |
| VMware Workstation Pro | Now free to download from Broadcom; check the current licence terms |
| VirtualBox | Free and cross-platform |
| Proxmox VE | Free and open source; a good choice for a dedicated lab machine |

**Suggested virtual machines**

| VM | Role | vCPU | RAM | Disk |
|---|---|---|---|---|
| DC01 | Domain controller and DNS | 2 | 2 to 4 GB | 60 GB |
| SRV01 | Member server: sync agent, a web app, file shares | 2 | 4 GB | 60 GB |
| WIN11 | Windows 11 client for user testing | 2 | 4 GB | 64 GB |
| LNX01 | Linux server as an SSH target | 1 | 1 to 2 GB | 20 GB |

Windows 11 needs at least 4 GB of RAM, 64 GB of storage and TPM 2.0, so give the client VM a virtual TPM. PAM and IGA components have their own published requirements, usually higher than these, so check the vendor documentation before you add them.

## Option 2: the cloud

Cloud VMs work well if your computer is too small, but they cost money every hour they run.

- **Use free credits first.** Azure and AWS both offer new-account credits or free tiers; check the current terms, as they change.
- **Set a budget alert on day one,** at a level you are happy to spend, and set VMs to shut down automatically every night.
- **Never expose RDP or SSH to the whole internet.** Restrict access to your own IP address, or use the provider's just-in-time access, bastion or VPN options.
- **Delete what you are not using.** Stopped VMs can still incur storage charges, and public IP addresses and bastion hosts can cost money even when idle.

A hybrid approach works well on a budget: run AD on your own machine and use free cloud tenants for Okta and Entra ID.

## Getting Windows legally

Microsoft's Evaluation Center offers free evaluation versions for testing:

- **Windows Server** evaluation: 180 days.
- **Windows 11 Enterprise** evaluation: 90 days.

When an evaluation expires, rebuild. That is easier if you script your build (see the snapshots section). Do not use cracked software or licence keys from your employer.

## Build the AD domain

Give DC01 a static IP address first, then promote it:

```powershell
# On DC01, in an elevated PowerShell session
Rename-Computer -NewName "DC01" -Restart

Install-WindowsFeature AD-Domain-Services -IncludeManagementTools
Install-ADDSForest -DomainName "corp.lab.internal" -DomainNetbiosName "CORP" -InstallDns
# You are prompted for the Directory Services Restore Mode password; the server restarts afterwards
```

**Choosing a domain name:** use a subdomain of a domain you own (for example `ad.yourdomain.com`) or a private name such as `corp.lab.internal`. Avoid `.local`, which causes problems with some tools.

Then create a small, realistic structure:

```powershell
$base = "DC=corp,DC=lab,DC=internal"
New-ADOrganizationalUnit -Name "Lab Users" -Path $base
New-ADOrganizationalUnit -Name "Service Accounts" -Path $base
New-ADGroup -Name "Finance Users" -GroupScope Global -Path "OU=Lab Users,$base"

$pw = Read-Host -AsSecureString "Initial password"
New-ADUser -Name "Asha Rao" -SamAccountName "arao" -UserPrincipalName "arao@corp.lab.internal" `
  -Path "OU=Lab Users,$base" -AccountPassword $pw -Enabled $true -Department "Finance"
Add-ADGroupMember -Identity "Finance Users" -Members "arao"

New-ADUser -Name "svc_sql" -SamAccountName "svc_sql" -Path "OU=Service Accounts,$base" `
  -AccountPassword $pw -Enabled $true -Description "Lab service account"
```

**Next tasks for the domain**

- Point SRV01 and WIN11 at DC01 for DNS and join them to the domain.
- Create 20 to 50 fake users with departments, managers and job titles. A short script with a CSV of made-up names is ideal, and it gives HR-style data for IGA practice later.
- Create a few service accounts and local administrator accounts for PAM practice.
- If you plan to sync to Entra ID with friendly sign-in names, add a UPN suffix that matches a domain you have verified in your tenant. Without one, synced users get `onmicrosoft.com` sign-in names, which is fine for a lab.

## Free cloud identity tenants

### Okta

Okta stopped creating new Developer Edition orgs in May 2025 and replaced them with the **Integrator Free Plan**, which you sign up for on the Okta developer site. Okta describes it as being for development and testing, not production use, and lists what it includes in its org defaults documentation. At the time of writing, that page lists SSO, Universal Directory, adaptive MFA, Lifecycle Management, API Access Management and Workflows, with tight limits, such as 10 active users and a cap of five on Workflows. The same page says these orgs are deactivated if no users sign in for 90 consecutive days, so sign in regularly while you are using it. Check the page for the current limits.

Use it to practise:

- SAML and OIDC app integrations, including your own test apps.
- Global session and app sign-in policies, authenticators and network zones.
- Group rules, Profile Editor and attribute mappings.
- SCIM provisioning to a test SCIM app.

Because of the user cap, import only a small OU of test users if you connect your lab AD, and check the documentation before you rely on a feature the page does not list, such as the directory agents.

### Microsoft Entra ID

The **Microsoft 365 Developer Program** still exists, but its free E5 sandbox is now limited to people who qualify through specific routes: an eligible Visual Studio Professional or Enterprise subscription, the ISV Success Program or eligible Microsoft AI Cloud Partner Program tiers, or a Premier or Unified Support contract. Check the programme FAQ for the current rules.

If you do not qualify, you can still build a useful Entra lab:

- Creating a free Azure account gives you a Microsoft Entra tenant with **Entra ID Free**. Microsoft asks for identity verification, which may include a payment card.
- Entra ID Free covers users and groups, app registrations, enterprise apps with SSO, security defaults, and sync from your lab AD with Entra Cloud Sync or Connect Sync. Cloud Sync is the one Microsoft now recommends for most organisations, and it needs only a lightweight agent on SRV01.
- Conditional Access needs Entra ID P1, and PIM and Identity Protection need P2. Look in the admin centre for current trial offers, and plan your practice so that you use a trial's time well.

### Idira (formerly CyberArk), BeyondTrust and SailPoint

PAM and IGA platforms are licensed enterprise software, and vendor trials, where offered, are usually aimed at organisations rather than individuals. Realistic routes to hands-on time are your employer's non-production environment (with permission), a partner sandbox, or a training provider's lab.

You can still practise the concepts for free:

- **Windows LAPS**, built into current Windows versions, shows automatic local administrator password rotation.
- **Keycloak**, an open-source identity provider, is useful for SAML and OIDC practice.
- **midPoint**, an open-source IGA platform, lets you practise connectors, roles and lifecycle logic.
- **sudo logging and SSH certificates** on your Linux VM teach the problems that PAM tools solve.

## Snapshots and rebuilds

**When to take a snapshot**

- After a clean OS install with updates.
- After promoting the domain controller and creating your baseline users.
- Before installing each new product.
- Before every upgrade or risky change.

Name snapshots clearly, for example `DC01 2026-10-12 baseline users`, and delete old ones, because long snapshot chains slow VMs down and use disk space.

**Snapshots are not backups.** Export important VMs occasionally, or better, script your build so you can recreate the lab in an hour. PowerShell scripts in a Git repository, or a lab automation tool such as the AutomatedLab PowerShell module, make rebuilding after an evaluation expires painless.

**Domain controllers and snapshots:** with a single domain controller, reverting to a snapshot is generally fine in a lab. With two or more, reverting one domain controller on its own can cause replication problems (USN rollback). Modern hypervisors and Windows Server reduce the risk, but the safest habit is to revert all domain controllers together or not at all.

**Keep time in sync.** Kerberos fails when clocks drift too far apart (five minutes by default), so make sure your domain members sync time from the domain controller and that the domain controller has a sensible time source.

## Safety rules

1. **Never use real data.** No employer data, real customer names, production credentials or copied configuration. Use made-up users and `example.com` style addresses.
2. **Keep the lab isolated.** Use NAT or host-only networking. Never bridge the lab into an employer network, and never connect the lab to an employer's tenant.
3. **Use separate identities.** Sign up for lab tenants with a personal address, not your work account, and keep lab admin accounts separate from your daily accounts.
4. **Protect cloud admin accounts with MFA** from the first sign-in, and store recovery codes safely.
5. **Do not expose management ports to the internet.** RDP, SSH and admin consoles stay behind IP restrictions, a VPN or just-in-time access.
6. **Control costs.** Budget alerts, nightly shutdowns, and delete resources you no longer need.
7. **Respect licences and terms.** Evaluation and developer tenants are for learning and testing, not production use or reselling.
8. **Keep secrets out of Git.** Use `.gitignore` for credential files, never paste API tokens into scripts you publish, and turn on secret scanning in your repositories.
9. **Only test attacks on what you own.** If you practise attack techniques to understand detection, do it only inside your own lab, and check that you are complying with local law and your cloud provider's policies.
10. **Do not send email to real people** from lab workflows or test notifications.

## A weekend build plan

| Session | Goal |
|---|---|
| Saturday morning | Hypervisor installed, DC01 built and promoted, first snapshot |
| Saturday afternoon | SRV01 and WIN11 joined, OUs, users, groups and service accounts created |
| Sunday morning | Okta Integrator org and Entra tenant created, MFA on both admin accounts |
| Sunday afternoon | Sync AD users to Entra ID, connect one SAML app to Okta, write up what you did |

After that, add one thing each week: a Linux target, a SCIM test app, Conditional Access policies in report-only mode, or the platform you are specialising in.

## Next steps

- Use the lab to work through the cheat sheets: [Idira](/resources/idira-cheat-sheet), [BeyondTrust](/resources/beyondtrust-cheat-sheet), [SailPoint](/resources/sailpoint-cheat-sheet), [Okta](/resources/okta-cheat-sheet) and [Entra ID](/resources/entra-id-cheat-sheet).
- Turn your lab work into portfolio pieces, as described in the [identity security career roadmap](/resources/identity-security-career-roadmap).
- Read [Azure AD is now Entra ID](/articles/azure-ad-is-now-entra-id) before you start the hybrid sync work.
- If you want a ready-built lab for PAM or IGA, the [Idira (formerly CyberArk)](/idira-cyberark-training) and [BeyondTrust](/beyondtrust-training) courses include a cloud lab and the [SailPoint](/sailpoint-training) course provides lab tenants. The [Okta](/okta-training) and [Microsoft Entra ID](/microsoft-entra-id-training) courses pair your own tenant with our lab Active Directory. You can also [book a demo](/book-demo).

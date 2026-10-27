---
title: "BeyondTrust cheat sheet: Password Safe, EPM, PRA and BeyondInsight essentials"
description: "Quick reference for BeyondTrust: BeyondInsight assets and Smart Rules, Password Safe accounts, sessions and API, Endpoint Privilege Management policy, PRA Jump technology and first checks."
kind: "cheat-sheet"
platform: "beyondtrust"
updated: 2026-10-26
---

A quick reference for the BeyondTrust products you are most likely to meet in privileged access management (PAM) roles. BeyondTrust groups them under its Pathfinder platform. Product names have changed over the years, so you will still hear the old ones: Endpoint Privilege Management for Windows and Mac grew out of Avecto Defendpoint, Privileged Remote Access (PRA) out of Bomgar, and Endpoint Privilege Management for Unix and Linux out of PowerBroker.

Menus and defaults move between releases, and the cloud and on-premises editions differ. Confirm anything you plan to change in production against the documentation for your version.

## Product map

| Product | What it does | Terms to know |
|---|---|---|
| BeyondInsight | Central console and database for assets, Smart Rules, users, reporting and analytics. Password Safe runs on it. | Assets, Smart Rules, workgroups, attributes |
| Password Safe | Stores and rotates privileged passwords and SSH keys, brokers and records sessions | Managed systems, managed accounts, functional accounts, requests, access policies |
| Endpoint Privilege Management (EPM) for Windows and Mac | Removes local admin rights and elevates only approved applications | Workstyles, Application Groups, Messages, tokens |
| EPM for Unix and Linux | Fine-grained control of root and sudo on servers, with session logging | pbrun, policy server, log server, I/O logs |
| Privileged Remote Access (PRA) | Controlled remote access for staff and vendors without a VPN | Appliance, Jump Clients, Jumpoints, Jump Items, Vault |
| Remote Support | Help desk remote support on the same appliance technology as PRA | Representatives, support sessions |
| AD Bridge | Joins Unix and Linux hosts to Active Directory | Group Policy for Linux |
| Entitle | Just-in-time access to cloud and SaaS permissions (acquired by BeyondTrust in April 2024) | Bundles, approval workflows |
| Identity Security Insights | Identity threat detection and visibility across the identity estate | Detections |
| Workload Credentials | Cloud-native secrets management for workloads, announced in August 2026 | Check the current documentation |

## BeyondInsight essentials

| Term | Meaning |
|---|---|
| Asset | A host or device known to BeyondInsight: server, workstation, database, network device |
| Discovery scan | Finds assets and, with credentials, the accounts and services on them |
| Attribute | A tag you put on assets, used in Smart Rule filters |
| Smart Rule | A saved set of filters plus actions. It groups assets or managed accounts dynamically and applies settings to them |
| Smart Group | The result set of a Smart Rule, which you can assign to user groups |
| Workgroup | A logical grouping, often by site or network, that scans and on-premises components belong to |
| User group | Local or directory group. Permissions, Password Safe roles and Smart Group access are granted to groups, not to individual users |

**Smart Rule tips**

- Start broad, then narrow with more filters. Test a new rule by showing results only, before adding any action that onboards accounts or changes settings.
- Smart Rules are reprocessed on a schedule and on certain events, so new assets do not appear instantly on a large estate.
- Name rules after what they select and what they do, for example "Linux prod: root accounts, 30-day rotation".

## Password Safe quick reference

**Onboarding flow**

1. Add or discover the asset.
2. Create a **functional account**: the privileged account Password Safe uses to change passwords on that system. Give it only the rights it needs.
3. Make the asset a **managed system** and link the functional account.
4. Add **managed accounts** by hand or with a Smart Rule.
5. Set the password rule (complexity), change schedule and "change password after release" where needed.
6. Grant access: assign the Smart Group to a user group with a Password Safe role, and attach an access policy for schedules, approvals and recording.

**Roles you will assign**

| Role | Can do |
|---|---|
| Requester | Request passwords or session connection files (an access policy is chosen with the role) |
| Approver | Approve or deny requests. A user can hold both roles, but cannot approve their own requests when dual control is enforced |
| ISA (Information Security Administrator) | Set up managed systems and accounts; can bypass the request and approval workflow, so assign it sparingly |
| Auditor | Run reports and replay recorded sessions. Auditor-Sessions and Auditor-Reports split those two rights |
| Recorded Session Reviewer | Comment on, mark as reviewed or archive completed sessions |
| Active Session Reviewer | Watch, lock or terminate live sessions and cancel requests |
| Credentials Manager | Set credentials on managed accounts through the API |

**Request lifecycle:** request, approval (or auto-approval), check out the password or launch a session, check in (release), password change after release if configured.

**Session proxy defaults:** RDP on port 4489 and SSH on port 4422. Users can also connect with their own clients using Direct Connect. For SSH, the user name combines the requester, the target account and the system, for example (domain accounts in UPN form; other account types use a different delimiter format, so check the documentation):

```text
<requester>+<account@domain>+<system>@<password-safe-host>
```

For RDP, Direct Connect uses an RDP file that the user downloads for each account and system.

**Deployment:** self-hosted Password Safe runs on a U-Series Appliance, either physical or virtual (for example on Hyper-V, Nutanix, AWS or Azure). BeyondTrust's supported platforms page states that software installs are not supported for Password Safe. If you still run a U-Series 2016 virtual appliance, BeyondTrust has set its end of life for 31 December 2026, so plan the move to a 2022 appliance or to the cloud service.

**Password Safe Cloud** runs the console as SaaS. On-premises work, such as discovery, password changes and session proxying inside your network, goes through Resource Brokers that you deploy.

## Password Safe API basics

Register the API key first in BeyondInsight under the API registration settings, with an IP rule and a run-as user that has the right access.

```bash
BASE="https://ps.example.com/BeyondTrust/api/public/v3"
AUTH="Authorization: PS-Auth key=<api-key>; runas=<username>;"

# Sign in and keep the session cookie
curl -s -c ps.cookie -X POST "$BASE/Auth/SignAppin" -H "$AUTH"

# Find the account, request it, read the credential
curl -s -b ps.cookie "$BASE/ManagedAccounts?systemName=web01&accountName=svc_app"
curl -s -b ps.cookie -X POST "$BASE/Requests" -H "Content-Type: application/json" \
  -d '{"SystemID":12,"AccountID":34,"DurationMinutes":30,"Reason":"Release 4.2"}'
curl -s -b ps.cookie "$BASE/Credentials/<requestId>"

# Check the request back in, then sign out
curl -s -b ps.cookie -X PUT "$BASE/Requests/<requestId>/Checkin" \
  -H "Content-Type: application/json" -d '{"Reason":"Done"}'
curl -s -b ps.cookie -X POST "$BASE/Auth/Signout"
```

## EPM for Windows and Mac quick reference

| Building block | What it is |
|---|---|
| Workstyle | A container of rules, applied to users or computers through filters. Workstyles are processed in order, top to bottom |
| Application Group | A list of application definitions matched by publisher, file hash, path, product name and similar properties |
| Application Rule | Links an Application Group to an outcome: allow or block, and which token the process gets (for example, add admin rights or keep standard rights) |
| On-demand rule | Lets users elevate an approved application from the right-click menu |
| Content Rule | Controls editing of protected content such as configuration files |
| Message | The prompt users see: notification, justification, authentication or challenge/response |
| Challenge/response | A code exchange that lets the help desk approve an exception, even offline |

**Tips**

- Start from the QuickStart policy template. Its High, Medium and Low Flex workstyles give you a sensible structure for different user groups.
- Within a workstyle, the first matching rule wins, so put specific rules above general ones.
- Prefer publisher matching for signed software. Hash rules break when the vendor ships an update.
- Start with rules that allow and audit rather than block, review what users actually elevate, then tighten.
- Policy can be managed from the EPM SaaS console, BeyondInsight or Group Policy, and in older (legacy) deployments through Trellix (McAfee) ePO, depending on how your organisation deployed it.
- For a step-by-step rollout plan, read [Removing local admin rights with BeyondTrust EPM](/articles/remove-local-admin-rights-beyondtrust-epm).

## EPM for Unix and Linux quick reference

| Component | Role |
|---|---|
| `pbrun` | Users run commands through policy, much like sudo |
| `pbmasterd` | Policy server that evaluates each request |
| `pblocald` | Runs the approved command on the target host |
| `pblogd` | Log server for event logs and I/O (keystroke) logs |
| `pbreplay` | Replays recorded sessions |
| `pbcheck` | Checks policy syntax before you deploy it |
| `pbsudo` | Lets sudo policy be managed and logged centrally |

```bash
pbrun systemctl restart nginx   # run a privileged command under policy
pbcheck                          # check the policy for errors before rollout
```

Daemon ports are configurable, so read them from your installation's settings rather than assuming defaults.

## PRA quick reference

| Term | Meaning |
|---|---|
| Appliance | Physical, virtual or cloud-hosted. Admin settings at `/login`, appliance settings at `/appliance` |
| Access Console | The desktop or web console engineers use to start sessions |
| Jump Client | An agent installed on a target for persistent, on-demand access |
| Jumpoint | An agent on one host in a network that reaches agentless targets there |
| Jump Item | A saved target: Jump Client, Local Jump, Remote Jump, Remote RDP, Remote VNC, Shell Jump, Protocol Tunnel Jump, Web Jump |
| Jump Group | Groups Jump Items. Users and vendors get access through Jump Group membership |
| Vault | PRA's credential store. Injects credentials into sessions without revealing them |
| Vendor onboarding | Lets vendors request accounts, with approval by an internal sponsor |
| Session and group policies | Control permissions, recording, approval prompts and time windows |
| Endpoint Credential Manager (ECM) | Connects credential injection to an external vault such as Password Safe |

## Common errors and first checks

| Symptom | First checks |
|---|---|
| Password change fails | Functional account rights or lockout, network path from Password Safe or the Resource Broker, target password policy against the password rule, correct account name and domain |
| Smart Rule returns nothing | Filters too narrow, attribute not set, rule not yet reprocessed, asset discovered under a different name |
| Session will not launch | Proxy ports reachable from the user, certificate trust, target reachable from the appliance, account set as requestable |
| User cannot see an account | Smart Group not assigned to their user group with a role, access policy schedule, directory group sync |
| EPM rule not applied | Client receiving policy, workstyle filters, rule order, application definition match (path, publisher or changed hash) |
| Jump Client offline | Outbound HTTPS to the appliance, proxy settings, service running, client version |
| API sign-in fails | API key, IP rule on the registration, run-as user exists and has access, user password required by the registration |

## Next steps

- Practise explaining these terms with the [BeyondTrust interview questions](/resources/beyondtrust-interview-questions).
- Compare the two big PAM platforms in [CyberArk vs BeyondTrust](/articles/cyberark-vs-beyondtrust), and read [just-in-time privileged access](/articles/just-in-time-privileged-access).
- Set up Windows and Linux targets to manage with the [home lab guide](/resources/home-lab-guide).
- For hands-on labs with a trainer, see the [BeyondTrust training](/beyondtrust-training) or [book a demo](/book-demo).

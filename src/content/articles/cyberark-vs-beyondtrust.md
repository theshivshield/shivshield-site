---
title: "Idira (formerly CyberArk) vs BeyondTrust: how the two PAM platforms compare"
description: "A practical comparison of Idira (formerly CyberArk) and BeyondTrust PAM for engineers: architecture, vaulting, sessions, endpoint privilege and careers."
date: 2026-10-11
updated: 2026-10-26
platform: "general"
author: "ShivShield"
tags: ["pam", "idira", "cyberark", "beyondtrust", "comparison"]
draft: false
---

If you work in privileged access management (PAM), two names come up more than most: Idira (formerly CyberArk) and BeyondTrust. Both protect the accounts that can do the most damage, and both appear again and again in job listings, audit findings and security roadmaps.

This comparison is written for the engineer who installs, configures and supports these platforms, not for the buyer choosing between them. We will not declare a winner. Organisations choose a PAM platform for reasons that have little to do with features: what they already own, who their partners are, their budget and how their estate is built. What matters for your career is understanding how each one thinks, so that you can work with either.

## The problem both platforms solve

Strip away the product names and both vendors cover the same core jobs:

- **Discover** privileged accounts on servers, databases, network devices and cloud platforms.
- **Vault** the credentials so that people stop keeping admin passwords in spreadsheets.
- **Rotate** passwords and keys automatically, on a schedule or after each use.
- **Broker sessions** so that an administrator can connect to a target without ever seeing the password, with the session recorded for audit.
- **Remove local admin rights** from laptops and servers while still letting people run the tools they need.
- **Control third-party access** for vendors and contractors who need to reach internal systems.
- **Grant access just in time** rather than leaving powerful rights switched on permanently.

If you understand these jobs, you can learn either platform. The differences are in how each one is built and how you operate it day to day.

## How Idira is put together

A self-hosted Idira PAM deployment is a set of separate components, each with its own service and logs and, in production, usually its own server:

- **Digital Vault**: the encrypted store for credentials and audit data, installed on a hardened, standalone server.
- **Password Vault Web Access (PVWA)**: the web interface for users and administrators.
- **Central Policy Manager (CPM)**: changes, verifies and reconciles passwords on target systems.
- **Privileged Session Manager (PSM)**: isolates, monitors and records sessions, usually RDP-based connections through Windows servers.
- **PSM for SSH (PSMP)**: the equivalent for SSH sessions to Unix and Linux.
- **Privileged Threat Analytics (PTA)**: analyses privileged activity to detect risky behaviour.

There is also a SaaS edition, Privilege Cloud, where the vault and core services are run for you as a service. You still install connector components such as CPM and PSM inside your network, because something has to reach your targets.

Around the core PAM product, the wider Idira platform includes Endpoint Privilege Manager for least privilege on workstations and servers, Secrets Management (Secrets Manager and Secrets Hub in the documentation) for application and machine credentials, Vendor Privileged Access (documented as Remote Access) for third parties, and Secure Infrastructure Access and Secure Cloud Access for zero standing privilege access to infrastructure and cloud consoles. Palo Alto Networks introduced the Idira name in May 2026 and is changing the brand in phases, so expect to see both old and new names for a while.

The vocabulary you need to learn: **safes** (containers for accounts with their own permissions), **platforms** (rules for how a type of account is managed), the **Master Policy** (global rules such as dual control and session recording), and **connection components** (how PSM opens a particular type of session).

## How BeyondTrust is put together

BeyondTrust offers a family of products under its Pathfinder platform. The ones a PAM engineer meets most often are:

- **Password Safe**: credential vaulting, password rotation and session management. Self-hosted deployments run on BeyondTrust's U-Series Appliance (physical, or virtual on platforms such as Hyper-V, Nutanix, AWS and Azure) and are administered through the BeyondInsight console; BeyondTrust's supported platforms page states that software installs are not supported for Password Safe. Password Safe Cloud is delivered as a service.
- **Privileged Remote Access (PRA)**: secure remote access for internal administrators and vendors, using BeyondTrust's Jump technology so that people reach systems without a VPN.
- **Endpoint Privilege Management (EPM)**: removes local admin rights on Windows and Mac, with a separate edition for Unix and Linux, and elevates specific applications under policy.
- **Remote Support**: remote help desk support, often found alongside PRA.
- **Entitle**: just-in-time access to cloud and SaaS permissions, which BeyondTrust acquired in April 2024.
- **Identity Security Insights**: identity threat detection and visibility across the estate.
- **Workload Credentials**: cloud-native secrets management for workloads, announced in August 2026 as one of the first native Pathfinder capabilities ([BeyondTrust press release](https://www.beyondtrust.com/press/pathfinder-native-capabilities-every-identity)).

The vocabulary here is different: **managed systems** and **managed accounts** (the targets and the accounts on them), **functional accounts** (the accounts Password Safe uses to change passwords), **Smart Rules** (dynamic groupings that apply policy and access automatically) and, in EPM for Windows and Mac, **Workstyles** and **application groups** that define who can elevate what.

## Side by side

| Area | Idira | BeyondTrust |
| --- | --- | --- |
| Credential vault | Digital Vault, organised into safes | Password Safe, organised with Smart Rules |
| Password rotation | CPM, driven by platform settings | Password Safe, using functional accounts |
| Session management | PSM and PSMP | Password Safe sessions, plus PRA for remote access |
| Endpoint least privilege | Endpoint Privilege Manager | Endpoint Privilege Management |
| Third-party access | Vendor Privileged Access | Privileged Remote Access |
| Application secrets | Secrets Manager and Secrets Hub | Secrets features in Password Safe, plus Workload Credentials |
| Just-in-time access | Zero standing privilege and JIT, including Secure Infrastructure Access and Secure Cloud Access | Entitle, plus time-limited requests in Password Safe |
| Deployment | Self-hosted or SaaS | U-Series Appliance (physical or virtual) or cloud |

Treat this table as a map of concepts, not a feature checklist. Both vendors release features regularly, and a capability that was missing two years ago may be standard now. Always check current documentation before telling a customer or an interviewer that a platform cannot do something.

## What feels different day to day

### Building and maintaining the platform

Idira's self-hosted architecture is distributed. A production deployment can involve several Vault servers (primary and disaster recovery), multiple PVWA, CPM and PSM servers behind load balancers, and careful hardening of each Windows server. Upgrades are planned component by component. Engineers who enjoy infrastructure tend to like this, because every piece is visible and tunable.

BeyondTrust's Password Safe gathers more of the functionality into fewer moving parts, especially when deployed on its appliances. The trade-off is that you think more in terms of console configuration and appliance management than individual Windows services.

### Onboarding accounts

In Idira, onboarding means deciding which safe an account belongs to, which platform manages it and who can use it. Good safe design is a skill in itself, and poor design is hard to fix later.

In BeyondTrust, you add managed systems (often through discovery scans), then let Smart Rules group them and apply access and rotation policy. Engineers coming from Idira often find Smart Rules the biggest mental shift: access follows rules that match attributes rather than fixed containers.

### Troubleshooting

In Idira, troubleshooting usually starts by working out which component failed: a password change problem leads to the CPM logs, a session problem to PSM, a login problem to PVWA or the Vault. Knowing the flow between components is what separates a confident Idira engineer from a nervous one.

In BeyondTrust, more of the troubleshooting happens in the console and appliance logs, along with the usual suspects: network paths to the target, functional account permissions and policy matching. With PRA, you also need to understand how Jump Clients and Jumpoints reach targets.

### Customisation

Both platforms can be extended. Idira engineers often write or adapt connection components so that PSM can launch web applications or thick clients, and adjust CPM plugins for unusual targets. BeyondTrust engineers build custom platforms for targets that have no built-in support, work with the APIs and design EPM policies. Either way, scripting skills (PowerShell, and some Python or Bash) make you far more useful.

## Learning curve and certifications

Idira has a well-known certification path. The CyberArk Defender and CyberArk Sentry certifications cover administration and implementation, and CyberArk Guardian is the senior designation. At the time of writing, the certification pages still use these CyberArk names, they are the ones employers recognise, and the exams are taken in person at Pearson VUE test centres. Check the vendor's certification pages for current exam names and details before you book, as they may change as the rebrand continues.

BeyondTrust offers its Certified Administrator certifications through BeyondTrust University, one per product (Password Safe, Privileged Remote Access, Endpoint Privilege Management and others), each requiring the matching instructor-led course. The catalogue changes, so check the current list rather than relying on an old forum post. The [identity security certifications guide](/resources/identity-security-certifications-guide) has the details for both vendors.

In terms of difficulty, many engineers find Idira's self-hosted architecture harder to learn at first because there are more components to install and understand. BeyondTrust's breadth of products is its own challenge: knowing Password Safe well does not make you a PRA or EPM expert.

## Which one should you learn first?

Look at the job market where you want to work. Search your city, your target countries and the companies you would like to join, and count which platform appears more often. That is a better guide than any comparison article.

Then go deep on one platform. Employers would rather hire someone who has installed, broken and fixed one PAM product than someone who has skimmed two. Once you know one well, learning the second is mostly a matter of mapping concepts. An Idira safe and a BeyondTrust Smart Rule both decide who can use which accounts, but one is a fixed container and the other a dynamic, attribute-based rule. CPM and Password Safe (working through functional accounts) both change passwords on targets. PSM and Password Safe sessions both broker connections so that the user never sees the password, and PRA does the same for remote and vendor access.

In interviews, being able to explain those mappings is valuable in itself. It shows that you understand PAM, not just one vendor's buttons.

## Next steps

- Read the [Idira cheat sheet](/resources/idira-cheat-sheet) and the [BeyondTrust cheat sheet](/resources/beyondtrust-cheat-sheet) side by side, and map each concept to its equivalent.
- Practise with the [Idira interview questions](/resources/idira-interview-questions) and [BeyondTrust interview questions](/resources/beyondtrust-interview-questions).
- Read about [just-in-time privileged access](/articles/just-in-time-privileged-access), where both vendors are investing heavily.
- If you want guided, hands-on labs, see our [Idira (CyberArk) training](/idira-cyberark-training) and [BeyondTrust training](/beyondtrust-training), or [book a demo](/book-demo) to talk through which path suits you.

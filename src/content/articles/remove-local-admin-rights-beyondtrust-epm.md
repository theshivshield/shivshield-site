---
title: "Removing local admin rights with BeyondTrust EPM"
description: "How to remove local admin rights with BeyondTrust EPM for Windows and Mac: workstyles, application groups, matching criteria, messages, challenge/response and a phased rollout."
date: 2026-10-26
platform: "beyondtrust"
author: "ShivShield"
tags: ["beyondtrust", "epm", "least-privilege", "local-admin", "endpoint-security"]
draft: false
---

Ask a service desk why so many users are local administrators and the answer is usually "because something stopped working without it". A printer driver, a developer tool, an old finance application. Over the years, temporary admin rights become the default, and every laptop becomes a machine on which the user, or anything running as the user, can do anything.

BeyondTrust **Endpoint Privilege Management for Windows and Mac (EPM-WM)** tackles this by letting people work as standard users while specific, approved applications run with the rights they need. Older documentation and many job descriptions call it Privilege Management for Windows and Mac. This article explains why removing admin rights matters, how EPM policy is built, how to choose matching criteria, how messages and challenge/response work, and how to roll out without flooding the service desk.

## Why local admin rights are a problem

- **Malware inherits them.** Anything the user opens, including a malicious attachment or download, runs with the same rights. With admin rights it can install persistence, change system settings and tamper with security tools.
- **Credential theft gets easier.** Many techniques for extracting credentials from a machine need administrative access. If the same local administrator password exists on many machines, one compromised laptop can open the door to the rest.
- **Software sprawl.** Users install whatever they like, which creates licence, support and patching problems.
- **Audit findings.** Restricting administrative privileges is a standard expectation in security frameworks and audits.

Simply taking rights away tends to fail, because people genuinely need some elevated tasks. Endpoint privilege management is the middle path: the user is a standard user, and policy decides which applications are elevated, blocked or left alone.

## How EPM works

An agent on each endpoint applies a policy. When a user launches an application, the agent compares it with the policy. If a rule matches, the agent can let the application run as normal, block it, or start it with a modified access token, for example one that adds admin rights. Only that process is elevated; the user's own account stays standard.

Policy can be managed from BeyondTrust's cloud console, from BeyondInsight on premises, or through older options such as Group Policy and ePolicy Orchestrator (ePO). An agent can accept policy from more than one source, and the documentation defines a precedence order between them, so find out which source your organisation actually uses before you troubleshoot.

## The building blocks of a policy

| Building block | What it does |
| --- | --- |
| **Workstyle** | A set of rules applied to chosen users or computers, through account, computer, time range, expiry or WMI filters. A workstyle with no filters applies to everyone |
| **Application Group** | A named list of application definitions, such as "finance tools" or "approved installers" |
| **Application Rule** | Links an Application Group to an outcome: allow or block, which access token the process gets, which message the user sees and what is audited |
| **On-Demand Application Rule** | Applies when the user chooses to elevate from the right-click menu, which can replace the built-in **Run as administrator** option |
| **Message** | The prompt or notification the user sees, such as a confirmation, a reason box or an authentication request |

Order matters at two levels. Workstyles are evaluated in the order listed, and within a workstyle the rules are evaluated top to bottom. In the documentation's words, once an application matches an Application Rule, no further rules or Workstyles are processed. Put specific rules above general ones.

The access token decides what the matched process can do. The options for Application Rules include **Passive (No Change)**, **Enforce User's Default Rights**, **Drop Admin Rights**, **Add Full Admin (Required for installers)** and **Add Basic Admin Rights**. **Drop Admin Rights** is useful for users who are still administrators, for example to run a browser without admin rights.

Each rule also has auditing options. **Raise an Event** writes an event to the local event log (and, depending on your deployment, to BeyondTrust reporting), and **Privilege Monitoring** (Windows only) records privileged operations that would have failed under a standard account. Both are essential during discovery.

## Choosing matching criteria

An application definition describes which files a rule matches. On Windows the criteria include **File or Folder Name**, **File Hash** (SHA-1 or SHA-256), **Publisher**, **Product Name**, **Product Version**, **File Version**, **Command Line**, **Parent Process**, **Source URL**, **Drive**, **Trusted Ownership**, **Application Requires Elevation (UAC)** and **BeyondTrust Zone Identifier**, plus others for services, COM objects and Windows Store apps. A definition can combine several criteria.

Practical guidance:

- **Signed software: publisher plus product name.** This survives vendor updates. The publisher check is a substring ("contains") match by default, so be specific: a publisher match on "Microsoft" alone covers far more than you intend.
- **Unsigned tools that rarely change: a file hash.** BeyondTrust recommends SHA-256 rather than SHA-1. Remember that any update changes the hash and breaks the rule.
- **Paths: full paths only.** The documentation strongly recommends full paths, UNC paths rather than mapped drive letters, and warns against relying on a "does NOT match" condition alone. A path rule on a folder users can write to is an invitation to drop any file there, so combine it with other criteria.
- **Installers need testing.** For MSI, MSU and MSP packages, the publisher of the package can differ from the publisher of the installed application, so test both install and uninstall. The documentation recommends the **Allow child processes will match this application definition** option when elevating installer packages.
- **Watch child processes and dialogs.** An elevated application that can open other programs can hand its rights on. The **Force standard user rights on File Open/Save common dialogs** option, selected by default where available, stops users launching elevated processes from an elevated application's Open or Save dialog.
- **Never elevate general-purpose tools.** Elevating Command Prompt, PowerShell, Registry Editor or script hosts for a whole group of users effectively gives admin rights back.

## Messages and challenge/response

Messages decide how much friction a user meets. In the QuickStart template you will find examples such as **Allow Message (Yes / No)**, which asks the user to confirm, **Allow Message (Select Reason)**, which asks for a reason from a list, **Allow Message (Authentication)**, which asks for a reason and password, **Allow Message (Support Desk)**, which needs a code from support, and **Block Message**.

Messages can ask for a reason, verify the user's identity by password or smart card (Windows Hello and Touch ID are also supported in some cases), require a designated user to authorise instead, drawn from local accounts, Active Directory or Microsoft Entra ID (formerly Azure Active Directory), or send the user to an identity provider for multifactor authentication over OIDC or RADIUS.

**Challenge/response** handles the exceptions. It works like this:

1. An administrator sets a shared key in the policy (in the Policy Editor, under **Messages**, then **Challenge/Response Keys**; the exact location depends on the console you use).
2. An Allow message has **Request Access via Challenge/Response** enabled.
3. When the user runs a matching application, the message shows a challenge code.
4. The user gives the code to the service desk, which generates a response code from the shared key, for example with the **Response Code Generator** in the Policy Editor tools or the `PGChallengeResponse.exe` command-line utility. Check the documentation for your console.
5. The user enters the response code and the application runs.

The **Authorization Period (per application)** setting controls how long approval lasts: **One Use Only**, **Entire Session** (Windows only, until the user next logs on) or **As defined by helpdesk** (Windows only, where the service desk picks the period). **Maximum Attempts** can be **Unlimited** or **Three Attempts**. BeyondTrust describes challenge/response as an alternative when MFA is unavailable, and it suits users who need approval from a help desk that is not watching a queue at that moment. Treat the shared key like a password: whoever holds it can generate response codes.

## What is different on Mac

EPM for Mac follows the same model with different application types: **Binary**, **Bundle**, **Package**, **Script**, **Sudo Command** and **System Preference Pane**. Authorisation prompts are matched with the **Application requests authorization** criterion. Matching on macOS is case sensitive, a definition must match every criterion you configure, and Mac policies do not apply to the root user. To let standard users install approved applications, an Allow rule with **Install action matches** set to **Yes** gives them an **Install with Privilege Management** option in the context menu.

## Rolling out in phases

BeyondTrust ships policy templates that save a lot of design work. **QuickStart for Windows** and **QuickStart for macOS** include workstyles such as **All Users**, **High Flexibility** (the documentation's example is software developers), **Medium Flexibility** (sales engineers) and **Low Flexibility** (helpdesk operators), plus ready-made application groups and messages. The **Discovery** template is built to find applications that need admin rights and is applied to administrator users. There are also **Server Roles** templates for common server workloads and **Trusted Application Protection (TAP)** templates that add protection around trusted applications such as Office, Adobe Reader and browsers.

A rollout that works:

1. **Discover first.** Deploy the agent to a pilot group while users keep their admin rights. Apply the Discovery policy, turn on events and, on Windows, Privilege Monitoring. Collect data for long enough to cover month-end and other periodic tasks.
2. **Design from the data.** Start from QuickStart and complete the steps the documentation says you must do before deployment: choose who can authorise requests, assign users and groups to the High, Medium and Low Flexibility workstyles, fill the blocklist group and set the challenge/response shared key. Add the applications discovery found to the right groups.
3. **Pilot the removal.** Start with IT staff and willing volunteers. Remove them from the local Administrators group through your normal tooling, such as Group Policy or Microsoft Intune, and keep a managed break-fix local administrator account, for example with Windows LAPS or your PAM platform.
4. **Expand in waves**, by department or location, with the service desk briefed and the challenge/response process tested before each wave.
5. **Tighten over time.** Turn frequently justified elevations into automatic rules, move people from High to Medium Flexibility where you can, and consider TAP once the basics are stable.

## Pitfalls to avoid

- **Removing rights before discovery.** The first week of tickets will decide whether the project survives. Find the hidden admin dependencies first.
- **Rules that are too broad.** Broad publisher matches and elevated shells undo the whole point.
- **Hash rules for software that updates monthly.** They break silently and generate tickets.
- **Ignoring rule order.** A general rule above a specific one wins, and the specific rule never fires.
- **Prompt fatigue.** If every elevation asks for a reason forever, users click through without reading. Review reasons regularly and automate the routine ones.
- **Leaving users in the Administrators group.** Unless your policy drops admin rights for them, users who stay in the local Administrators group keep full rights. Plan the group membership change with your endpoint management team.
- **Forgetting the Mac.** Case-sensitive matching and different application types mean Windows rules do not simply carry over.

## Next steps

- Keep the [BeyondTrust cheat sheet](/resources/beyondtrust-cheat-sheet) nearby for EPM building blocks and first checks.
- Practise explaining workstyles, tokens and challenge/response with the [BeyondTrust interview questions](/resources/beyondtrust-interview-questions).
- See how application elevation fits a wider least privilege strategy in [Just-in-time privileged access](/articles/just-in-time-privileged-access).
- Compare the two main PAM vendors, including their endpoint privilege products, in [Idira (formerly CyberArk) vs BeyondTrust](/articles/cyberark-vs-beyondtrust).
- For guided labs that build and test an EPM policy, see our [BeyondTrust training](/beyondtrust-training) or [book a demo](/book-demo).

---
title: "How Idira CPM rotates privileged passwords: verify, change and reconcile explained"
description: "How the Idira (formerly CyberArk) Central Policy Manager manages privileged passwords: platforms, the Master Policy, logon and reconcile accounts, common failures and what to monitor."
date: 2026-10-26
platform: "idira"
author: "ShivShield"
tags: ["pam", "idira", "cyberark", "cpm", "password-rotation"]
draft: false
---

Putting a privileged password in a vault is only half the job. If nothing changes that password, checks that it still works and fixes it when someone changes it behind the vault's back, the vault slowly fills with stale credentials. In Idira (formerly CyberArk) Privileged Access Manager, that work belongs to the **Central Policy Manager (CPM)**.

If you are moving into privileged access management (PAM) from systems administration, the CPM is where your existing knowledge pays off, because most CPM problems are really Windows, Active Directory, Linux or network problems. This article explains how the CPM decides what to do, how verify, change and reconcile differ, where logon and reconcile accounts fit, the failures you will meet most often and what to watch.

## What the CPM is

The CPM is a Windows service that changes, verifies and reconciles passwords on target systems and stores the results in the Vault. Like the other components, it logs on to the Vault as its own user with a credential file. The documentation now calls it the Idira Password Manager service, but the Services console may still list it as **CyberArk Password Manager**. In a self-hosted deployment it runs on your own servers; in Privilege Cloud it runs on connector servers inside your network, because something has to reach your targets.

Three facts shape everything else:

- **Each safe is assigned to one CPM**, chosen in the **Assigned to CPM** field when the safe is created. Large organisations run several CPMs and split safes between them by network zone or location.
- **The CPM works in cycles.** It checks the Vault for due tasks and manual requests at intervals set in its configuration (for example `Interval` and `ManualRequestsInterval`), so a "change now" request is picked up on a later cycle, not instantly.
- **Plug-ins do the talking.** Each type of target (Windows domain, local Windows, Unix over SSH, databases and so on) has a plug-in, and each plug-in's documentation page lists the rights and connectivity it needs.

## Platforms: the rulebook for each type of account

Every account in the Vault is attached to a **platform**, which defines shared settings for all accounts of that type: password generation rules, how often passwords change and are verified, when the CPM may act, which safes the platform applies to and the linked logon and reconcile accounts.

You manage platforms in PVWA under **Administration**, then **Platform Management**. Treat the built-in platforms as templates: duplicate one, rename it and edit the copy. At the time of writing, the modern interface exposes only some platform settings, and the full set of password management parameters is edited through **Edit (Classic UI)**. Check the documentation for your version.

Parameters you will meet early:

| Parameter | What it controls |
| --- | --- |
| `AllowedSafes` | Which safes the platform applies to. The default, `.*`, means all safes |
| `ExecutionDays`, `FromHour`, `ToHour` | When the CPM may change passwords. Verification and reconciliation have their own `VF` and `RC` equivalents |
| `VFPerformPeriodicVerification`, `VFVerificationPeriod` | Whether and how often the CPM verifies passwords |
| `RCAutomaticReconcileWhenUnsynched` | Whether the CPM reconciles automatically when it finds a password out of sync |
| `MinValidityPeriod` | Minutes to wait after a password was last retrieved before replacing it. The default is 60 |
| `MaximumRetries`, `MinDelayBetweenRetries` | How many times, and how often, the CPM retries a failed change |

A task that seems to be ignored is often just waiting for its time window.

## The Master Policy and exceptions

The **Master Policy** is the organisation-wide baseline. Its password management rules, **Require password change every X days** and **Require password verification every X days**, default to 90 days and 7 days according to the documentation. It also holds the workflow rules that trigger extra changes: **Enforce one-time password access**, **Enforce check-in/check-out exclusive access** and **Require dual control password access approval**, all inactive by default.

When a group of accounts needs different rules, create an **exception** for their platform (on the **Policies** page, under **Policy by Platform**) rather than changing the baseline. That keeps the baseline consistent and makes every deviation visible to auditors.

## Verify, change and reconcile

These three operations are the heart of the CPM, and interviewers ask about them constantly.

| Operation | What the CPM does | Whose credentials it uses |
| --- | --- | --- |
| **Verify** | Logs on to the target with the stored password to confirm it still works | The account itself, or a linked logon account |
| **Change** | Logs on, sets a new password generated from the platform's rules and stores it in the Vault | The account itself, or a linked logon account |
| **Reconcile** | Resets the password to a new value when the stored one no longer works | A separate, more privileged reconcile account |

**Change** happens when a password reaches the end of its validity (the `HeadStartInterval` parameter can start this early), when a user releases an account checked out under exclusive access, after a one-time password is used and `MinValidityPeriod` has passed, when a dual control time frame expires, or on request. A user with the **Initiate CPM password management operations** safe permission can choose **Change the password immediately (by the CPM)** or **Specify the password for the next CPM change** (which also needs **Specify next password value**). A third option, **Change the password only in the Vault**, updates the stored value without touching the target. It is useful when you know the target password has already changed, and a common cause of drift when used carelessly.

**Verify** runs on the policy schedule or when a user clicks **Verify**, in which case the CPM verifies the account on its next cycle. A failed verification is your early warning that someone has changed the password outside the Vault, or that the account is locked or disabled.

**Reconcile** runs when a user clicks **Reconcile**, when the CPM finds a password out of sync and `RCAutomaticReconcileWhenUnsynched` is enabled, or when a plug-in returns an error code listed in `RCReconcileReasons`. While a manual reconciliation is pending, the **Change**, **Reconcile** and **Verify** buttons stay disabled.

## Logon accounts and reconcile accounts

A **logon account** lets the CPM connect when the managed account cannot log on remotely itself. The classic example is a Linux root account that is not allowed to log on over SSH: the CPM connects with a less privileged logon account, then elevates to root to change the password.

A **reconcile account** is a privileged account that can reset other accounts' passwords on the target. The CPM uses it for reconciliation and, in the special case described under minimum password age below, for routine resets. Both are accounts in the Vault themselves, so the CPM can rotate their passwords too.

You can link a reconcile account at platform level, so every account on that platform uses it, or at account level, which overrides the platform. Because reconcile accounts hold so much power, the documentation recommends segmenting them, for example separate accounts for workstations, servers and tier 0 assets, or one per forest or domain, with `AllowedSafes` keeping each platform to its own safes. Grant each one only the rights its plug-in documentation lists, rather than reaching for Domain Admins.

## Common failures and how to fix them

### Accounts stuck in a failed state

When a change fails, the CPM retries according to `MaximumRetries` and `MinDelayBetweenRetries`. Once it reaches the maximum, or hits an error the platform lists as unrecoverable, it **disables automatic management** for that account, logging messages such as `CACPM261E`. The account then stops rotating until someone acts.

Work in this order: read the reason on the account's CPM status (**More details**), fix the cause on the target or platform, then **Resume** automatic management from the account page or the **Accounts disabled by CPM** view. The documentation is explicit that you should fix the problem first, otherwise the account simply fails again.

### Reconcile account missing or lacking permissions

If an account is out of sync and has no valid reconcile account, the CPM cannot recover it. It logs `CACPM313W` when a platform's reconcile account definition is invalid. On platforms that use `IgnoreReconcileOnMissingAccount`, the CPM skips reconciliation and disables accounts with no linked reconcile account, writing a message to `pm.log` and `pm_error.log`, instead of retrying until it gives up.

When a reconcile account exists but the reset still fails, check its rights on the target, whether its own password is current in the Vault and whether it is locked. For the Windows domain plug-in, the documentation notes that target, logon and reconcile accounts need remote access to SAM, which the **Network access: Restrict clients allowed to make remote calls to SAM** policy can block.

### Minimum password age

Active Directory's **Minimum password age** setting stops users changing their own password again until a number of days has passed; in the default domain policy it is one day. If the CPM changes a password by logging on as that account, a second change within that period fails. This often shows up with one-time passwords or exclusive access, where releases can trigger several changes in a day.

The documented answer is the `ChangePasswordInResetMode` platform parameter. Set to **Yes**, the CPM performs periodic changes as resets using the reconcile account, which avoids the restriction. Do not confuse this with the CPM's own `MinValidityPeriod`, which only postpones a change (messages `CACPM174I` or `CACPM380I`) and is not an error.

### Password policy mismatch

If the platform generates passwords the target refuses, every change fails. On Windows this typically appears as error 2245, "The password does not meet the password policy requirements". Align the platform's length, complexity and history rules with the stricter of the two policies.

### Connectivity and naming

The CPM must reach each target on the ports its plug-in uses, such as SMB and RPC for Windows or SSH for Unix. For Windows domain accounts, the documentation says to use the fully qualified domain name, not an IP address, because an IP address breaks SPN resolution and forces an NTLM fallback.

## What to monitor

A healthy CPM is quiet. These checks keep it that way:

- **Component status.** The **System Health** page in PVWA shows how many CPM users are connected to or disconnected from the Vault.
- **Disabled and failed accounts.** Review accounts disabled by the CPM, and accounts disabled by users, checking that each reason still applies. A manual disable "while the server is rebuilt" is easily forgotten for a year.
- **Compliance.** The **Privileged Accounts Compliance Status** report shows Master Policy compliance and password management status.
- **Logs.** `pm.log` and `pm_error.log` in the CPM's `Logs` folder, and plug-in output in `Logs\ThirdParty`.
- **Reconcile trends.** Frequent reconciliations on the same accounts mean someone is changing passwords outside the Vault. Find out who and why.
- **SIEM.** Forward Vault audit events to your SIEM and alert on accounts that stop rotating, not only on failures.

The REST API makes the daily check easy to script, using the `savedFilter` parameter on the Accounts endpoint:

```bash
PVWA="https://pvwa.example.com/PasswordVault"
# $TOKEN comes from a prior logon with a read-only API user (see the Idira cheat sheet)

# Accounts the CPM has stopped managing after repeated or unrecoverable errors
curl -s "$PVWA/API/Accounts?savedFilter=DisabledPasswordByCPM&limit=1000" -H "Authorization: $TOKEN"

# Accounts whose last change or verification failed (FailedReconcile also exists)
curl -s "$PVWA/API/Accounts?savedFilter=FailedChange&limit=1000" -H "Authorization: $TOKEN"
curl -s "$PVWA/API/Accounts?savedFilter=FailedVerify&limit=1000" -H "Authorization: $TOKEN"
```

Each account returned includes a `secretManagement` object with `automaticManagementEnabled`, `status` and the last verified and reconciled times. The default page size is 50 and the maximum 1,000, so use `offset` for larger results.

## A sensible onboarding routine

1. **Agree the platform first.** Duplicate a built-in platform, align its password rules with the target's policy and agree change windows with the system owner.
2. **Link logon and reconcile accounts** before the first change, and test the reconcile account on its own.
3. **Find dependants.** Windows services, scheduled tasks, scripts and configuration files that use the account will break when it rotates. The CPM can update services and scheduled tasks as dependent accounts (usages) when it changes the main password; the rest need a plan with the application owner.
4. **Verify before you change.** Run a verification, a manual change and another verification on a pilot group.
5. **Roll out in waves** and review failed and disabled accounts after each one.

## Next steps

- Keep the [Idira cheat sheet](/resources/idira-cheat-sheet) open for CPM logs, ports and first checks.
- Practise the CPM questions in the [Idira interview questions](/resources/idira-interview-questions), especially verify, change and reconcile.
- Build a Vault, PVWA and CPM yourself with the [home lab guide](/resources/home-lab-guide), then break a reconcile account on purpose and fix it.
- See where rotation fits alongside approvals and exclusive access in [Just-in-time privileged access](/articles/just-in-time-privileged-access), and how it applies to service accounts in [Non-human identities](/articles/non-human-identities-service-accounts).
- For guided labs with a trainer, see our [Idira (formerly CyberArk) training](/idira-cyberark-training) or [book a demo](/book-demo).

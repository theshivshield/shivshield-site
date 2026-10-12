---
title: 'Idira (CyberArk) PAM interview questions: 15 you should be able to answer'
description: 'Fifteen common Idira (formerly CyberArk) PAM interview questions, from architecture to troubleshooting, with short answers to practise with.'
date: 2026-10-09
platform: idira
---

These are questions that come up again and again in PAM engineer and CyberArk administrator interviews. Short answers are given so you can check yourself. In a real interview, add an example from your own lab or project.

## Architecture

**1. What are the main components of a self-hosted Idira (CyberArk) PAM deployment?**
The Digital Vault stores credentials and audit data. The Password Vault Web Access (PVWA) is the web interface. The Central Policy Manager (CPM) changes and verifies passwords. The Privileged Session Manager (PSM) isolates and records sessions, and PSM for SSH (PSMP) does the same for SSH connections.

**2. Why is the Vault server hardened and kept off the domain?**
It holds every privileged credential. Keeping it as a standalone, hardened server with only the Vault protocol port open reduces the ways an attacker could reach it.

**3. What are the Server key and the Master key used for?**
The Server key encrypts the Vault's data and is needed every time the Vault starts. The Master key (the recovery private key) is only for emergencies, such as recovering access, and is stored offline in a safe place.

**4. What does the Vault use to communicate with components?**
Components connect to the Vault over its proprietary protocol on TCP port 1858.

## Safes, platforms and accounts

**5. What is a safe, and how do you design them?**
A safe is a container for accounts with its own members and permissions. A common design creates safes by team, platform or environment, so that access follows least privilege and is easy to audit.

**6. What is a platform?**
A platform defines how a type of account is managed: how passwords are changed, verified and reconciled, the password policy, and which session connection components are allowed.

**7. What is the difference between change, verify and reconcile?**
Change sets a new password. Verify checks that the stored password still works. Reconcile uses a privileged reconcile account to reset a password that is out of sync.

**8. What is a logon account?**
An account the CPM uses to log on to a target when the managed account itself cannot log on remotely, for example a root account on Linux that is not allowed to SSH in directly.

**9. What is the Master Policy?**
The global set of rules for privileged access, such as whether passwords need dual control, one-time use or session recording, with exceptions set per platform.

## Sessions and monitoring

**10. How does PSM protect a session?**
The user connects to the PSM server, which opens the session to the target with credentials from the Vault. The user never sees the password, and the session can be recorded and monitored live.

**11. What is a connection component?**
A configuration that tells PSM how to open a particular type of session, such as RDP, SSH or a web application.

**12. What does Privileged Threat Analytics (PTA) do?**
It analyses privileged activity and network traffic to detect risky behaviour, such as credential theft or unusual access, and can respond automatically, for example by rotating a password.

## Troubleshooting

**13. A password change fails. Where do you look first?**
The CPM logs, especially the error in the account's activity and the CPM's trace logs, then the platform settings and the reconcile account.

**14. Users cannot connect through PSM. What do you check?**
Whether the PSM service is running, the connection component, network connectivity from PSM to the target, the account's permissions, and the PSM logs.

**15. What would you check after a Vault restart?**
That the Vault service is up, components reconnect, the CPM is changing passwords again, and the logs show no errors.

## Practise in a lab

The best answers come from experience. Build these components in a lab, break them on purpose, and fix them. Our Idira (formerly CyberArk) course includes a full lab and a mock interview.

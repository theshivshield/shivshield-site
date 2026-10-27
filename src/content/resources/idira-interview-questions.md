---
title: "Idira (formerly CyberArk) interview questions: 33 PAM questions with model answers"
description: "Idira (formerly CyberArk) PAM interview questions by topic: architecture, Vault keys, safes, CPM, PSM, PTA, Privilege Cloud, troubleshooting and scenarios."
kind: "interview-questions"
platform: "idira"
updated: 2026-10-26
---

These questions come up again and again in interviews for PAM engineer, Idira (formerly CyberArk) administrator and privileged access analyst roles. They are grouped by topic, and each has a short model answer you can check yourself against.

Palo Alto Networks completed its acquisition of CyberArk in February 2026 and introduced Idira as the platform's new name in May 2026, so expect interviewers to use both names. The components, the logs and the questions are the same.

**How to use this page:** read a question, answer it out loud, then compare your answer with the model one. The model answer gives you the core facts. In a real interview, add one example from your own lab or project, because that is what separates a memorised answer from real experience.

## Architecture

**1. What are the main components of a self-hosted Idira PAM deployment?**

The Digital Vault stores credentials, policies and audit data. The Password Vault Web Access (PVWA) is the web interface for users and administrators. The Central Policy Manager (CPM) changes, verifies and reconciles passwords on target systems. The Privileged Session Manager (PSM) isolates and records sessions, and PSM for SSH (PSMP) does the same for SSH connections from a Linux proxy.

**2. How do the components connect and authenticate to the Vault?**

Every component talks to the Vault over the Vault's own protocol on TCP port 1858. Each component has a `Vault.ini` file with the Vault's address and port, and logs on as its own component user (for example, the CPM logs on as the PasswordManager user) using a credential file. If the credential file and the user's password in the Vault fall out of step, the component cannot log on, which is a common reason for a component showing as disconnected.

**3. How would you design for high availability and disaster recovery?**

For the Vault, the usual options are a Vault cluster for local high availability and a Disaster Recovery (DR) Vault at a second site, kept in sync by the Disaster Recovery service. PVWA servers sit behind a load balancer, and PSM servers can be load balanced too. CPMs scale differently: each safe is managed by one CPM, so you add CPMs and split safes between them, usually by location or network zone. Whatever the design, test failover regularly, not just once at go-live.

**4. How do applications get credentials without hard-coding them?**

Through Idira's secrets management products. The Credential Provider is an agent on the application server that fetches credentials from the Vault and caches them locally, while the Central Credential Provider (CCP) offers the same through a web service, so nothing is installed on the application server. The Credential Providers identify the calling application by attributes such as its path, hash, operating system user or address. Secrets Manager (built on Conjur, and available self-hosted or as SaaS) covers secrets for DevOps and cloud-native workloads such as pipelines, containers and Kubernetes.

## Vault and keys

**5. Why is the Vault hardened and kept off the domain?**

It holds every privileged credential in the organisation, so it is the most valuable target in the environment. The installation hardens the Windows server and the Vault manages the server's firewall so that only the traffic it needs is allowed, mainly the Vault protocol on port 1858. Keeping the Vault out of the domain means a compromised domain administrator account does not automatically give an attacker a route onto the Vault server.

**6. Explain the Vault's encryption keys.**

The Vault uses layered encryption: each file has its own key, file keys are protected by safe keys, and safe keys are protected by the Server key. The Server key is needed every time the Vault service starts, so it lives on the Vault server or, better, in a hardware security module (HSM). The recovery key pair is for emergencies: the recovery public key stays on the server, while the recovery private key (often called the Master key) is kept offline, for example on removable media in a physical safe.

**7. What is the Master user, and when would you use it?**

Master is a built-in Vault user with full rights on every safe. It can only log on when the recovery private key is made available to the Vault, usually by pointing the Vault's configuration at the key and logging on through the PrivateArk Client on the Vault server. It is a last resort, for example when the Administrator user is suspended and no other administrator can unlock it. After use, the key goes back offline and the event is documented.

**8. How do you back up the Vault, and is the DR Vault a backup?**

The standard method uses the PAReplicate utility, which runs as a Vault backup user and copies Vault data to a separate server with the replicate component installed, from where your enterprise backup tool takes it to long-term storage. The DR Vault is not a backup, because it replicates changes: a deleted safe or corrupted data reaches the DR site as well. You need both, and you should test a restore, not just check that the backup job ran.

## Safes, platforms and accounts

**9. What is a safe, and how do you design them?**

A safe is a container for accounts with its own member list, permissions and audit trail. Good designs follow a naming convention and group accounts by owner, platform type and environment, for example one safe for production Windows domain administrator accounts owned by the infrastructure team. This keeps access to least privilege, makes it easy to assign the right CPM, and gives auditors a clear answer to "who can use what?".

**10. What is the difference between the List, Use and Retrieve safe permissions?**

List accounts lets a member see that accounts exist. Use accounts lets them connect through PSM with the credential without ever seeing it. Retrieve accounts lets them show or copy the password itself. Most users should get List and Use only, so their sessions go through PSM and are recorded, with Retrieve kept for the few cases that genuinely need the password.

**11. What is a platform, and what do you configure on it?**

A platform defines how a type of account is managed: the password complexity rules, how often passwords are changed and verified, reconcile settings, allowed change times and which PSM connection components can be used. Accounts inherit these settings, so you can change behaviour for thousands of accounts in one place. Good practice is to duplicate a built-in platform and change the copy, keeping the original as a clean reference.

**12. What is the Master Policy?**

The Master Policy is the organisation-wide baseline for privileged access, covering rules such as whether access needs dual control, whether passwords are one-time use, whether sessions must be recorded and how often passwords change. It is set once in PVWA, and exceptions are set per platform for accounts that need different rules. This keeps the baseline consistent and makes every exception visible to auditors.

**13. Explain dual control, exclusive access and one-time passwords.**

Dual control means a user needs approval from one or more authorised approvers before using an account. Exclusive access means only one user can have the account checked out at a time, and others wait until it is checked back in. One-time password means the CPM changes the password after it has been released, once the platform's minimum validity period has passed, so a password someone saw yesterday no longer works. Together they give you approval, accountability and a short life for any exposed password.

**14. How do you find and onboard accounts at scale?**

Accounts Discovery scans Windows domains and Unix hosts for privileged accounts, including local administrators and service accounts with their dependencies. Discovered accounts appear as pending accounts, and onboarding rules automatically add those that match your criteria to a chosen safe and platform. For accounts you already have in a list, bulk onboarding through the REST API or a file upload is quicker than adding them one by one.

## Central Policy Manager (CPM)

**15. What does the CPM do, and how does it decide when to act?**

The CPM is a Windows service that changes, verifies and reconciles passwords on targets according to platform policy. It regularly scans the safes assigned to it and acts when a change or verification is due, or when a user requests an immediate change. You can restrict changes to allowed days and hours on the platform, which matters for systems that cannot tolerate a change during business hours.

**16. What is the difference between change, verify and reconcile?**

Change logs on to the target, sets a new password and stores it in the Vault. Verify logs on with the stored password to confirm it still works. Reconcile uses a separate privileged reconcile account to reset the password when the stored one no longer works, for example after someone changed it outside the Vault.

**17. What is the difference between a logon account and a reconcile account?**

A logon account is used to log on to a target when the managed account cannot log on remotely itself, such as a Linux root account that is not allowed to connect over SSH. A reconcile account has rights to reset other accounts' passwords, so the CPM uses it only when a managed account's password is out of sync. Both are themselves managed accounts in the Vault, linked to the target account (reconcile accounts can also be set at platform level).

**18. What is a CPM plug-in, and when would you use the Terminal Plugin Controller (TPC)?**

A plug-in is the code the CPM runs to change a password on a particular kind of system, such as Windows, Unix over SSH or a database. The Terminal Plugin Controller lets you support a system with no built-in plug-in, using a process file and a prompts file that describe the conversation with the target: what to send and which responses to expect. It is the usual answer for network devices and appliances with an unusual command line.

## PSM and PSMP

**19. How does PSM protect a session?**

The user connects to the PSM server, usually by clicking Connect in PVWA, and PSM opens the session to the target using the credential from the Vault. The user never sees the password, and targets can be configured to accept administrative connections only from PSM, making it the single controlled path in. Sessions can be recorded, monitored live and terminated if something looks wrong.

**20. What are PSMConnect and PSMAdminConnect?**

They are local users created on the PSM server during installation. PSMConnect runs users' sessions inside the hardened PSM environment, and PSMAdminConnect is used when auditors monitor live sessions. They are usually onboarded to the Vault so their passwords are managed, and problems with them, such as an expired or locked password, are a classic reason why every PSM connection suddenly fails.

**21. What is a connection component?**

A connection component tells PSM how to open a particular kind of session, such as RDP, SSH, a database client or a web application. Web-based components drive a browser and fill in the login form automatically, so the user never sees the credential. You assign connection components to platforms, which controls which connection options users see for each account.

**22. How do users connect through PSMP?**

Users connect to the PSMP server with their normal SSH client, using a connection string that combines their Vault user name, the target account and the target address, for example `ssh jsmith@root@10.0.0.25@psmp.example.com`. PSMP authenticates the user, fetches the credential from the Vault and opens the session to the target, recording it on the way. This suits Linux administrators who prefer their own terminal to a web portal.

**23. Where are session recordings stored, and who can view them?**

PSM records locally while the session runs, then uploads the recording to a recordings safe in the Vault when the session ends. Users with audit permissions on that safe can replay recordings in PVWA and search the audit data captured with them, such as SSH commands or window titles. Recordings use a lot of storage, so plan Vault capacity and retention policies early.

## PTA, Privilege Cloud and EPM

**24. What does Privileged Threat Analytics (PTA) do?**

PTA analyses privileged activity from sources such as the Vault's audit log, domain controller events and PSM sessions to detect risky behaviour. Typical detections include suspected credential theft (a privileged account used without being retrieved from the Vault), unmanaged privileged accounts and Kerberos attacks such as Golden Ticket. It can respond automatically, for example by rotating a credential or suspending a risky session.

**25. What is Privilege Cloud, and what does the customer still run?**

Privilege Cloud is the software-as-a-service version of the PAM solution: the vendor hosts and maintains the Vault and the web portal. The customer still installs connector servers in their own network, which run the CPM and PSM close to the targets and connect outbound to the cloud service. Safes, platforms and accounts work the same way as self-hosted, while Vault hardening, upgrades and backups move to the vendor.

**26. How is Endpoint Privilege Manager (EPM) different from PAM?**

PAM manages and monitors privileged accounts and sessions on servers and infrastructure. EPM works on endpoints: it removes local administrator rights from users, elevates specific trusted applications when needed, and blocks or controls unknown ones. Many organisations run both, because local administrator rights on laptops are one of the most common routes for attackers to escalate privilege.

## Troubleshooting

**27. A password change fails. Where do you look first?**

Start with the error shown on the account in PVWA, then the CPM logs on the CPM server: `pm_error.log` for errors and the plug-in's third-party log for the conversation with the target. Then check the basics: network access from the CPM to the target, the platform settings, whether the platform's password rules match the target's own complexity policy, and whether a logon or reconcile account is needed. If the account is out of sync, reconcile it rather than retrying the change.

**28. Users cannot connect through PSM. What do you check?**

First find out whether it affects everyone or one target. If everyone, check the PSM service, the PSMConnect and PSMAdminConnect users and the PSM server's connection to the Vault. If one target, check network access from PSM to the target, the connection component on the platform and whether the credential itself is valid. The PSM logs and the Windows event log on the PSM server usually show the exact failure.

**29. A component shows as disconnected in System Health. What do you do?**

Check the component's service and logs on its server, then network access to the Vault on port 1858. A frequent cause is the component user: its credential file no longer matches the password in the Vault, or the user has been suspended after failed logons. The usual fix is to reset the user's password in the Vault, recreate the credential file with the CreateCredFile utility and restart the service.

## Scenario questions

**30. An auditor asks who used the production domain administrator account last quarter and what they did. What would you do?**

I would run the activity reports for that account and its safe over the period, which show every retrieval, connection and password change with user names and times. Where access went through PSM, I would include the recordings and captured commands for the sessions that matter. I would also check whether the account was used outside the Vault, using PTA alerts or domain controller logs, because that is the auditor's next question. Then I would hand over the evidence with a short written summary rather than raw exports.

**31. You need to onboard 2,000 Windows local administrator accounts. How would you approach it?**

I would not add them by hand. I would agree the safe design and platform first, then run Accounts Discovery and create onboarding rules that place the accounts in the right safes automatically. Before letting the CPM change anything, I would pilot on a small group of servers, confirm that verify and change both succeed, and check with server owners that no service or scheduled task depends on those passwords. Then I would roll out in waves and review CPM errors after each one.

**32. A third-party vendor needs access to one production server for a week. What would you do?**

I would never hand the vendor a password. I would give their user access to the specific account only, through PSM, by adding them as a safe member with an expiry date at the end of the agreed week. I would require approval for each connection with dual control, record every session and, if the risk is high, monitor live. When the week ends, access expires and the password is rotated, so nothing the vendor might have seen still works.

**33. PTA raises a suspected credential theft alert on a domain administrator account at 2am. What would you do?**

I would treat it as a possible incident, not noise. First I would check which machine the account was used from, whether it was retrieved from the Vault, and whether there is a legitimate explanation such as an approved change. If not, I would rotate the password immediately (PTA can do this automatically) and pass the details to the security operations team to investigate the source machine. Afterwards I would ask why the account could be used outside the Vault at all, and tighten where domain administrators can log on.

## Next steps

- Practise in a lab: install a Vault, PVWA, CPM and PSM, then break them on purpose and fix them. The [home lab guide](/resources/home-lab-guide) shows how to start.
- Revise component names, logs and ports with the [Idira cheat sheet](/resources/idira-cheat-sheet).
- Read [CyberArk is now Idira](/articles/cyberark-is-now-idira) so you can talk confidently about the rename, [how Idira CPM rotates privileged passwords](/articles/idira-cpm-password-rotation-explained) for more depth on questions 15 to 18, and [Idira vs BeyondTrust](/articles/cyberark-vs-beyondtrust) for the comparison questions interviewers like.
- If you want a full lab and a mock interview with a trainer, see the [Idira (formerly CyberArk) training](/idira-cyberark-training) or [book a demo](/book-demo).

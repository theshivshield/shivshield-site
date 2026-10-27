---
title: "Idira (formerly CyberArk) PAM cheat sheet: components, ports, admin tasks and fixes"
description: "Quick reference for Idira (formerly CyberArk) PAM: what each component does, default communication flows, where to do key admin tasks, log files and first checks for common errors."
kind: "cheat-sheet"
platform: "idira"
updated: 2026-10-26
---

A one-page reference for Idira (formerly CyberArk) Privileged Access Manager, for administrators and engineers who know the basics and want the facts in one place. Palo Alto Networks introduced Idira as the platform's new name in May 2026, and the brand is changing in phases: PAM Self-Hosted 15.2 is the first version with the Idira logo and name in its interface, and that phase is branding only. Folder paths, service names, file names and older documentation still say CyberArk, so this sheet uses the names you will actually see.

The defaults below are for a typical self-hosted deployment. Versions differ, so check the documentation for your release before you change a firewall rule or a production setting.

## Components at a glance

| Component | What it does | Where it runs |
|---|---|---|
| Digital Vault | Encrypted store for credentials, safes, policies and audit data. Every other component talks to it. | Hardened Windows server, kept off the domain |
| PVWA (Password Vault Web Access) | Web interface for users and administrators, and the REST API | Windows server with IIS |
| CPM (Central Policy Manager) | Changes, verifies and reconciles passwords on targets; runs discovery | Windows server |
| PSM (Privileged Session Manager) | Isolates, monitors and records sessions (RDP, web, database and other clients) | Windows server with Remote Desktop Session Host |
| PSMP (PSM for SSH) | Isolates and records SSH sessions | Linux server |
| PTA (Privileged Threat Analytics) | Detects suspicious use of privileged accounts and can trigger rotation | Linux server in self-hosted deployments; check the documentation for your edition's threat detection options |
| PrivateArk Client | Older Windows client for Vault administration: users, Master logon, some Vault settings | Admin workstation or Vault server |
| DR Vault and Vault cluster | Disaster recovery at a second site; local high availability | Windows servers |
| Credential Provider and Central Credential Provider (CCP) | Give applications credentials without hard-coding them | Agent on the application server, or a web service (CCP) |
| Secrets Manager (built on Conjur) | Secrets for DevOps, containers and pipelines | Self-hosted (Linux or containers) or SaaS |
| EPM (Endpoint Privilege Manager) | Removes local admin rights and controls elevation on endpoints | SaaS console with endpoint agents |

**Privilege Cloud** is the SaaS version. The vendor hosts the Vault and PVWA, and you install the connector components (CPM and PSM, plus connector management) on your own servers. Connectors make outbound connections only. Take the exact host names and ports from your tenant's connector prerequisites rather than from memory.

## Default communication flows

| From | To | Port and protocol | Purpose |
|---|---|---|---|
| PVWA, CPM, PSM, PSMP, PTA, backup server | Vault | TCP 1858 (Vault protocol) | Logon and every Vault operation |
| DR Vault | Primary Vault | TCP 1858 | Replication by the DR service |
| User browser | PVWA | TCP 443 (HTTPS) | Web interface and REST API |
| User RDP client | PSM | TCP 3389 (RDP) | Sessions through PSM |
| User browser | PSM HTML5 gateway | TCP 443 | Browser-based PSM sessions |
| PSM HTML5 gateway | PSM | TCP 3389 (RDP) | Relays the browser session to PSM |
| User SSH client | PSMP | TCP 22 | SSH sessions through PSMP |
| PSM or PSMP | Target | The target's protocol: 3389, 22, 443 or a database port | The session itself |
| CPM | Windows targets | SMB 445, RPC 135 and dynamic RPC ports | Local account changes |
| CPM | Unix and Linux targets | TCP 22 | Changes over SSH |
| CPM | Domain controllers | Depends on the platform plugin; check its documented requirements | Domain account changes |
| Vault | Directory | LDAP 389 or LDAPS 636 | LDAP integration for users |
| Vault | SIEM | Syslog (often UDP 514, configurable) | Audit events |
| Vault | Mail server | SMTP (configurable) | Event notifications |

The Vault manages its own Windows firewall and allows only what it needs. If you must allow something extra, such as a monitoring agent, the `AllowNonStandardFWAddresses` parameter in `DBParm.ini` controls it.

## Component users and credential files

| Component | Vault user(s) | Credential file |
|---|---|---|
| CPM | PasswordManager (each extra CPM has its own user) | `user.ini` |
| PVWA | PVWAAppUser and PVWAGWUser | `AppUser.ini` and `GWUser.ini` |
| PSM | PSMApp_&lt;host&gt; and PSMGw_&lt;host&gt; | `psmapp.cred` and `psmgw.cred` |

PSM also relies on two Windows users, PSMConnect and PSMAdminConnect (local users on the PSM server by default, or domain users in some deployments). PSMConnect opens every user session and PSMAdminConnect is used to monitor live sessions. They are not Vault users. If PSMConnect is locked or its password expires, every PSM session fails; if PSMAdminConnect fails, live monitoring stops working.

When a credential file and the Vault password fall out of step, the component cannot log on. The usual fix: reset the user's password in the Vault, recreate the file, restart the service.

```powershell
# Run from the component folder that contains CreateCredFile.exe.
# Newer versions add hardening options (for example /EntropyFile, /DPAPIMachineProtection,
# /AppType, /Hostname). Check the options for your version before running it.
# Give only the file name (.\CreateCredFile.exe user.ini) to be prompted instead,
# which keeps the password out of your shell history.
.\CreateCredFile.exe user.ini Password /Username PasswordManager /Password <new-password>
```

## Key admin tasks and where to do them

| Task | Where |
|---|---|
| Create a safe, add members, set permissions | PVWA > Policies > Access Control (Safes) |
| Add an account | PVWA > Accounts > Accounts View > Add account |
| Change, verify or reconcile a password now | The account's details page in PVWA |
| Edit password rules or connection components for a platform | PVWA > Administration > Platform Management |
| Organisation-wide rules: dual control, exclusive use, one-time passwords, recording | PVWA > Policies > Master Policy |
| Connect LDAP directories and map groups | PVWA > Administration > LDAP Integration |
| PVWA settings and connection components | PVWA > Administration > Options |
| Component status | PVWA > Administration > System Health |
| Recordings and live sessions | PVWA > Monitoring |
| Activity and entitlement reports | PVWA > Reports |
| Discover and bulk onboard accounts | PVWA Accounts Discovery, pending accounts and onboarding rules |
| Activate a suspended user, manage Vault users and groups | PrivateArk Client (Tools > Administrative Tools > Users and Groups), or PVWA user management in recent versions |
| Vault parameters and firewall exceptions | `DBParm.ini` on the Vault server, then restart the Vault service |
| Back up the Vault | PAReplicate on the backup server, on a schedule |

## Vault keys and files

- **Server key:** needed every time the Vault service starts. Kept on the Vault server or, better, in a hardware security module (HSM).
- **Recovery public key:** stays on the Vault server.
- **Recovery private key:** kept offline on the Master CD or equivalent secure media, never on the Vault server. Needed only to log on as the Master user or for emergency recovery.
- **`DBParm.ini`:** the main Vault parameter file, including key locations and firewall exceptions.
- **The DR Vault is not a backup.** Deletions and corruption replicate too. Keep PAReplicate backups and test a restore.
- **Licence file:** the PAM Self-Hosted 15.2 release notes say that from 6 September 2026 licence files are downloaded through the Ecosystem Hub, no longer from the Idira Community and Marketplace.

## Log files

Default locations under each component's installation folder. Treat these as starting points, because your team may have installed elsewhere.

| Component | Folder | Files to read first |
|---|---|---|
| Vault | `PrivateArk\Server\Logs` | `ITALog.log`, then trace files for detail |
| CPM | `Password Manager\Logs` | `pm.log`, `pm_error.log`; plugin output in `Logs\ThirdParty` |
| PVWA | `%windir%\Temp\PVWA` | PVWA application logs, plus the IIS logs |
| PSM | `PSM\Logs` | `PSMConsole.log`, `PSMTrace.log`; connection component logs in `Logs\Components` |
| PSMP | `/var/opt/CARKpsmp/logs` | `PSMPConsole.log`, `PSMPTrace.log` |

Do not forget the Windows event logs on each server, especially for service start failures and AppLocker blocks on PSM.

## Common errors and first checks

| Symptom | First checks |
|---|---|
| Component shows as disconnected in System Health | Is the service running? Can the server reach the Vault on 1858? Is the component user suspended, or its credential file out of step? |
| Vault service will not start | Is the Server key reachable (path or HSM)? Disk space? Licence valid? Read `ITALog.log` |
| CPM cannot change a Windows password | Network path from CPM (445, 135, RPC), account locked or disabled, target password policy stricter than the platform's rules, reconcile account configured |
| Verify fails after a manual change | Reconcile the account, then find out who changed it outside the Vault and why |
| PSM fails for every user | PSM service, PSMConnect (locked or password expired?), Remote Desktop Services licensing, PSM to Vault connectivity |
| PSM fails for one target | Network path from PSM to the target, the platform's connection component, valid credentials, NLA or TLS settings on the target |
| A new connection component is blocked on PSM | AppLocker: add the executable to `PSMConfigureAppLocker.xml` and rerun `PSMConfigureAppLocker.ps1` |
| LDAP users cannot log on to PVWA | Bind account password, LDAPS certificate trust, directory mapping, user not in a mapped group |
| SAML logon to PVWA fails | Certificate, clock skew between servers, matching IdP and PVWA URLs |
| Discovery finds nothing | Scan account permissions, network path, onboarding rule filters |

## REST API and PowerShell quick start

```bash
PVWA="https://pvwa.example.com/PasswordVault"

# Log on with the CyberArk method (LDAP and RADIUS have their own logon paths).
# The response body is the session token.
TOKEN=$(curl -s -X POST "$PVWA/API/auth/Cyberark/Logon" \
  -H "Content-Type: application/json" \
  -d '{"username":"apiuser","password":"<password>"}' | tr -d '"')

# Search accounts and list safes
curl -s "$PVWA/API/Accounts?search=svc_sql" -H "Authorization: $TOKEN"
curl -s "$PVWA/API/Safes" -H "Authorization: $TOKEN"

# Log off
curl -s -X POST "$PVWA/API/Auth/Logoff" -H "Authorization: $TOKEN"
```

```powershell
# psPAS is a popular community-maintained module, not a vendor product
Install-Module psPAS -Scope CurrentUser
New-PASSession -Credential (Get-Credential) -BaseURI "https://pvwa.example.com" -type CyberArk
Get-PASAccount -search "svc_sql"
Close-PASSession
```

Use a dedicated API user with only the safe permissions it needs, and never put its password in a script you commit.

## Next steps

- Test yourself with the [Idira interview questions](/resources/idira-interview-questions), which cover the same components in interview form.
- Build the components yourself using the [home lab guide](/resources/home-lab-guide), then break them on purpose and use this sheet to fix them.
- Go deeper on password management in [how Idira CPM rotates privileged passwords](/articles/idira-cpm-password-rotation-explained).
- Read [CyberArk is now Idira](/articles/cyberark-is-now-idira) and [just-in-time privileged access](/articles/just-in-time-privileged-access) for the bigger picture.
- For a guided lab with a trainer, see the [Idira (formerly CyberArk) training](/idira-cyberark-training) or [book a demo](/book-demo).

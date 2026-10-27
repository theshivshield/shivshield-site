---
title: "Microsoft Entra ID cheat sheet: hybrid sync, Conditional Access, PIM, governance, Graph"
description: "Microsoft Entra ID (formerly Azure Active Directory) quick reference: hybrid sync and sign-in options, Conditional Access building blocks, PIM, governance and Graph PowerShell commands."
kind: "cheat-sheet"
platform: "entra"
updated: 2026-10-26
---

A quick reference for administrators and engineers working with Microsoft Entra ID (formerly Azure Active Directory). Microsoft renames features and moves menus often, so treat menu paths as a guide and check Microsoft Learn before you change production.

## Licence map

Many "why can I not see this setting?" questions are licence questions.

| Capability | Typically needs |
|---|---|
| Users, groups, basic SSO, security defaults, sync from AD | Entra ID Free |
| Conditional Access, dynamic groups, self-service password reset with writeback | Entra ID P1 |
| Risk-based policies (Identity Protection), Privileged Identity Management (PIM), access reviews | Entra ID P2 |
| Lifecycle workflows and the wider governance feature set | Microsoft Entra ID Governance |

Licensing changes over time. Check Microsoft's current comparison page before you design around a feature.

## Hybrid identity

**Sync engines**

| | Microsoft Entra Connect Sync | Microsoft Entra Cloud Sync |
|---|---|---|
| What you install | A full sync server on Windows Server with its own database | Lightweight provisioning agents; configuration lives in the cloud |
| High availability | A second server in staging mode | Several active agents |
| Disconnected AD forests | Not supported: the sync server needs network access to every forest | Supported |
| Default sync interval | Every 30 minutes | Every two minutes |
| Choose it when | You need features or customisation Cloud Sync does not offer | Starting fresh, simpler topologies, mergers and acquisitions |

Microsoft describes Cloud Sync as its strategic direction for hybrid identity synchronisation and says new features are being developed primarily on it, making it the recommended path for most organisations. In April 2026 it announced a phased transition from Connect Sync to Cloud Sync: from July 2026 it began notifying tenants of their individual transition windows, starting with those whose needs Cloud Sync already meets ([Microsoft Entra what's new](https://learn.microsoft.com/en-us/entra/fundamentals/whats-new)). Check the feature comparison in Microsoft's migration decision guide against your requirements, such as writeback options and custom sync rules, before you plan the move.

**Sign-in methods**

| Method | How it works | Notes |
|---|---|---|
| Password hash sync (PHS) | A hash of the AD password hash is synced; Entra ID authenticates the user | Simplest and most resilient; enables leaked credential detection |
| Pass-through authentication (PTA) | Agents validate the password against AD in real time | On-premises password policy applies; run several agents |
| Federation (AD FS or another IdP) | An on-premises or third-party IdP authenticates the user | Most complex; Microsoft recommends moving to cloud authentication |

Also know: Seamless SSO, password writeback (for self-service password reset), staged rollout (to move from federation to cloud authentication group by group), soft match and hard match (`ms-DS-ConsistencyGuid` as the source anchor), and Entra Connect Health. Since 1 June 2026, Entra ID blocks Connect Sync and Cloud Sync from hard-matching a new AD user to an existing cloud-managed user that holds a Microsoft Entra role, which stops attackers taking over privileged cloud accounts from on-premises AD.

```powershell
# On the Entra Connect Sync server
Import-Module ADSync
Get-ADSyncScheduler                              # interval, next run, staging mode
Start-ADSyncSyncCycle -PolicyType Delta          # sync changes now
Start-ADSyncSyncCycle -PolicyType Initial        # full sync after scope or rule changes
Set-ADSyncScheduler -SyncCycleEnabled $false     # pause before maintenance
Set-ADSyncScheduler -SyncCycleEnabled $true      # resume
```

## Conditional Access building blocks

| Part | Options |
|---|---|
| Users | Include and exclude users, groups, directory roles, guests and external users; workload identities need extra licensing |
| Target resources | Cloud apps, user actions (register security information, register or join devices), authentication contexts |
| Network | Named locations, trusted IP ranges, countries |
| Conditions | User risk, sign-in risk, insider risk, device platforms, client apps, filter for devices, authentication flows |
| Grant | Block, or require: MFA, an authentication strength, a compliant device, a Microsoft Entra hybrid joined device, an app protection policy, a password change, terms of use. Choose "all" or "one" of the selected controls. The older "approved client app" control is retired: policies that use it became read-only on 30 June 2026, so use "app protection policy" instead |
| Session | App enforced restrictions, Conditional Access App Control, sign-in frequency, persistent browser session, continuous access evaluation, disable resilience defaults |

**How evaluation works:** this is not first-match. Every policy that applies to a sign-in is enforced together. A block in any policy wins, and the grant requirements of all applying policies must be met.

**Baseline set most tenants start with**

1. Two emergency access (break-glass) accounts excluded from every policy, with sign-in alerts.
2. Phishing-resistant authentication strength (or at least MFA) for admin roles.
3. MFA for all users.
4. Block legacy authentication (client apps: Exchange ActiveSync and other clients).
5. Protect security information registration with the user action condition.
6. With P2: sign-in risk requires MFA; high user risk requires a secure password change.
7. A compliant or hybrid joined device for admin portals and sensitive apps.

Create new policies in **report-only** mode, use the **What If** tool, and read the Conditional Access tab in sign-in logs before switching a policy on. Review the Microsoft-managed policies in your tenant too. For the reasoning behind each policy, see [designing Conditional Access policies](/articles/entra-conditional-access-policy-design).

## Authentication methods: dates to know

| Date | Change |
|---|---|
| 30 September 2025 | Methods can no longer be managed in the legacy MFA and SSPR policies; use the authentication methods policy |
| 1 September 2026 | Passkeys become the default sign-in experience and are enabled automatically for users enabled for SMS or voice, with a registration nudge |
| 1 February 2027 | Microsoft-provided SMS and voice delivery retires for all users except Global Administrators and external users (including for SSPR). Users whose only MFA method is SMS or voice must register a passkey to continue |
| 1 July 2027 | The same retirement for Global Administrators and external users |

Organisations that still need SMS or voice can use a telephony provider from Microsoft Security Store, which Microsoft says customers can configure from 30 October 2026. Check the [SMS and voice retirement page](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-sms-voice-retirement) for the current details and opt-out options before you plan.

## Privileged Identity Management (PIM)

| Concept | Meaning |
|---|---|
| Eligible assignment | The user can activate the role when needed |
| Active assignment | Standing access; keep these rare and time-bound |
| Activation settings | Maximum duration, MFA or authentication context, justification, ticket details, approval |
| Scopes | Entra roles, Azure resource roles (management group, subscription, resource group, resource), and PIM for Groups |
| Assignment expiry | Eligible and active assignments can be time-bound |
| Access reviews | Periodic reviews of who holds each role |
| Alerts | For example, too many Global Administrators or roles assigned outside PIM |
| Audit | Activation history with who, when and why |

Configure it in the Privileged Identity Management area of the Microsoft Entra admin center. Start with Global Administrator, Privileged Role Administrator and other high-impact roles, and keep the break-glass accounts permanently active.

## Identity governance

| Feature | What it does |
|---|---|
| Entitlement management | Catalogues hold resources (groups, apps, SharePoint sites, roles). Access packages bundle them, and policies set who can request, approval, expiry and reviews. Connected organisations bring in guests |
| Access reviews | Recurring reviews of group, app and role access by managers, owners or the users themselves, with automatic removal of denied access |
| Lifecycle workflows | Joiner, mover and leaver tasks, such as a Temporary Access Pass for a new starter or removing groups on the last day, triggered by HR dates |
| Terms of use | Users accept terms before access, enforced through Conditional Access |
| Inbound provisioning | HR-driven provisioning from Workday or SuccessFactors, or API-driven provisioning from any HR source |

## Microsoft Graph PowerShell

The MSOnline module was retired in 2025, and the AzureAD module is deprecated and past the end of its support period, so build new scripts on Microsoft Graph PowerShell (or the Microsoft Entra PowerShell module, which is built on Graph).

```powershell
Install-Module Microsoft.Graph -Scope CurrentUser

# Ask only for the scopes you need; these cover the examples below
Connect-MgGraph -Scopes "User.ReadWrite.All","Group.ReadWrite.All","AuditLog.Read.All",
  "Policy.Read.All","RoleManagement.Read.Directory","UserAuthenticationMethod.Read.All",
  "Application.Read.All","Organization.Read.All"
Get-MgContext

# Users
Get-MgUser -UserId "priya@contoso.com" -Property DisplayName,Department,AccountEnabled |
  Select-Object DisplayName,Department,AccountEnabled
Get-MgUser -Filter "department eq 'Finance'" -ConsistencyLevel eventual -CountVariable n -All
Update-MgUser -UserId "priya@contoso.com" -Department "Security"
Revoke-MgUserSignInSession -UserId "priya@contoso.com"
Get-MgUserAuthenticationMethod -UserId "priya@contoso.com"

# Groups
$g = Get-MgGroup -Filter "displayName eq 'IAM Admins'"
Get-MgGroupMember -GroupId $g.Id -All
New-MgGroupMember -GroupId $g.Id -DirectoryObjectId (Get-MgUser -UserId "priya@contoso.com").Id

# Conditional Access and sign-ins
Get-MgIdentityConditionalAccessPolicy | Select-Object DisplayName,State
Get-MgAuditLogSignIn -Filter "userPrincipalName eq 'priya@contoso.com'" -Top 10

# Roles, apps and licences
Get-MgRoleManagementDirectoryRoleAssignment -All
Get-MgServicePrincipal -Filter "displayName eq 'Salesforce'"
Get-MgSubscribedSku | Select-Object SkuPartNumber,ConsumedUnits

Disconnect-MgGraph
```

## Sign-in error codes worth knowing

| Code | Usual meaning | First check |
|---|---|---|
| AADSTS50011 | Reply (redirect) URL mismatch | The redirect URI registered on the app |
| AADSTS50105 | User not assigned to the app | Assignment required setting and user or group assignment |
| AADSTS50076 | MFA required | The Conditional Access policy that applied |
| AADSTS53003 | Blocked by Conditional Access | Sign-in log, Conditional Access tab |
| AADSTS700016 | Application not found in the directory | App ID, tenant, admin consent |

Always copy the correlation ID and timestamp from the error page. They take you straight to the right sign-in log entry.

## Common issues and first checks

| Symptom | First checks |
|---|---|
| User blocked or prompted unexpectedly | Sign-in log Conditional Access tab, What If tool, overlapping policies, sign-in frequency settings |
| Sync export errors | Duplicate `proxyAddresses` or UPN, filtering scope, sync account permissions, Entra Connect Health |
| Duplicate cloud and on-premises user | Soft match (UPN or SMTP) or hard match (source anchor) not working |
| PIM activation fails | MFA requirement, pending approval, maximum duration, licence |
| Guest cannot get in | Cross-tenant access settings, external collaboration settings, Conditional Access for guests |

## Next steps

- Test yourself with the [Entra ID interview questions](/resources/entra-id-interview-questions).
- Read [Azure AD is now Entra ID](/articles/azure-ad-is-now-entra-id) and [phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- Build a hybrid lab with your own AD domain and a free tenant using the [home lab guide](/resources/home-lab-guide).
- For guided labs with a trainer, see the [Microsoft Entra ID training](/microsoft-entra-id-training) or [book a demo](/book-demo).

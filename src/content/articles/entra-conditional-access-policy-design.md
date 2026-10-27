---
title: "Designing Conditional Access policies in Microsoft Entra ID: a practical baseline"
description: "How Conditional Access evaluates sign-ins, a sensible baseline policy set, report-only testing, break-glass exclusions, naming, licensing and the mistakes that lock admins out."
date: 2026-10-26
platform: "entra"
author: "ShivShield"
tags: ["entra-id", "conditional-access", "mfa", "zero-trust", "access-management"]
draft: false
---

Conditional Access is where most security decisions in Microsoft Entra ID (formerly Azure Active Directory) are made: who must use MFA, which devices can reach company data, when legacy protocols are refused and when a sign-in is blocked. It is also the feature most likely to lock an organisation out of its own tenant when a policy is switched on in a hurry.

Good design is less about clever policies and more about a small, predictable set that the whole team understands. This article covers how Entra ID evaluates policies, licensing, a sensible baseline, testing and the mistakes we see most often.

## How Conditional Access thinks

Microsoft describes Conditional Access as bringing **signals** together to make **decisions** and **enforce** policy. At its simplest, each policy is an if-then statement: if a user wants to access a resource, then they must complete an action. Policies are enforced **after first-factor authentication**, so Conditional Access is not meant to be your front-line defence against attacks such as denial of service; it decides what happens once the first factor has been presented ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/overview)).

A policy has two halves:

- **Assignments** (the "if"): which users, groups, directory roles, agents or workload identities it covers; which **target resources** it protects (resources, user actions such as registering security information, or authentication contexts); the **network** (named locations, countries, trusted IP ranges); and **conditions** such as sign-in risk, user risk, device platforms, client apps, filter for devices and authentication flows.
- **Access controls** (the "then"): either **Block access**, or **Grant access** with requirements such as MFA, an authentication strength, a compliant device, a Microsoft Entra hybrid joined device, an app protection policy, a password change or terms of use. You choose **Require all the selected controls** or **Require one of the selected controls**. **Session controls** such as sign-in frequency and persistent browser session shape the session after access is granted.

Three evaluation rules explain most surprises:

1. **Every policy that applies is enforced.** If one policy requires MFA and another requires a compliant device, the user must satisfy both. If any applying policy blocks, the user is blocked.
2. **Exclude beats include.** A user who is both included and excluded is excluded.
3. **No policy means no extra requirement.** If no policy applies to a sign-in, tokens are issued. Conditional Access is not deny-by-default, so gaps in your assignments are real gaps ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/plan-conditional-access)).

## Licensing

Conditional Access requires **Microsoft Entra ID P1**. P1 is sold on its own and is included in plans such as Microsoft 365 E3, E5, F1 and F3, Enterprise Mobility + Security E3 and Microsoft 365 Business Premium ([Microsoft Entra licensing](https://learn.microsoft.com/entra/fundamentals/licensing)).

Some conditions need more:

- **Sign-in risk and user risk** come from Microsoft Entra ID Protection, which needs **Microsoft Entra ID P2** (included in Microsoft 365 E5).
- **Require device to be marked as compliant** depends on Microsoft Intune compliance policies and Intune licensing.
- **Policies for service principals** (workload identities) need Microsoft Entra Workload ID licensing.

If your Conditional Access licences lapse, existing policies are not switched off or deleted, but you can no longer edit them ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/overview)). Check the licensing pages for your own agreement, because bundles change.

## Security defaults and Microsoft-managed policies

**Security defaults** are a free, on-or-off baseline: they require everyone to register for MFA, require MFA for administrators and for users when necessary, block legacy authentication and device code flow, and protect privileged activities such as access to the Azure portal. Microsoft's guidance is that organisations with P1 or P2 licences are probably better served by Conditional Access, and that you must **disable security defaults** when Conditional Access policies replace them ([Microsoft Learn](https://learn.microsoft.com/entra/fundamentals/security-defaults)). Plan that cutover so there is no window with neither in force.

**Microsoft-managed policies** are Conditional Access policies that Microsoft creates in eligible tenants, such as MFA for admins accessing Microsoft admin portals, MFA for all users and blocking legacy authentication. They show **Microsoft** in the **Created by** column of **Entra ID > Conditional Access > Policies**. They start in report-only, and if you leave them there, Microsoft turns them on no less than 30 days after they are introduced, with about two weeks' notice. You can exclude users and change their state, but not rename or delete them; duplicate one if you need bigger changes ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/managed-policies)). Treat them as part of your design and exclude your emergency access accounts from them too.

One more thing sits outside Conditional Access entirely: Microsoft's **mandatory MFA** for the Azure portal, the Microsoft Entra admin center, the Intune admin center and, in a second phase, Azure CLI, Azure PowerShell and other management tools. It applies to every account, including break-glass accounts, whatever your Conditional Access exclusions say ([Microsoft Learn](https://learn.microsoft.com/entra/identity/authentication/concept-mandatory-multifactor-authentication)).

## Start with emergency access accounts

Before you enforce a single policy, create your **emergency access (break-glass) accounts**. Microsoft's current guidance ([Microsoft Learn](https://learn.microsoft.com/entra/identity/role-based-access-control/security-emergency-access)) is to:

- Keep **at least two**, cloud-only, on the `*.onmicrosoft.com` domain, not federated or synchronised from on-premises.
- Give them **Global Administrator** as a permanent active assignment, not an eligible one in PIM.
- Protect them with **phishing-resistant methods**, with passkeys (FIDO2) recommended and certificate-based authentication as an option, using different methods from your everyday admin accounts. These methods also satisfy mandatory MFA.
- Put them in a dedicated group (for example `EmergencyAccess`) and **exclude that group from every policy that blocks or restricts sign-in**. Report-only policies do not need the exclusion.
- **Alert on every sign-in**, for example with an Azure Monitor or Microsoft Sentinel rule on the sign-in logs, and **test them at least every 90 days**.

## A sensible baseline

Most tenants should start with the policies below. All of them can target **All resources**, and all should exclude the emergency access group.

| Policy | Users | Control | Licence |
| --- | --- | --- | --- |
| Block legacy authentication | All users | Condition: client apps **Exchange ActiveSync clients** and **Other clients**. Grant: **Block access** | P1 |
| Phishing-resistant MFA for admins | Directory roles (Global Administrator, Privileged Role Administrator, Security Administrator, Conditional Access Administrator and the other roles Microsoft lists) | **Require authentication strength**: **Phishing-resistant MFA strength** | P1 |
| MFA for all users | All users | **Require authentication strength**: **Multifactor authentication strength** | P1 |
| Secure security info registration | All users (guests handled separately) | User action **Register security information**, for example requiring MFA outside trusted locations | P1 |
| Device trust | All users, or sensitive apps first | **Require device to be marked as compliant**, **Require Microsoft Entra hybrid joined device** or MFA, with **Require one of the selected controls** | P1 plus Intune |
| Risk-based access | All users | Two separate policies: medium or high sign-in risk requires MFA with sign-in frequency **Every time**; high user risk uses **Require risk remediation** | P2 |

A few notes on these:

- **Legacy authentication** cannot do MFA, so it is also blocked by any MFA policy. A dedicated block policy makes the intent explicit. Before enforcing it, filter the sign-in logs by **Client app**, including non-interactive sign-ins, to find who still uses it ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/policy-block-legacy-authentication)).
- **Admin MFA** should use an authentication strength, not plain MFA. Microsoft's template lists the roles it recommends at minimum ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/policy-admin-phish-resistant-mfa)). Make sure admins have registered a phishing-resistant method first, or the policy will lock them out. The methods themselves are covered in [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- **Role targeting has limits.** Conditional Access supports built-in directory roles only, not custom roles or roles scoped to an administrative unit, and Microsoft describes it in terms of users actively assigned a role. If you use Privileged Identity Management, also require strong authentication when roles are activated.
- **MFA for all users**: if you use external authentication methods, use the **Require multifactor authentication** grant instead, because those methods do not currently work with authentication strengths.
- **Security info registration**: new users without any method can register using a **Temporary Access Pass**, which satisfies MFA. Temporary Access Pass does not work for guests, so give them their own policy.
- **Device compliance** does not stop users enrolling a new device in Intune, so you will not trap people in a loop. Pilot it with a small group first.
- **Risk policies**: Microsoft recommends keeping sign-in risk and user risk in separate policies. With **Require risk remediation**, a user with a password completes a secure password change after MFA, and a passwordless user has their sessions revoked and signs in again ([Microsoft Learn](https://learn.microsoft.com/entra/id-protection/howto-identity-protection-configure-risk-policies)).

Microsoft's own deployment plan adds further policies once these are stable, such as restricting device code flow and authentication transfer, guest access with strong authentication, and policies for privileged access workstations.

## Test before you enforce

### Report-only mode

Create every new policy with **Enable policy** set to **Report-only**. Report-only policies are evaluated on real sign-ins but not enforced; open a sign-in event and select the **Report-only** tab to see what each policy would have done. The **Conditional Access insights and reporting** workbook gives an aggregate view if you stream sign-in logs to a Log Analytics workspace. Microsoft's deployment plan suggests at least a week in report-only before each phase is enforced ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/plan-conditional-access)).

### The What If tool

**What If** (in **Entra ID > Conditional Access > Policies > What If**) simulates a sign-in for a user, agent identity or single-tenant service principal and lists which policies would apply and, for those that would not, the first condition that did not match. You must supply the identity, target resource, device platform and client app; other conditions are optional. It evaluates policies that are on or in report-only ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/what-if-tool)).

Know its limits. It does not account for service dependencies (for example, a Teams sign-in also depends on Exchange Online), and app groups such as **Office 365** do not match, so give it the App ID. Use it to explain a result, then confirm with a real test user who is not an administrator.

## Naming and housekeeping

Microsoft suggests that a policy name should show a sequence number, the apps it covers, the response, who it applies to and when ([Microsoft Learn](https://learn.microsoft.com/entra/identity/conditional-access/plan-conditional-access)). A short number lets an admin on a call say "open CA03". For example:

```text
CA01 All resources: Block legacy authentication, all users
CA02 All resources: Phishing-resistant MFA, admin roles
CA03 All resources: Require MFA, all users
CA04 Register security information: Require MFA outside trusted locations
CA05 Office 365: Compliant device or MFA, all users
EM01 ENABLE IN EMERGENCY: MFA disruption [1/2] Office 365: Hybrid joined device, all users
```

The `EM` line follows Microsoft's advice for contingency policies: keep them **off**, start the name with "ENABLE IN EMERGENCY", and name the disruption they cover.

Other habits that keep a tenant manageable:

- **Target groups, not individual users.** There is a tenant limit on the number of policies (counting those in any state) and a size limit on each policy, which long lists of user or app IDs can hit.
- **Keep exclusions few and documented**, each with an owner, a reason and a review date.
- **Protect the policies themselves.** Limit who holds Conditional Access Administrator, and consider protected actions so that changing a policy needs stronger authentication.
- **Back up policies** regularly, for example by exporting them with Microsoft Graph, so you can compare changes and rebuild if needed.

## Common mistakes

- **Enforcing a block on All resources without testing.** Microsoft warns that this can lock out admins, and some endpoints such as Microsoft Graph cannot be excluded.
- **Forgetting the break-glass exclusion**, or never testing that the accounts still work.
- **Expecting exclusions to skip mandatory MFA**, which applies regardless of Conditional Access.
- **Ignoring Microsoft-managed policies** until one switches itself on.
- **Assuming user policies cover automation.** Service principals are not blocked by policies scoped to users. Use workload identity policies where licensed, and managed identities instead of scripted service accounts where you can.
- **Building dozens of overlapping policies.** Every applying policy is enforced together, so overlaps make troubleshooting slow. Fewer, broader policies with clear names are easier to reason about.

## Next steps

- Keep the [Microsoft Entra ID cheat sheet](/resources/entra-id-cheat-sheet) open for Conditional Access building blocks, sign-in error codes and Graph commands.
- Choose the right methods for your admin policy with [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- Pair Conditional Access with role activation in [Just-in-time privileged access](/articles/just-in-time-privileged-access).
- Practise explaining policy evaluation with the [Microsoft Entra ID interview questions](/resources/entra-id-interview-questions).
- Build and break a baseline safely using the [home lab guide](/resources/home-lab-guide), or learn with guided labs in our [Microsoft Entra ID training](/microsoft-entra-id-training).

---
title: "SailPoint interview questions: 32 questions on Identity Security Cloud and IdentityIQ"
description: "SailPoint interview questions with model answers on Identity Security Cloud (formerly IdentityNow) and IdentityIQ: sources, transforms, roles, certifications and rules."
kind: "interview-questions"
platform: "sailpoint"
updated: 2026-10-26
---

These questions come up in interviews for SailPoint engineer, IGA analyst and identity governance consultant roles. Most cover SailPoint Identity Security Cloud (formerly IdentityNow), the SaaS platform, with a separate section on IdentityIQ, the self-hosted product that many large organisations still run. Since August 2026 SailPoint has presented the SaaS platform as SailPoint Human Fabric, "the evolution of the Identity Security Cloud", so be ready to hear all three names; the answers below use Identity Security Cloud, as most interviewers still do.

**How to use this page:** answer each question out loud before you read the model answer. SailPoint interviews often go deep on one area you mention, so for every answer be ready with an example: a transform you wrote, a source you connected, or a campaign you ran.

## Identity governance fundamentals

**1. What is IGA, and how is it different from access management and PAM?**

Identity governance and administration (IGA) decides who should have access to what, provisions and removes that access, and proves it is correct through reviews and policies. Access management controls how people sign in, with single sign-on and MFA, and privileged access management (PAM) secures the small number of powerful accounts. SailPoint sits in IGA: it governs access across many systems rather than handling the login itself.

**2. Explain joiner, mover, leaver and how SailPoint automates it.**

Joiner, mover, leaver (JML) is the lifecycle of a person's access. A joiner gets the access their role needs on day one, a mover gets new access and loses access they no longer need, and a leaver loses everything promptly. SailPoint automates this by reading changes from the HR system, recalculating the identity's attributes, lifecycle state and roles, then provisioning or removing access through connectors.

**3. What is the difference between Identity Security Cloud and IdentityIQ?**

Identity Security Cloud is SaaS: SailPoint runs the platform and releases updates continuously, and you configure it mainly through the user interface, transforms, workflows and APIs. IdentityIQ is installed and run by the customer, which allows deep customisation through BeanShell rules, custom workflows and plug-ins, but means the customer owns upgrades and infrastructure. Interviewers often ask this to see whether you understand that the governance concepts are the same while the way you build and operate them differs.

## Sources and connectivity in Identity Security Cloud

**4. What is a virtual appliance (VA), and why is it deployed in clusters?**

The VA is a virtual machine from SailPoint that runs in your network and hosts the connectors for on-premises sources such as Active Directory and databases. It connects outbound to your tenant, so no inbound firewall openings are needed, and credentials for sources it serves are encrypted so that only the VA cluster can use them. VAs are grouped in clusters, with at least two per cluster in production, so connectivity survives a failure or an update.

**5. What is a source, and what makes one authoritative?**

A source is a connected system that SailPoint reads accounts and entitlements from, and often provisions to, such as Active Directory, a database or a SaaS application. An authoritative source, usually the HR system, is the one that creates identities: each record in it becomes an identity through an identity profile. Other sources are non-authoritative, and their accounts are linked to those identities.

**6. Explain aggregation and correlation.**

Aggregation reads accounts, and separately entitlements, from a source into Identity Security Cloud. Correlation links each aggregated account to the identity it belongs to, using matching rules such as employee ID or email address. Good correlation is the foundation of everything else, because access reviews and leaver processing only work for accounts that are linked to the right person.

**7. How do you handle uncorrelated accounts?**

First improve the correlation configuration, for example by adding a second matching attribute, and re-aggregate. Accounts that still do not match are reviewed: some can be correlated manually to the right identity, service and shared accounts are marked and given owners, and orphan accounts belonging to people who have left are disabled or removed. Reporting on uncorrelated accounts regularly stops the number creeping back up.

**8. How do you govern an application with no API or connector?**

Use a delimited file source: the application owner exports accounts and entitlements to a CSV file that is uploaded on a schedule, so the access can still be reviewed and correlated. Provisioning to that application is handled as manual work items or tickets assigned to its administrators. It is a reasonable start, but direct connectors are better for high-risk applications because removal is then automatic and verifiable.

## Identity profiles, transforms and lifecycle states

**9. What is an identity profile?**

An identity profile defines how identities are built from an authoritative source. It maps source attributes to identity attributes, such as first name, department, manager and email, often through transforms. It also sets the lifecycle states for those identities and their priority if a person appears in more than one authoritative source.

**10. What is a transform? Give an example.**

A transform is a JSON object that changes data on its way to an identity attribute or account attribute, for example combining fields, formatting dates or looking up values. They avoid custom code for common data problems. This one builds a display name from two HR attributes:

```json
{
  "name": "Build Display Name",
  "type": "concat",
  "attributes": {
    "values": [
      { "type": "accountAttribute", "attributes": { "sourceName": "Workday", "attributeName": "FIRST_NAME" } },
      " ",
      { "type": "accountAttribute", "attributes": { "sourceName": "Workday", "attributeName": "LAST_NAME" } }
    ]
  }
}
```

**11. What are lifecycle states used for?**

A lifecycle state, such as prehire, active or inactive, describes where a person is in their employment and is usually calculated by a transform from HR status and dates. Each state can be configured to enable or disable accounts on chosen sources, grant access profiles and send notifications. This is how leavers are disabled automatically and how new starters get birthright access before their first day.

## Access modelling

**12. What is the difference between an entitlement, an access profile and a role?**

An entitlement is a single permission on a source, such as an Active Directory group or an application role. An access profile bundles entitlements from one source under a business-friendly name, and is what users usually request. A role bundles access across sources for a job function, such as "Finance analyst", and can be assigned automatically or requested.

**13. How do roles assign access automatically?**

Roles can have membership criteria based on identity attributes, such as department, job code or location. When identities are processed, everyone who matches gets the role and its access is provisioned, and anyone who stops matching loses it. Birthright roles, which everyone in a group receives on joining, are the usual starting point.

**14. How would you approach role mining?**

Start with what people actually have: analyse access by department, job code and location to find entitlements that most people in a group share. Identity Security Cloud's role discovery features can suggest candidate roles, but every role needs a business owner who confirms it makes sense. Keep the model small at first, because too many narrow roles become harder to manage than the access they replaced.

## Access requests, certifications and policies

**15. How do you set up access requests and approvals?**

Make the right access profiles and roles requestable, give them clear descriptions, and set approval steps such as the manager, the access owner or a governance group. Higher-risk access can require more than one approver and a comment from the requester. Once approved, provisioning happens through the connector, or as a manual task for sources without one.

**16. What types of certification campaign does Identity Security Cloud support?**

The main types are manager campaigns, where managers review their reports' access, source owner campaigns, where application owners review access to their source, search-based campaigns, which review any set of identities or access you can find with a search, and role composition campaigns, which review what roles contain. Choosing the right type matters: manager campaigns suit broad reviews, while source owner and search-based campaigns suit targeted, high-risk access.

**17. What happens after a reviewer revokes access in a campaign?**

When the reviewer signs off, revocations become provisioning requests. For sources with direct connectors the access is removed automatically; for others, a manual work item or ticket goes to the application team. Good practice is to confirm removal at the next aggregation, because an auditor will ask for proof that revoked access was actually removed.

**18. How do separation of duties (SoD) policies work?**

An SoD policy defines combinations of access that one person should not hold together, such as creating suppliers and approving payments. Policies are checked when access is requested, so a conflict is flagged before it is granted, and can be run on a schedule to find existing violations. Approvers can allow an exception with a justification, which then becomes part of the audit trail.

## Workflows, rules and APIs

**19. When would you use a workflow, and when a rule?**

Workflows are built in a visual editor and triggered by events, a schedule or a manual run, to automate tasks such as notifying managers, calling external APIs or granting access when an attribute changes. Rules are BeanShell code for logic configuration cannot express, such as generating unique user names. The usual order of preference is configuration and transforms first, then workflows, then rules, because each step adds code to maintain.

**20. What is the difference between cloud rules and connector rules?**

Cloud rules, such as attribute generator, correlation and before provisioning rules, run in the SailPoint cloud and must be submitted to SailPoint for review before they are deployed. Connector rules run on the VA as part of a connector's operations, for example before or after an Active Directory or web services call. Connector rules can be uploaded by the customer through the API after validation, so they are quicker to change.

**21. How do you authenticate to the Identity Security Cloud APIs, and what would you use them for?**

You create a personal access token or an OAuth API client, exchange its client ID and secret for an access token, and call the REST APIs with that token. Typical uses include bulk changes, reports the user interface does not provide, integrating with ticketing systems and automating configuration. SailPoint also provides a command-line tool and SDKs, which save time compared with raw HTTP calls.

**22. How do you move configuration between tenants?**

Use the configuration export and import APIs (often called SP-Config) to move objects such as sources, transforms, identity profiles and rules from a sandbox tenant to production. Keeping the exported JSON in version control gives you a history of changes and a way to roll back. Source passwords and other secrets are not exported, so they must be entered again in the target tenant. Run the import in preview mode first, because references between objects may not resolve in the target tenant.

## IdentityIQ

**23. Describe the IdentityIQ architecture.**

IdentityIQ is a Java web application running on an application server such as Tomcat, with a relational database holding its objects. Larger installations separate user interface servers from task and request servers so heavy aggregations do not slow the user interface. Connectors run within IdentityIQ, with the IQService Windows service used for some Active Directory and Windows operations.

**24. What do aggregation and identity refresh tasks do in IdentityIQ?**

Account aggregation tasks read accounts and entitlements from applications and correlate them to identities. The identity refresh task then recalculates identity attributes, detects and assigns roles, checks policies and, when its options are enabled, triggers lifecycle events and provisioning. Many issues in IdentityIQ come down to a refresh task running with the wrong options or not running at all.

**25. Name some common IdentityIQ rule types and what they do.**

A build map rule shapes each row read by a delimited file connector, and a customisation rule adjusts account data during aggregation. Correlation and creation rules decide which identity an account belongs to and how new identities are created from an authoritative application. Before and after provisioning rules change or react to provisioning plans, and field value rules calculate attribute values in provisioning policies.

**26. What is the difference between a business role and an IT role in IdentityIQ?**

A business role represents a job function and is assigned to identities, often automatically through an assignment rule. An IT role is a bundle of entitlements, detected on an identity when they hold those entitlements. Business roles require or permit IT roles, so assigning a business role provisions the IT roles it requires.

## Troubleshooting

**27. An aggregation brings in fewer accounts than expected. What do you check?**

Check the aggregation result for errors and warnings, and test the source connection. Then check the scope: the service account's permissions, search filters or search bases, such as Active Directory OUs, and whether the schema includes the attributes you expect. For VA-based sources, check the VA cluster's health and its connector logs, which usually show the underlying error.

**28. Account creation in Active Directory fails. What do you check?**

Read the provisioning error on the account activity first. Common causes are the create account profile (a missing or invalid attribute such as the distinguished name, or a user name that is not unique), the service account lacking rights in the target OU, and password policy conflicts. Check connectivity from the VA, or from IdentityIQ and IQService, to the domain controllers as well.

## Scenario questions

**29. A leaver's Active Directory account is still enabled a week after they left. What would you do?**

First I would disable the account manually, because the risk is live. Then I would trace the process: did the HR source aggregate the termination, did the transform set the lifecycle state to inactive, is that state configured to disable Active Directory accounts, and did the provisioning request fail? Once I found the broken step, I would fix it and run a report on all recent leavers to find anyone else affected.

**30. Managers are approving everything in certification campaigns without looking. What would you do?**

I would make reviews smaller and more meaningful: exclude birthright access that does not need review, and run targeted campaigns on high-risk access instead of one huge campaign. I would make sure entitlements have clear descriptions so reviewers understand what they are approving. I would also report on reviewer behaviour, such as campaigns completed in minutes, and share it with the governance team so it is followed up.

**31. A company with an HR system and 50 applications wants to start with SailPoint. How would you plan it?**

I would start with the foundations: connect HR as the authoritative source, build clean identity profiles, and connect Active Directory and email so joiners and leavers are automated. Next I would connect the highest-risk applications and run the first certification campaigns on them. Roles and wider access request processes come later, once the data is reliable, because roles built on bad data cause more problems than they solve.

**32. An organisation wants to move from IdentityIQ to Identity Security Cloud. What would you consider?**

I would inventory what IdentityIQ does today: applications, custom rules, workflows, plug-ins and reports. Much custom code will not move as it is, so each customisation needs mapping to transforms, workflows or cloud rules, or retiring. I would check connector availability for every application, migrate in phases with both systems running for a period, and reconcile results before switching each source over.

## Next steps

- Revise the terms with the [SailPoint cheat sheet](/resources/sailpoint-cheat-sheet) and read [IdentityNow, Identity Security Cloud and Human Fabric](/articles/identitynow-to-identity-security-cloud) for the product history interviewers ask about.
- Go deeper on questions 16 and 17 with [running access certification campaigns](/articles/sailpoint-access-certification-campaigns).
- If IGA is new to you, [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained) gives the big picture.
- Plan your path with the [identity security career roadmap](/resources/identity-security-career-roadmap).
- For a hands-on tenant, guided labs and mock interviews, see the [SailPoint training](/sailpoint-training) or [book a demo](/book-demo).

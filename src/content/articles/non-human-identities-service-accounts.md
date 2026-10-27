---
title: "Non-human identities: securing service accounts and AI agents"
description: "Why non-human identities outnumber and outlast people, the risks they bring, and practical controls with Idira (formerly CyberArk), BeyondTrust, SailPoint, Okta and Entra ID."
date: 2026-10-26
platform: "general"
author: "ShivShield"
tags: ["non-human-identity", "service-accounts", "secrets-management", "workload-identity", "ai-agents"]
draft: false
---

Most identity programmes start with people: joiners, movers and leavers, MFA, access reviews. Meanwhile, a much larger population signs in all day without a face: the service account that runs the backup job, the API key in a deployment script, the cloud workload that reads a database, and now the AI agent that books meetings and updates tickets.

These are **non-human identities (NHIs)**. They often hold more privilege than the people around them, nobody reviews them, and their credentials rarely change. This article explains what counts as an NHI, why they multiply, the common risks and the controls that work, with what each of the main identity platforms offers.

## What counts as a non-human identity

- **Service accounts**: directory accounts that run Windows services, scheduled tasks and application pools, Linux accounts for daemons, and database logins used by applications.
- **API keys and tokens**: static keys for SaaS and cloud APIs, personal access tokens, and admin API tokens.
- **Workload identities**: identities assigned to software, such as application registrations, service principals and managed identities in Microsoft Entra ID (formerly Azure Active Directory), cloud roles and Kubernetes service accounts.
- **CI/CD secrets**: credentials stored in pipeline variables so that a build can deploy.
- **Certificates and SSH keys** used for machine-to-machine trust.
- **AI agents**: software that uses a large language model to take actions with credentials, on behalf of a user or another system.

## Why they outnumber and outlast people

Idira (formerly CyberArk), now part of Palo Alto Networks, reported in its [2026 Identity Security Landscape](https://www.paloaltonetworks.com/identity-security) that machine identities outnumber human identities by 109 to 1, based on a survey of 2,930 IT and security leaders. It is a vendor survey, so treat the exact ratio with care; the point is that machine identities can far outnumber the people you govern.

The reasons are structural:

- **No HR feed creates them.** Developers, administrators and automation create NHIs, so there is no joiner or leaver event to trigger a review or removal.
- **They outlive their creators.** The engineer who built the integration moves on; the account keeps running with nobody responsible for it.
- **Nobody wants to touch them.** If changing a password might stop a production service, the safe-looking choice is never to change it.
- **Privilege accumulates.** Granting broad rights is the quickest way to make an integration work, and nobody comes back to narrow them.
- **AI agents speed it all up.** Agents can be created in minutes, act on their own and call many tools, often with credentials borrowed from a person.

## The common risks

The [OWASP Non-Human Identities Top 10 (2025)](https://owasp.org/www-project-non-human-identities-top-10/2025/) is a useful checklist. Its categories map closely to what goes wrong in practice:

- **Improper offboarding**: NHIs left active after the application or owner has gone.
- **Secret leakage**: credentials in source code, logs, tickets and chat messages.
- **Vulnerable third-party NHIs**: tokens granted to SaaS integrations and vendors that you do not control.
- **Insecure authentication**: weak or outdated ways of proving identity.
- **Overprivileged NHIs**: far more access than the task needs.
- **Insecure cloud deployment configurations**: for example, static credentials in pipeline settings.
- **Long-lived secrets**: keys and passwords that never expire or rotate.
- **Environment isolation**: the same identity used across development and production.
- **NHI reuse**: one identity shared by several applications, so nobody can tell who did what.
- **Human use of NHIs**: people signing in interactively with service accounts, which bypasses the controls on their own accounts.

## Practical controls

### 1. Build an inventory and keep it current

You cannot secure what you have not found. Pull NHIs from directories, cloud tenants, vaults, SaaS admin consoles, code repositories and CI/CD platforms. For each one, record its purpose, owner, where it is used, credential type, last rotation, last use and privileges. Run discovery on a schedule, because new NHIs appear every week.

### 2. Give every identity an accountable owner

An owner is the person who can answer "what is this for, and can we turn it off?". Assign a primary and a backup owner, and make ownership transfer part of your leaver process so that identities do not become orphans. Vendors are building this in: Okta recommends assigning at least two owners to each AI agent, and SailPoint recommends multiple owners and an automated succession plan.

### 3. Vault and rotate what has to stay long-lived

Some credentials cannot be removed yet. Put them in a vault, rotate them automatically, and update every place that uses them in the same operation. For Windows services, consider **group Managed Service Accounts (gMSAs)**, whose passwords Windows manages and rotates automatically, every 30 days by default ([Microsoft Learn](https://learn.microsoft.com/windows-server/identity/ad-ds/manage/understand-service-accounts)). Windows Server 2025 adds **delegated Managed Service Accounts (dMSAs)** to help move away from traditional service accounts. Applications should fetch secrets from the vault at runtime rather than keep them in configuration files.

### 4. Prefer short-lived credentials and workload identity federation

The best secret is one that nobody has to store. On Azure, **managed identities** let resources obtain tokens without any credential you can see or leak. **Workload identity federation** lets software outside Azure, such as GitHub Actions or a Kubernetes cluster, exchange a token from its own platform for an Entra ID access token, with no stored secret. GitHub describes the same pattern from its side: with OpenID Connect, a workflow gets ["a short-lived access token that is only valid for a single job"](https://docs.github.com/en/actions/concepts/security/openid-connect) instead of a long-lived cloud secret.

Microsoft's own [guidance for application credentials](https://learn.microsoft.com/entra/identity-platform/security-best-practices-for-app-registration) puts it in order: managed identity where possible, federated credentials from a trusted platform next, certificates after that, and no password secrets.

### 5. Apply least privilege

Scope each identity to the resources it needs, use a separate identity for each application and environment, and remove permissions that are no longer used. Block interactive sign-in for service accounts where the platform allows it, so that people cannot use them as a back door.

### 6. Monitor behaviour

NHIs usually behave predictably: the same sources, the same resources, the same times. That makes anomalies stand out. Alert on new source locations, unusual resources, use of dormant identities and any interactive sign-in by a service account. Review NHI access in your certification campaigns, with the owner as reviewer.

### 7. Treat AI agents as identities from day one

Register each agent, give it its own identity and an owner, scope its access to its task, and log its tool calls. Do not let agents run on a person's long-lived token or a shared API key.

## How the platforms help

### Idira

Idira's PAM vault and Central Policy Manager rotate service account passwords and can update dependent accounts, such as Windows services and scheduled tasks, when they do (see [how Idira CPM rotates privileged passwords](/articles/idira-cpm-password-rotation-explained)). Credential Providers let applications fetch credentials at runtime. **Secrets Manager** authenticates workloads such as GitHub Actions using the JWT from GitHub's OIDC flow, and **Secrets Hub** syncs secrets from PAM safes to AWS Secrets Manager, Azure Key Vault, GCP Secret Manager and HashiCorp Vault. For agents, **Idira Secure AI Agents** scans SaaS, cloud and developer environments to identify active agents and add ownership and permission context; registered agents get an agent identity, and their tool calls to MCP servers can be routed through an identity broker that enforces access and records activity.

### BeyondTrust

**Password Safe** discovers and onboards service accounts, removes hard-coded passwords from applications and scripts through its REST interface, and rotates passwords, keys and secrets. Its **Secrets Safe** feature stores DevOps secrets, and the documentation covers integrations with tools such as GitHub Actions, Azure DevOps, Ansible, Terraform and Kubernetes. **Identity Security Insights** discovers and analyses service accounts, API keys and AI agents, and highlights excessive privileges held by non-human identities.

### SailPoint

SailPoint now presents its SaaS platform as **Human Fabric**, which it calls [the evolution of Identity Security Cloud](https://www.sailpoint.com/blog/announcing-sailpoint-human-fabric-real-time-governance-for-the-modern-enterprise), alongside **Agentic Fabric** for AI agents and other non-human identities, announced in May 2026. **Machine Identity Security** discovers and classifies machine accounts on connected sources, correlates them to application identities, assigns owners from account attributes and includes them in certification campaigns. **Agent Identity Security** brings AI agents into the same model, with owners, succession and certifications that cover both who can use an agent and what its machine accounts can reach. SailPoint also completed its acquisition of Entro Security in June 2026, adding discovery of secrets and tokens in code, CI/CD pipelines and container registries ([SailPoint](https://www.sailpoint.com/press-releases/sailpoint-closes-entro-security-acquisition)).

### Okta

For integrations that call Okta's own APIs, an OAuth 2.0 **service app** uses the client credentials flow with `private_key_jwt` client authentication, and receives scoped access tokens with a fixed one-hour lifetime, rather than relying on a static API token. **Identity Security Posture Management (ISPM)** lists non-human identities, including service accounts, keys and tokens (such as AWS access keys, Okta API tokens and GitHub personal access tokens) and workload identities, and flags over-privileged, unused and unrotated ones; remediation can be automated with Okta Workflows. **Okta Privileged Access** manages and rotates passwords for SaaS app and Okta service accounts. AI agents can be registered as identities in the directory with owners and their own credentials.

### Entra ID

Entra ID treats applications, service principals and managed identities as **workload identities**. Prefer system-assigned managed identities where they fit: they are deleted with their resource, while user-assigned ones have an independent lifecycle and must be deleted explicitly, so they need owners too. **Application management policies** can block new password secrets and enforce maximum credential lifetimes. With a **Workload ID Premium** licence you add Conditional Access for workload identities (for single-tenant service principals, not managed identities), ID Protection for workload identities, access reviews for service principals in privileged roles and recommendations for unused identities ([Microsoft Learn](https://learn.microsoft.com/entra/workload-id/workload-identities-faqs)). For AI agents, **Microsoft Entra Agent ID** provides dedicated agent identities; extending Entra security features to agents depends on additional licensing, so check the current requirements.

Product features and licensing change quickly in this area, so check the vendor documentation for your version and subscription before you design around a feature.

## Where to start

1. **Pick one estate**, such as Active Directory service accounts or one cloud tenant.
2. **Inventory it and assign owners.** Anything with no owner and no recent use is a candidate for disabling, after a warning period.
3. **Vault and rotate** the most privileged credentials first.
4. **Replace stored pipeline secrets** with federation or short-lived tokens.
5. **Add reviews and monitoring**, then move on to the next estate.

## Next steps

- Learn the vocabulary in the [identity security glossary](/resources/identity-security-glossary).
- See how vaulting and rotation work in practice in [how Idira CPM rotates privileged passwords](/articles/idira-cpm-password-rotation-explained).
- Understand where NHIs sit across PAM, IGA and access management in [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained).
- Read why standing privilege is risky for people and machines alike in [Just-in-time privileged access](/articles/just-in-time-privileged-access).
- Practise these controls hands-on in our [Idira (formerly CyberArk) training](/idira-cyberark-training), [BeyondTrust training](/beyondtrust-training), [SailPoint training](/sailpoint-training), [Okta training](/okta-training) or [Microsoft Entra ID training](/microsoft-entra-id-training).

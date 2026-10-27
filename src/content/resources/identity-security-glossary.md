---
title: "Identity security glossary: PAM, IGA and access management terms A to Z"
description: "Plain-English definitions of identity security terms: PAM, IGA, access management, protocols, Zero Trust, and Idira, BeyondTrust, SailPoint, Okta and Entra ID components."
kind: "glossary"
platform: "general"
updated: 2026-10-26
---

Identity security has a lot of jargon, and every vendor adds its own. This glossary explains the terms you will meet most often in privileged access management (PAM), identity governance and administration (IGA) and access management, plus the protocols underneath them and the main component names of five platforms: Idira (formerly CyberArk), BeyondTrust, SailPoint, Okta and Microsoft Entra ID (formerly Azure Active Directory).

Product-specific terms say which platform they belong to. Where two vendors use different names for the same idea, the definition points that out, because interviewers like to ask about the differences.

## A

- **Access certification**: A periodic review in which managers or application owners confirm whether people still need the access they hold. Also called an access review or attestation. Revoked access should then be removed and the removal checked.
- **Access management (AM)**: The discipline that controls how people sign in and which applications they can reach, through single sign-on, MFA and access policies. Okta and Microsoft Entra ID are the best-known examples.
- **Access package**: In Microsoft Entra ID Governance, a bundle of groups, applications and sites with policies for who can request it, who approves and when access expires. Part of entitlement management.
- **Access profile**: In SailPoint, a bundle of entitlements from a single source with a business-friendly name. Access profiles are usually what users request and what roles are built from.
- **Access token**: A token an application presents to an API to show what it is allowed to do, usually with scopes and a short expiry time. In OAuth 2.0 it is meant for the API, not for telling the application who the user is, which is the ID token's job.
- **Account aggregation**: In SailPoint, reading accounts and their entitlements from a connected source into the governance platform, so they can be correlated to identities and reviewed.
- **Active Directory (AD DS)**: Microsoft's on-premises directory service, with domain controllers, organisational units and Group Policy, using Kerberos, NTLM and LDAP. It is still at the core of most enterprise identity estates.
- **Adaptive authentication**: Authentication that changes its requirements based on risk signals such as location, device and behaviour, for example asking for stronger proof only when a sign-in looks unusual.
- **Authentication strength**: In Microsoft Entra Conditional Access, a control that lists which authentication methods are acceptable for a resource, such as the built-in phishing-resistant MFA strength.

## B

- **BeyondInsight**: BeyondTrust's central management platform. It holds the asset database and runs discovery, Smart Rules and reporting, and Password Safe is managed from it.
- **Birthright access**: The basic access everyone in a group receives automatically when they join, such as email, the intranet and a department share. It is usually assigned by rules or roles based on HR attributes, and is often left out of access reviews to keep them focused.
- **Break-glass account**: An emergency access account with high privileges, kept for when normal administrator access fails. It is excluded from policies that could lock it out, protected with strong methods, monitored closely and never used day to day.

## C

- **Central Policy Manager (CPM)**: The Idira component that changes, verifies and reconciles passwords on target systems, following the rules set on each platform.
- **Conditional Access**: Microsoft Entra ID's policy engine. Each policy is an if-then rule that uses signals such as user, application, device, location and risk to block access or require controls such as MFA or a compliant device.
- **Connection component**: In Idira PSM, the configuration that defines how a particular type of session is opened, such as RDP, SSH, a database client or a web application.
- **Connector**: Software that links an identity platform to a target system so it can read accounts and make changes. SailPoint, Okta and Entra ID all rely on connectors for provisioning.
- **Correlation**: Linking an account found in a target system to the identity of the person who owns it, usually by matching attributes such as employee ID or email address. Accounts that cannot be linked are called uncorrelated.

## D

- **Digital Vault**: The hardened, encrypted server at the centre of Idira PAM that stores credentials, policies and audit data. Other components connect to it over its own protocol on TCP port 1858.
- **Dual control**: A requirement that one or more approvers authorise a request before a privileged account can be used.

## E

- **Endpoint privilege management (EPM)**: Removing local administrator rights from users and elevating only approved applications when needed. Products include BeyondTrust Endpoint Privilege Management and Idira's Endpoint Privilege Manager.
- **Entitlement**: A single permission in a target system, such as membership of an Active Directory group or a role in an application. IGA platforms govern access at this level.
- **Entra Connect**: Microsoft Entra Connect Sync (formerly Azure AD Connect), the server application that synchronises on-premises Active Directory to Microsoft Entra ID. Entra Cloud Sync is the lighter, agent-based alternative.

## F

- **Federation**: A trust between an identity provider and an application or another organisation, so users can sign in once with their home identity. SAML and OpenID Connect are the common federation protocols.
- **FIDO2**: A set of open standards from the FIDO Alliance and the W3C, including WebAuthn, for phishing-resistant sign-in with security keys or built-in device authenticators. Passkeys are built on FIDO2.
- **Functional account**: In BeyondTrust Password Safe, the privileged account used to connect to a managed system and change the passwords of the managed accounts on it. Similar in purpose to the accounts the Idira CPM uses for logon and reconciliation.

## G

- **Global session policy**: In Okta Identity Engine, the policy that controls the Okta session itself: who can sign in, which authenticators establish the session and how long it lasts. Per-application rules are set in app sign-in policies (previously called authentication policies).

## H

- **Hardware security module (HSM)**: A tamper-resistant device that stores and uses cryptographic keys so they never sit in a file on disk. The Idira Vault's Server key can be held in an HSM.
- **Human Fabric**: SailPoint Human Fabric, which SailPoint introduced in August 2026 as the evolution of Identity Security Cloud. The concepts and configuration are the same as Identity Security Cloud, and many job listings still use the older names.
- **Hybrid identity**: Running on-premises Active Directory and a cloud identity service together, with accounts synchronised so users sign in with one identity everywhere.

## I

- **ID Protection**: Microsoft Entra ID Protection, which detects risky sign-ins and risky users, such as leaked credentials or atypical travel, and feeds that risk into Conditional Access.
- **ID token**: In OpenID Connect, a signed token, usually a JWT, that tells the application who signed in and how. It is meant for the application, not for calling APIs.
- **Identity governance and administration (IGA)**: The discipline that decides who should have access to what, provisions and removes that access, and proves it is correct through reviews and policies. SailPoint is a leading IGA platform, and Entra ID Governance and Okta Identity Governance cover parts of the same ground.
- **Identity profile**: In SailPoint Identity Security Cloud, the configuration that builds identities from an authoritative source, maps their attributes and sets their lifecycle states.
- **Identity provider (IdP)**: The system that authenticates users and vouches for their identity to applications, such as Okta or Microsoft Entra ID. The application on the other side is the service provider or relying party.
- **Identity Security Cloud (ISC)**: SailPoint Identity Security Cloud (formerly IdentityNow), SailPoint's software-as-a-service identity governance platform. Since August 2026 SailPoint has presented it as SailPoint Human Fabric.
- **Identity threat detection and response (ITDR)**: Tools and practices that detect attacks on identity systems themselves, such as credential theft, token replay and directory attacks, and respond to them.
- **IdentityIQ (IIQ)**: SailPoint's self-hosted IGA product, a Java application that is customised through BeanShell rules, workflows and plug-ins.
- **Idira**: The name Palo Alto Networks introduced in May 2026 for the CyberArk identity security platform, after completing its acquisition of CyberArk in February 2026. Components such as the Digital Vault, PVWA, CPM and PSM are unchanged, and the vendor exams still carry the CyberArk name at the time of writing.

## J

- **Joiner, mover, leaver (JML)**: The lifecycle of a person's access: granting it when they join, adjusting it when they change role, and removing it promptly when they leave. Automating JML from the HR system is the first goal of most IGA projects.
- **JSON Web Token (JWT)**: A compact, signed token format used for OpenID Connect ID tokens and many OAuth access tokens. It carries claims about the user or application.
- **Jump Client and Jumpoint**: In BeyondTrust Privileged Remote Access, a Jump Client is an agent on a single system that allows remote access to it, while a Jumpoint is a gateway in a network segment that gives access to many systems there without an agent on each.
- **Just-in-time (JIT) access**: Granting privileged access only when it is needed and only for a limited time, instead of permanently. PIM role activation and approval-based password checkout are examples.

## K

- **Kerberos**: The ticket-based authentication protocol used by Active Directory. Attacks such as pass-the-ticket and Golden Ticket abuse it, which is why PAM and ITDR tools monitor Kerberos activity.

## L

- **LDAP**: Lightweight Directory Access Protocol, the standard protocol for querying and changing directories such as Active Directory. Use the encrypted form (LDAPS or LDAP with StartTLS) for anything sensitive.
- **Least privilege**: Giving each person or system only the access needed for their task, and only for as long as it is needed.
- **Lifecycle Management**: Okta's provisioning product, which creates, updates and deactivates accounts in applications, often driven by an HR system.
- **Lifecycle state**: In SailPoint Identity Security Cloud, the stage of an identity's employment, such as prehire, active or inactive. Each state can enable or disable accounts and grant access automatically.

## M

- **Managed identity**: In Microsoft Entra ID, an identity for an Azure resource such as a virtual machine or function, with credentials managed by Azure so the workload can reach other services without stored secrets.
- **Master Policy**: In Idira, the organisation-wide baseline for privileged access, covering rules such as dual control, one-time passwords and session recording, with exceptions set per platform.
- **MFA fatigue**: An attack in which someone who already has a user's password sends repeated push prompts until the user approves one. Number matching (Okta calls it number challenge) and phishing-resistant methods are the usual defences.
- **Multi-factor authentication (MFA)**: Sign-in that requires two or more different kinds of evidence: something you know (a password), something you have (a phone or security key) or something you are (a fingerprint or face).

## N

- **Non-human identity (NHI)**: An identity used by software rather than a person, such as a service account, API key, workload identity, bot or AI agent. Securing them is a growing focus because they are numerous, often highly privileged and rarely reviewed. See [Non-human identities: securing service accounts and AI agents](/articles/non-human-identities-service-accounts).

## O

- **OAuth 2.0**: An authorisation framework that lets an application obtain an access token to call an API, either on behalf of a user or as itself, without handling the user's password.
- **Okta Verify and FastPass**: Okta Verify is Okta's authenticator app, offering push notifications and one-time codes. FastPass is the passwordless, phishing-resistant authenticator delivered through Okta Verify.
- **OpenID Connect (OIDC)**: An identity layer on top of OAuth 2.0 that adds an ID token, telling the application who signed in. It is the usual protocol for single sign-on in modern web and mobile apps.
- **Orphan account**: An account in a system with no current owner, often left behind when someone leaves. Orphan accounts are a common audit finding and an easy target for attackers.

## P

- **Pass-the-hash**: An attack that reuses a stolen NTLM password hash to authenticate as a user without knowing the password. Rotating privileged passwords and limiting where administrators sign in reduce the risk.
- **Passkey**: A FIDO2 credential that replaces a password. It is stored on a device or synced across a user's devices, and it resists phishing because it only works on the site it was created for.
- **Password Safe**: BeyondTrust's product for managing privileged passwords and sessions, administered through BeyondInsight.
- **Password spraying**: An attack that tries a few common passwords against many accounts, staying under lockout thresholds. MFA, banned password lists and blocking legacy authentication are the main defences.
- **Password Vault Web Access (PVWA)**: The Idira web interface where users find and use privileged accounts and administrators manage safes, platforms and policies.
- **Phishing-resistant MFA**: MFA methods that a fake sign-in page cannot capture and replay, because they are bound to the real site or device. Examples are FIDO2 security keys, passkeys, Windows Hello for Business, smart cards and certificate-based authentication.
- **PKCE**: Proof Key for Code Exchange, an extension to the OAuth authorisation code flow that stops an intercepted authorisation code being used by anyone else. It is recommended for all clients, and essential for single-page and mobile apps.
- **Platform**: In Idira, the settings that define how a type of account is managed: password rules, change and verify schedules, reconciliation and the connection components users can choose.
- **Privilege Cloud**: Idira's software-as-a-service PAM offering. The vendor runs the Vault and web portal, and the customer runs connector servers for the CPM and PSM in their own network.
- **Privileged access management (PAM)**: The discipline of securing, controlling and monitoring powerful accounts, such as administrator, root and service accounts, through vaulting, credential rotation, session management and least privilege.
- **Privileged Identity Management (PIM)**: The Microsoft Entra ID feature for just-in-time role activation, with eligible assignments, approval, MFA, justification and time limits.
- **Privileged Remote Access (PRA)**: BeyondTrust's product for secure remote access to systems by internal staff and vendors without a VPN, with session recording and credential injection.
- **Privileged Session Manager (PSM)**: The Idira component that opens privileged sessions for users, so they never see the password, and records and monitors those sessions. PSM for SSH (PSMP) does the same for SSH connections from a Linux proxy.
- **Privileged Threat Analytics (PTA)**: The Idira component that analyses privileged activity to detect threats such as credential theft and Kerberos attacks, and can respond automatically, for example by rotating a password.
- **Provisioning**: Creating, updating and removing accounts and access in target systems, ideally automatically from an authoritative source such as HR. Deprovisioning is the removal half, and the half auditors check most closely.

## R

- **RADIUS**: Remote Authentication Dial-In User Service, an older authentication protocol still used by VPNs and network devices. It is often connected to an MFA service through an agent or server.
- **Reconcile account**: In Idira, a privileged account the CPM uses to reset a managed account's password when the password stored in the Vault no longer works.
- **Role-based access control (RBAC)**: Granting access through roles that reflect job functions, such as "Finance analyst", rather than to individuals one permission at a time.
- **Role mining**: Analysing the access people already have to find common patterns that can become roles. The results always need checking by business owners.

## S

- **Safe**: In Idira, a container for privileged accounts with its own members, permissions and audit trail. Safe design is one of the first decisions in any deployment.
- **SAML 2.0**: Security Assertion Markup Language, an XML-based standard for single sign-on in which the identity provider sends a signed assertion about the user to the service provider.
- **SCIM**: System for Cross-domain Identity Management, an open standard REST API for creating, updating and deactivating accounts across systems. Okta and Entra ID use it to provision users to applications.
- **Secrets management**: Storing and delivering credentials, API keys and certificates to applications and pipelines at runtime instead of hard-coding them. Examples include Idira's secrets management products (including Conjur), the secrets features in BeyondTrust Password Safe and Azure Key Vault.
- **Separation of duties (SoD)**: A control that stops one person holding combinations of access that would let them both commit and hide fraud or error, such as creating suppliers and approving payments.
- **Service account**: A non-human account that an application or service uses to run or to connect to other systems. Service accounts are often highly privileged and rarely rotated, which makes them a PAM priority.
- **Service principal**: In Microsoft Entra ID, the identity of an application within a tenant. It appears as an enterprise application, where single sign-on, user assignment, provisioning and consent are managed.
- **Service provider (SP)**: In SAML, the application that relies on the identity provider to authenticate users. OpenID Connect calls the same role the relying party.
- **Single sign-on (SSO)**: Signing in once to an identity provider and then opening many applications without signing in again.
- **Smart Rule**: In BeyondTrust BeyondInsight, a dynamic filter that selects assets or accounts by criteria and applies actions to them, such as bringing matching accounts under Password Safe management.
- **Source**: In SailPoint, a connected system that the platform reads accounts and entitlements from and often provisions to. An authoritative source, usually the HR system, creates identities.

## T

- **Temporary Access Pass (TAP)**: In Microsoft Entra ID, a time-limited passcode an administrator issues so a user can sign in to register passwordless methods or recover access.
- **Tiered administration**: A model that separates administrative accounts by the systems they control, such as identity systems, servers and workstations, so that compromising a lower tier does not expose a higher one. Microsoft's enterprise access model is its current form.
- **TOTP**: Time-based one-time password, a short code generated by an authenticator app from a shared secret and the current time. Stronger than a password alone, but it can be phished.
- **Transform**: In SailPoint Identity Security Cloud, a JSON configuration that changes data on its way to an identity or account attribute, such as joining names, formatting dates or looking up values.

## U

- **Universal Directory**: Okta's user store, which holds Okta user profiles with custom attributes and separate profiles for each application, linked by profile mappings.

## V

- **Vault**: Generally, an encrypted, access-controlled store for privileged credentials in which every access is logged. In Idira it means the Digital Vault, and BeyondTrust PRA has its own built-in vault for credential injection.
- **Virtual appliance (VA)**: In SailPoint Identity Security Cloud, a virtual machine in the customer's network that runs connectors for on-premises sources and connects outbound to the cloud tenant. VAs are deployed in clusters for resilience.

## W

- **WebAuthn**: The W3C web standard, part of FIDO2, that lets browsers and websites use public key credentials such as security keys and passkeys instead of passwords.
- **Workflows**: Low-code automation for identity tasks, triggered by events, schedules or API calls. Okta Workflows and SailPoint workflows are examples, and Microsoft Entra ID Governance has lifecycle workflows for joiner, mover and leaver tasks.
- **Workstyle**: In BeyondTrust Endpoint Privilege Management for Windows and Mac, a set of policy rules applied to particular users or computers, linking application groups to actions such as allowing, elevating or blocking.

## X

- **X.509 certificate**: The standard format for digital certificates that bind a public key to an identity. Used for TLS, signing SAML assertions, certificate-based authentication and smart cards.

## Z

- **Zero standing privilege (ZSP)**: The goal of having no always-on privileged access. Privileges are granted just in time for a task and removed automatically afterwards.
- **Zero Trust**: A security model that trusts no user, device or network by default, so every access request is verified explicitly using identity, device and context, with least privilege and continuous monitoring. NIST Special Publication 800-207 describes a reference architecture.

## Next steps

- See how PAM, IGA and access management fit together in [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained).
- Get the protocols straight with [SAML vs OIDC explained](/articles/saml-vs-oidc-explained) and [Phishing-resistant MFA explained](/articles/phishing-resistant-mfa-explained).
- Use the platform cheat sheets for [Idira](/resources/idira-cheat-sheet), [BeyondTrust](/resources/beyondtrust-cheat-sheet), [SailPoint](/resources/sailpoint-cheat-sheet), [Okta](/resources/okta-cheat-sheet) and [Entra ID](/resources/entra-id-cheat-sheet) when you need more detail on one product.
- Test yourself with our interview questions for [Idira](/resources/idira-interview-questions), [BeyondTrust](/resources/beyondtrust-interview-questions), [SailPoint](/resources/sailpoint-interview-questions), [Okta](/resources/okta-interview-questions) and [Entra ID](/resources/entra-id-interview-questions).
- Not sure where to start? Read the [identity security career roadmap](/resources/identity-security-career-roadmap) or [book a demo](/book-demo) to talk it through with a trainer.

---
title: "Identity security certifications guide: Idira, BeyondTrust, SailPoint, Okta and SC-300"
description: "The vendor certifications for Idira (formerly CyberArk), BeyondTrust, SailPoint, Okta and Microsoft SC-300: what each covers, who it suits and how to prepare without wasting money."
kind: "guide"
platform: "general"
updated: 2026-10-12
---

Certifications will not replace hands-on skill, but they help. They get your CV past keyword filters, they matter to implementation partners who must show certified staff to vendors, and preparing for one gives your study a clear structure.

This guide covers the vendor certifications for the five platforms we teach, plus Microsoft's SC-300. Vendors change their programmes often, and several have restructured them in the last two years. Where we give exam details, they come from the vendors' official pages as checked in October 2026. Always confirm the current format, price and eligibility on the vendor's page before you book.

## Quick comparison

| Platform | Certifications | A sensible first target | Where to check |
|---|---|---|---|
| Idira (formerly CyberArk) | Defender, Sentry and Guardian levels across PAM, EPM, Access, Privilege Cloud and Secrets Manager | CyberArk Defender PAM | The vendor's certification page and its Pearson VUE page |
| BeyondTrust | BeyondTrust Certified Administrator, one per product | The product you work with | BeyondTrust University |
| SailPoint | Identity Security Administrator, Identity Security Engineer, IdentityIQ Associate, IdentityIQ Engineer, plus knowledge credentials | Identity Security Administrator or IdentityIQ Associate | SailPoint Identity University and community site |
| Okta | Professional, Administrator, Consultant, Developer, Technical Architect, plus Workflows and Access Gateway specialties | Okta Certified Professional | Okta's certification pages |
| Microsoft Entra ID (formerly Azure Active Directory) | SC-300: Microsoft Certified: Identity and Access Administrator Associate | SC-300 | Microsoft Learn |

## Idira (formerly CyberArk)

Palo Alto Networks renamed CyberArk as Idira in May 2026. At the time of writing, the certifications still carry the CyberArk name, and existing certifications remain the ones employers ask for. Watch the official certification page for any change in names or structure.

**The levels**

- **Defender:** for people who run and support the product day to day.
- **Sentry:** for engineers who install, configure and integrate it.
- **Guardian:** the top level, for experienced practitioners who design and lead deployments.

**The exams** listed on the vendor's Pearson VUE page:

| Exam | Code |
|---|---|
| CyberArk Defender PAM | PAM-DEF |
| CyberArk Defender EPM | EPM-DEF |
| CyberArk Defender Access | ACC-DEF |
| CyberArk Sentry PAM | PAM-SEN |
| CyberArk Sentry Privilege Cloud | CPC-SEN |
| CyberArk Sentry Secrets Manager | SECRET-SEN |
| CyberArk Guardian | GUARD |

**Delivery:** the exams are delivered through Pearson VUE. The Pearson page states that from 1 November 2025 CyberArk exams are taken in person at a test centre, while older vendor pages still mention online proctoring. Check both before you book, and look up test centre availability near you early.

**Who each suits**

- **Defender PAM:** PAM administrators and analysts, and anyone starting out. It proves you understand safes, accounts, platforms, sessions and day-to-day troubleshooting.
- **Sentry PAM:** engineers who install and configure the Vault, PVWA, CPM and PSM. Aim for it after real installation experience, not straight after Defender.
- **Sentry Privilege Cloud:** engineers working with the SaaS version and its connectors.
- **Defender EPM and Defender Access:** people working on endpoint privilege or the identity and access products.
- **Guardian:** senior engineers and architects with several years of delivery behind them.

**How to prepare:** use the official training and documentation for the exam's scope. Build the components in a lab and go through every common admin task: create safes, onboard accounts, change and reconcile passwords, record sessions, and fix a disconnected component. Our [Idira cheat sheet](/resources/idira-cheat-sheet) and [interview questions](/resources/idira-interview-questions) are good revision for the Defender level.

## BeyondTrust

BeyondTrust offers one certification tier, **BeyondTrust Certified Administrator**, with a separate certification for each product: AD Bridge, Endpoint Privilege Management for Linux, Endpoint Privilege Management for Windows and Mac, Password Safe, Privileged Remote Access, Remote Support and Entitle.

According to the BeyondTrust University certification page at the time of writing:

- You need to complete the required instructor-led administration course, then pass the exam with 75% or more.
- The exam is taken online through the BeyondTrust University portal: 40 questions drawn from rotating pools, open book, completed on your own.
- You get two attempts. If you fail both, you need to buy the training again.
- Certifications are valid for two years, and badges are issued through Credly.

**Who it suits:** administrators and engineers whose employer or client uses that product. Because the course is a requirement, most people take it with employer or partner funding.

**How to prepare:** the exam follows the administration course closely, so take notes against each module and practise every task in the course labs. Before the exam, revise the product vocabulary (Smart Rules, functional accounts, Workstyles, Jump Items) with our [BeyondTrust cheat sheet](/resources/beyondtrust-cheat-sheet).

## SailPoint

SailPoint restructured its programme in recent years, so CVs and job listings still mention older names such as IdentityNow Professional. The current programme page lists:

**Certifications**

| Certification | Covers | Experience the programme page asks for |
|---|---|---|
| Identity Security Administrator | Day-to-day administration of SailPoint Identity Security Cloud (formerly IdentityNow) | At least six months of industry experience |
| Identity Security Engineer | Implementing and extending Identity Security Cloud | One to three years |
| IdentityIQ Associate | IdentityIQ foundations | None stated; training path recommended |
| IdentityIQ Engineer | Installing, configuring and developing IdentityIQ | One to three years |

**Knowledge credentials:** Identity Security Leader, Identity Security Professional and Identity Security Expert, earned by completing training paths rather than a proctored exam.

**Recertification:** in February 2026 SailPoint launched a recertification programme that extends the Identity Security Administrator, Identity Security Engineer and IdentityIQ Engineer certifications for a further two years. Check Identity University for how renewal works.

**Eligibility:** the programme page lists most certifications as available to current SailPoint customers and partners, with the Leader credential also open to prospects. If you are not at a customer or partner, check eligibility before you plan around a certification.

**Exam format:** the exam prep guides describe online, proctored exams using discrete option multiple choice (DOMC), where options are shown one at a time and the exam can end early once the result is clear. At the time of writing, the Identity Security Administrator guide gives up to 74 questions in up to 120 minutes, and the IdentityIQ Engineer guide up to 66 questions in up to 90 minutes, each with one automatic retake. Read the current prep guide for your exam, as these details change.

**How to prepare:** follow the matching Identity University training path, then practise on a real tenant or IdentityIQ installation: sources, identity profiles, transforms, roles, access requests and certifications. The [SailPoint cheat sheet](/resources/sailpoint-cheat-sheet) covers the transforms and rule types that engineers are expected to know.

## Okta

Okta's certification page lists these at the time of writing:

| Certification | Covers | Prerequisite |
|---|---|---|
| Okta Certified Professional | Core features: users, SSO, basic security configuration | None |
| Okta Certified Administrator | Deeper user and group management, policies, troubleshooting | Professional |
| Okta Certified Consultant | Implementing Okta across environments and complex configurations | Professional and Administrator |
| Okta Certified Developer | Building with Okta APIs and SDKs | None |
| Okta Certified Technical Architect | Designing scalable identity solutions | Professional, Administrator, Consultant and Developer (Workforce Identity) |
| Okta Certified Workflows (specialty) | Designing and managing Okta Workflows | None |
| Okta Certified Access Gateway (specialty) | Implementing Okta Access Gateway | None |
| Auth0 Certified Developer | Implementing Auth0 for business and consumer apps | None |

Exams are taken online through ProctorU, using its secure browser, and you need a webcam, microphone and speakers, and a wired internet connection. Okta's page gives a first-attempt fee of USD 250 for most exams and USD 100 for a retake, with the Technical Architect board defence priced separately. Certifications are valid for two years, and keeping one current means passing a maintenance exam, which has its own fee. Check the page for current prices and recertification rules before you book.

**Who each suits:** start with Professional if you are new to Okta, then Administrator once you run an org day to day. Consultant suits implementation partners. Developer suits application developers, and Workflows is a useful specialty for anyone automating lifecycle tasks.

**How to prepare:** Okta's Integrator Free Plan gives you an org to practise in (see the [home lab guide](/resources/home-lab-guide)). Configure SAML and OIDC apps, policies, authenticators, group rules and a SCIM test app until you can do them without notes. The [Okta cheat sheet](/resources/okta-cheat-sheet) covers the policy evaluation order, which comes up constantly.

## Microsoft SC-300

**Exam SC-300** leads to **Microsoft Certified: Identity and Access Administrator Associate**. It covers Microsoft Entra ID (formerly Azure Active Directory): users and groups, hybrid identity, authentication and Conditional Access, application access, and identity governance including PIM, entitlement management and access reviews.

What the official page confirms at the time of writing:

- **Price** depends on the country where you take the exam.
- **Renewal** is every 12 months, free, by passing an online assessment on Microsoft Learn.
- **An update:** the English version of the certification is being updated on 28 October 2026. Read the current study guide linked from the certification page, which lists the skills measured and what changed.
- Microsoft exams are scored on a scale where 700 is the pass mark.

**Who it suits:** Microsoft 365 and Azure administrators moving into identity, access management engineers and anyone in a Microsoft-heavy organisation. It is the Microsoft certification aimed specifically at identity and access roles.

**How to prepare:** work through the free Microsoft Learn learning paths for SC-300, take Microsoft's free practice assessment, and try the exam sandbox to get used to the interface. Above all, practise in a tenant: Conditional Access in report-only mode, PIM activation, access packages and access reviews. The [Entra ID cheat sheet](/resources/entra-id-cheat-sheet) is good last-week revision.

If you are completely new to security and identity, Microsoft's **SC-900 (Microsoft Certified: Security, Compliance, and Identity Fundamentals)** is an optional starting point, but most people with IT experience can go straight to SC-300.

## Which certification first?

| Your goal | Start with |
|---|---|
| First identity role in a Microsoft-heavy organisation | SC-300 |
| PAM administrator or analyst role | CyberArk Defender PAM |
| SailPoint role at a customer or partner | Identity Security Administrator or IdentityIQ Associate |
| Okta administrator role | Okta Certified Professional, then Administrator |
| BeyondTrust role | Certified Administrator for the product your employer uses |
| Implementation partner role | The certification the partner needs for its vendor status (ask them) |

One certification backed by a strong lab portfolio usually beats three certifications with no hands-on evidence.

## How to prepare for any vendor exam

1. **Read the official exam page and study guide first.** Note the skills measured and their weightings, and plan your study around them.
2. **Book a date** four to eight weeks out. A deadline makes study happen.
3. **Lab every topic.** If the guide mentions a feature, configure it at least once.
4. **Keep a mistakes log.** Write down every wrong practice answer and why the right answer is right.
5. **Use official practice material** where it exists.
6. **Rest before the exam,** check the identification and room rules for your delivery method, and arrive or log in early.

## Avoid exam dumps

Sites selling "real exam questions" breach the candidate agreements that every vendor makes you accept. Vendors can revoke certifications and ban candidates, and interviewers can usually tell within minutes when someone has memorised answers without understanding them. Spend the money on lab time instead.

## Next steps

- Plan where certification fits in your wider path with the [identity security career roadmap](/resources/identity-security-career-roadmap).
- Set up somewhere to practise with the [home lab guide](/resources/home-lab-guide).
- Read [CyberArk is now Idira](/articles/cyberark-is-now-idira) and [IdentityNow to Identity Security Cloud](/articles/identitynow-to-identity-security-cloud) to understand the renames you will see on exam pages.
- Each course page names the vendor exam the course prepares you for (you book and pay for the exam with the vendor): [Idira (formerly CyberArk)](/idira-cyberark-training), [BeyondTrust](/beyondtrust-training), [SailPoint](/sailpoint-training), [Okta](/okta-training) and [Microsoft Entra ID](/microsoft-entra-id-training). You can also [book a demo](/book-demo).

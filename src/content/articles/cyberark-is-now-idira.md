---
title: 'CyberArk is now Idira: what it means for your PAM career'
description: 'Palo Alto Networks introduced Idira in May 2026 as the new brand for the CyberArk identity security platform. What changed, what did not, and how to describe your skills.'
date: 2026-10-10
updated: 2026-10-26
platform: idira
author: 'ShivShield'
tags: ['idira', 'cyberark', 'pam', 'careers']
---

In May 2026, Palo Alto Networks introduced **Idira (formerly CyberArk)**, the new name for the CyberArk identity security platform it had acquired a few months earlier. If you work with Idira, or you are learning it, you are probably wondering what the change means for you.

The short answer: your skills are just as valuable as before. The name on the product changed; the job did not. This article sets out what actually happened, what changes for administrators and engineers, and how to present your experience while both names are in use.

## What happened, and when

- **February 2026: the acquisition.** On 11 February 2026, Palo Alto Networks announced that it had completed its acquisition of CyberArk. The announcement said CyberArk's identity security solutions would continue to be available as a standalone platform ([Palo Alto Networks announcement, filed with the SEC](https://www.sec.gov/Archives/edgar/data/1327567/000119312526045600/d40626dex991.htm)).
- **May 2026: the Idira launch.** On 12 May 2026, Palo Alto Networks introduced Idira as its "next-generation identity security platform" for human, machine and AI agent identities, and said it was generally available that day, with more capabilities to follow later in the year ([Palo Alto Networks press release](https://investors.paloaltonetworks.com/news-releases/news-release-details/palo-alto-networks-introduces-idira-next-generation-identity)). Trade press reported it as the rebrand of CyberArk ([SDxCentral](https://www.sdxcentral.com/news/palo-alto-networks-rebrands-cyberark-with-idira-platform-release/), [SiliconANGLE](https://siliconangle.com/2026/05/12/idira-launches-palo-alto-networks-extends-cyberark-tech-machine-agentic-identities/)).
- **Since then: a phased brand transition.** The product documentation at docs.cyberark.com is now branded "Idira Docs". The release notes for PAM Self-Hosted 15.2 describe that version as the first step in which "the CyberArk brand begins a phased transition to Idira, by Palo Alto Networks". That first phase changes visual elements in the user interface (the logo, illustrations and the CyberArk name) and, in the vendor's words, relates "to branding only" ([PAM Self-Hosted release notes](https://docs.cyberark.com/pam-self-hosted/latest/en/content/release%20notes/rn-whatsnew.htm)).

For existing customers, the message on the [Idira product page](https://www.paloaltonetworks.com/idira) is direct: if you are an existing CyberArk customer, you can continue to use the platform as you always have, and you will notice a new logo and design.

## What stays the same

- **The architecture.** The Digital Vault, Password Vault Web Access (PVWA), Central Policy Manager (CPM), Privileged Session Manager (PSM) and PSM for SSH (PSMP) work the way they did. Self-hosted deployments you support today keep running, and Privilege Cloud customers still run their connector servers in their own network.
- **The day-to-day work.** Safe design, onboarding accounts, password rotation, session recording and troubleshooting are the same tasks with the same logs. Because the first phase of the rebrand covers the interface only, expect to keep seeing the CyberArk name in folder paths, service names, log files, older documentation and support articles for some time.
- **The vocabulary.** Safes, platforms, the Master Policy, connection components, dual control and one-time passwords mean exactly what they meant before.
- **The certifications, for now.** At the time of writing, the vendor's certification page and its Pearson VUE page still list the CyberArk Defender, Sentry and Guardian exams under the CyberArk name, and Pearson VUE states that since 1 November 2025 these exams are taken in person at a test centre ([Pearson VUE](https://www.pearsonvue.com/us/en/cyberark.html)). Our [identity security certifications guide](/resources/identity-security-certifications-guide) lists the exam codes.
- **What employers ask for.** Most job listings still say "CyberArk", and recruiters search for the name they know. That is likely to continue for some time.

## What changes

- **Names in the product and the documentation.** The documentation already uses Idira branding alongside product names such as PAM - Self-Hosted, Privilege Cloud, Endpoint Privilege Manager, Secrets Manager, Secrets Hub, Secure Infrastructure Access, Secure Cloud Access and Remote Access. The Palo Alto Networks site uses names such as Idira Privileged Access Manager and Idira Secrets Hub. Expect a mix of old and new names in consoles, tickets and community posts while the transition runs.
- **Some administrative routines.** For example, the PAM Self-Hosted 15.2 release notes say that from 6 September 2026 licence files are no longer downloaded from the Idira Community and Marketplace but through the Ecosystem Hub. Small changes like this are easy to miss, so read the release notes before each upgrade.
- **The direction of the platform.** The launch puts zero standing privilege and just-in-time access at the centre, and extends privileged access controls to machine identities and AI agents. Over time, Palo Alto Networks says customers will be able to use capabilities across its wider product portfolio.
- **SaaS licence tiers and upgrade paths.** The launch announcement set out different upgrade paths for existing SaaS customers depending on their current licences (for example, traditional PAM, modern PAM, Workforce Access, and secrets or workload licences). If you support a SaaS tenant, ask your account team which path applies rather than assuming.

## How to describe your skills now

Use both names so that people and search filters find you:

> Privileged access management: Idira (formerly CyberArk) PAM, including Vault, PVWA, CPM, PSM and PSMP.

On LinkedIn, list both "CyberArk" and "Idira" as skills. Keep the vendor certification names exactly as they appear on your certificate, for example "CyberArk Defender PAM", because that is what an employer will verify.

In interviews, you may be asked what changed. A good short answer: Palo Alto Networks completed its acquisition of CyberArk in February 2026 and introduced Idira as the platform's new name in May 2026; the brand is changing in phases, the first of them visual only, so the components, safes, platforms and troubleshooting you know are unchanged. Being able to say that clearly shows that your knowledge is current.

## Should you still learn it?

Yes. Organisations do not replace their PAM platform because of a new name, and the skills that matter (designing safes, onboarding accounts at scale, keeping password rotation healthy and getting sessions through PSM) carry over directly. Privileged access remains one of the first things auditors and attackers look at, so people who can run it well stay in demand.

If you are starting out, learn the core components hands-on first: install a Vault, onboard accounts, rotate a password and record a session. Those skills carry over whatever the product is called next.

## Next steps

- Keep the [Idira cheat sheet](/resources/idira-cheat-sheet) open for components, ports, logs and first checks.
- Understand the component interviewers ask about most in [how Idira CPM rotates privileged passwords](/articles/idira-cpm-password-rotation-explained).
- Practise with the [Idira interview questions](/resources/idira-interview-questions), and compare platforms in [Idira (formerly CyberArk) vs BeyondTrust](/articles/cyberark-vs-beyondtrust).
- For a full lab with a trainer, see our [Idira (formerly CyberArk) training](/idira-cyberark-training) or [book a demo](/book-demo).

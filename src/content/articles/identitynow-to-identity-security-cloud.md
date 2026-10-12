---
title: "SailPoint IdentityNow to Identity Security Cloud: what the new name means for you"
description: "SailPoint IdentityNow is now Identity Security Cloud. What changed, what stayed the same for engineers, and how to describe your SailPoint skills today."
date: 2026-09-30
platform: "sailpoint"
author: "ShivShield"
tags: ["sailpoint", "identity-security-cloud", "identitynow", "iga"]
draft: false
---

If you learned SailPoint's SaaS platform a few years ago, you learned it as **IdentityNow**, often shortened to IDN. Today the product is **SailPoint Identity Security Cloud (formerly IdentityNow)**, usually shortened to ISC. The change did not happen on a single day. SailPoint first used the Identity Security Cloud name for its SaaS product suites in 2022 ([SailPoint press release](https://www.sailpoint.com/press-releases/sailpoint-introduces-new-product-suites)), and over 2023 and 2024 the new name replaced IdentityNow in the product, the documentation and training. SailPoint's developer community, for example, moved its categories and documentation over to Identity Security Cloud in March 2024 ([SailPoint Developer Community](https://developer.sailpoint.com/discuss/t/welcome-the-identity-security-cloud-to-the-sailpoint-developer-community/33476)).

For engineers, the important point is the same one we made about [CyberArk becoming Idira](/articles/cyberark-is-now-idira): the name changed, the skills did not. This article explains what moved, what stayed put and how to talk about your experience.

## Why the name changed

IdentityNow started life as a single SaaS identity governance product. Over time SailPoint built more capabilities around it on its multi-tenant SaaS platform, which it calls Atlas. Those include AI-driven access recommendations and role discovery, separation of duties and access risk management, non-employee risk management for contractors and partners, and data access security.

The new name reflects that broader platform. Identity Security Cloud is sold in tiered suites (the 2022 launch named Business and Business Plus), with add-on modules on top. Packaging changes over time, so check SailPoint's site for the current line-up. When you see "Identity Security Cloud" in a job listing, it usually means the same governance work that IdentityNow engineers have always done, sometimes with extra modules attached.

## What stayed the same

### The core concepts

Everything you learned about IdentityNow still applies. The building blocks are the same:

- **Sources**: the connected systems, such as an HR system, Active Directory, databases and SaaS applications, with their connectors and account schemas.
- **Identity profiles and identity attributes**: how identities are built from an authoritative source, and how attributes like department, manager and lifecycle state are calculated.
- **Transforms**: JSON-defined logic that cleans and reshapes attribute values.
- **Rules**: code-based customisation where transforms are not enough. Cloud rules are submitted to SailPoint for review before they are deployed; connector rules run with the connector, on the Virtual Appliance.
- **Access profiles, roles and entitlements**: the access model that drives birthright provisioning and access requests.
- **Certifications**: access review campaigns for managers, source owners and others.
- **Lifecycle states and workflows**: joiner, mover and leaver automation.
- **Virtual Appliance (VA)**: the on-premises component that lets the cloud service reach systems inside your network.

A transform you wrote for IdentityNow still looks the same in Identity Security Cloud. For example, this one lowercases an email address from an HR source:

```json
{
  "name": "Lowercase work email",
  "type": "lower",
  "attributes": {
    "input": {
      "type": "accountAttribute",
      "attributes": {
        "sourceName": "Workday",
        "attributeName": "EMAIL"
      }
    }
  }
}
```

### The URLs

Your tenant did not move to a new domain because of the rename. Tenant and API addresses kept the `identitynow.com` domain, and SailPoint stated during the transition that the API URL would remain the same. A client credentials token request still looks like this:

```bash
# Request an access token with a personal access token or API client
curl -s -X POST "https://<tenant>.api.identitynow.com/oauth/token" \
  -d "grant_type=client_credentials" \
  -d "client_id=<client-id>" \
  -d "client_secret=<client-secret>"

# Use the token to list sources
curl -s "https://<tenant>.api.identitynow.com/v3/sources" \
  -H "Authorization: Bearer <access-token>"
```

Seeing "identitynow" in a URL is therefore normal, not a sign that something is out of date. Always confirm your own tenant's addresses in the admin console and the developer documentation.

### IdentityIQ

**SailPoint IdentityIQ** is a separate product: a self-managed (on-premises or privately hosted) governance platform that has existed alongside IdentityNow for years. The rename did not affect it. IdentityIQ is still widely used, especially in large and regulated organisations, and it has its own skills: Java and BeanShell rules, XML configuration objects, the IdentityIQ object model and application server administration.

Job listings sometimes mix the two up. If a listing says "SailPoint", read the details or ask which product they run, because the day-to-day work is quite different.

## What changed

- **Product and documentation names.** The admin interface, help pages, release notes and training now say Identity Security Cloud. Older community posts and blog articles still say IdentityNow, so search for both names when you are troubleshooting.
- **The developer experience.** SailPoint has put more effort into its developer portal, versioned APIs, SDKs and a command-line tool. If you last scripted against IdentityNow with hand-built API calls, it is worth looking at what is available now on the [SailPoint developer site](https://developer.sailpoint.com/).
- **Product scope.** More modules, including AI-assisted features, sit around the core governance product. Not every customer licenses them, but you should know what they are.
- **Certifications.** SailPoint's certification programme now uses identity security names. Its current certifications include the SailPoint Certified Identity Security Engineer and the SailPoint Certified Identity Security Administrator (a newer exam announced in February 2026), alongside IdentityIQ Associate and IdentityIQ Engineer certifications, plus knowledge credentials at Professional, Expert and Leader levels. SailPoint also launched a recertification programme in 2026 ([SailPoint press release](https://www.sailpoint.com/press-releases/sailpoint-launches-recertification-program)). Check SailPoint's certification pages for exam details before you book, as these change.

## What you should do now

### Update your resume and LinkedIn

Use both names so that recruiters and keyword filters find you:

> Identity governance: SailPoint Identity Security Cloud (formerly IdentityNow), including sources, transforms, identity profiles, access profiles, roles, certification campaigns and Virtual Appliance configuration.

If you have IdentityIQ experience as well, list it separately. "SailPoint" alone tells a hiring manager very little, and listing the product and the work you did with it is far more convincing.

### Use current terms in interviews

Say "Identity Security Cloud" and mention that it was previously IdentityNow. It shows you are following the product. If an interviewer still says "IDN", that is fine: they mean the same thing.

### Refresh your knowledge of newer features

If your hands-on experience is a few years old, review workflows, the newer API versions, and how your organisation uses (or could use) role discovery and access recommendations. These come up in interviews for senior roles, where you may be asked how you would reduce access review fatigue or speed up role design.

### Keep your fundamentals strong

The skills that make a good SailPoint engineer are not tied to any product name:

- Understanding HR data and how it drives joiner, mover and leaver events.
- Designing correlation so that accounts link to the right identity.
- Writing clean, testable transforms and knowing when a rule is justified.
- Building an access model that business owners understand.
- Running certification campaigns that people actually complete, with sensible scopes and reviewers.

## Questions interviewers ask about the change

These come up often in SailPoint interviews. Practise answering them out loud.

**Is Identity Security Cloud a different product from IdentityNow?**
No. It is the same SaaS governance platform under a new name, with more modules available around it. Configuration such as sources, transforms, roles and certifications carried over unchanged.

**Why does the API URL still say identitynow?**
The rename did not move tenants to a new domain. SailPoint kept the existing API URLs so that integrations and scripts would not break.

**What is the difference between Identity Security Cloud and IdentityIQ?**
Identity Security Cloud is multi-tenant SaaS run by SailPoint, customised mainly through configuration, transforms, workflows and reviewed rules. IdentityIQ is installed and run by the customer or a hosting partner, and allows deeper customisation through Java and BeanShell, with the upgrade and maintenance work that comes with it.

**What would you check first if a new hire's account was not provisioned?**
Whether the HR aggregation ran and picked up the record, whether the identity was created with the expected lifecycle state and attributes, whether the role or access profile assignment criteria matched, and then the provisioning result and connector or Virtual Appliance errors for the target source.

## A note for people new to SailPoint

If you are starting now, learn Identity Security Cloud first unless your target employer clearly runs IdentityIQ. The SaaS platform is where most new SailPoint deployments go, and its concepts carry over well if you later need to learn IdentityIQ. Focus on one complete flow in a lab or sandbox: connect an authoritative source, build identities, provision an account to a target, request access and run a certification. That end-to-end story is what interviewers want to hear.

## Next steps

- Keep the [SailPoint cheat sheet](/resources/sailpoint-cheat-sheet) handy for transforms, sources and the access model.
- Practise with the [SailPoint interview questions](/resources/sailpoint-interview-questions).
- Compare certification options in the [identity security certifications guide](/resources/identity-security-certifications-guide).
- See where governance fits in [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained).
- For guided labs on Identity Security Cloud and IdentityIQ, see our [SailPoint training](/sailpoint-training).

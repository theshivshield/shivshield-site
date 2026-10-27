---
title: "Running access certification campaigns in SailPoint Identity Security Cloud and IdentityIQ"
description: "How to scope, staff and run SailPoint access certification campaigns, make revocations reach the source, produce audit evidence and cut reviewer fatigue."
date: 2026-10-26
platform: "sailpoint"
author: "ShivShield"
tags: ["sailpoint", "identity-security-cloud", "identityiq", "access-reviews", "iga"]
draft: false
---

Access certification (also called an access review or recertification) is the part of identity governance that auditors look at first. Every quarter or year, someone who understands the business confirms that each person's access is still needed, and anything that is not gets removed. In SailPoint, that work is organised into **certification campaigns**.

Campaigns look simple from the outside: pick some people, send reviews, collect decisions. In practice, most of the effort goes into getting the scope right, routing reviews to people who can actually judge them, and proving afterwards that revoked access really disappeared. This article walks through running campaigns in SailPoint Identity Security Cloud (ISC), points out where IdentityIQ differs, and covers the mistakes that turn a certification into a box-ticking exercise.

A note on names: in August 2026 SailPoint introduced **SailPoint Human Fabric**, which it describes as "the evolution of the Identity Security Cloud" ([SailPoint press release](https://www.sailpoint.com/press-releases/sailpoint-identity-security-solution)), and the product documentation now uses that name. Most job listings and tenants still say Identity Security Cloud, so we use ISC here. For the earlier change from IdentityNow, see [SailPoint IdentityNow to Identity Security Cloud](/articles/identitynow-to-identity-security-cloud).

## How a campaign works

SailPoint calls each set of reviews a **certification campaign** and each review assigned to one person a **certification**. The flow in ISC is ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/index.html)):

1. A certification administrator or org administrator defines the campaign, using a search query or a campaign filter, then generates and starts it.
2. Reviewers (certifiers) approve or revoke each item and **sign off**.
3. ISC removes the revoked access.
4. An administrator completes the campaign.

SailPoint is moving ISC certifications to a new certification engine, released in phases. Its documentation recommends staying on legacy campaigns for role composition campaigns and for managing campaigns that began before your tenant moved, so check which experience your tenant has before you plan.

## Campaign types in Identity Security Cloud

You create campaigns from **Admin > Certifications > Campaigns** (or from Search). The main types are:

- **Manager campaigns**: each manager reviews the access of their direct reports. Identities without a manager are left out, so run the **Identities Without Managers** report (**Admin > Global > Reports**) first ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/starting_campaign.html)).
- **Source owner campaigns**: the owner of each selected source reviews everyone's access on it. Sources without an owner do not generate reviews.
- **Search-based campaigns**: built from a search for **Identities** or **Access Items**, plus **Roles** (role composition, which excludes dynamic roles), **Uncorrelated Accounts** on selected sources, and **Machine Accounts** (fewer than 100,000 accounts) ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/starting_search_campaign.html)).

What reviewers see depends on your access model. Certifications can contain entitlements, access profiles and roles, but ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/understanding_certifications.html)):

- Roles assigned automatically by membership criteria can only be **acknowledged**, not revoked, because the criteria would grant them again.
- Access profiles granted through a role or lifecycle state do not appear individually.
- An entitlement can be certified on its own only if it is not already inside one of the user's access profiles or roles.

In other words, if your roles and access profiles are well designed, reviewers spend their time on the access that was requested or granted by exception, which is exactly where the risk is.

## Scoping: smaller is better

The single biggest improvement most programmes can make is to stop reviewing everything for everyone at once.

**Campaign filters** narrow a campaign to a subset of entitlements or identities. Exclusion filters remove matching items; inclusion filters keep only matching items. Criteria include **Access Profile**, **Account Attribute**, **Entitlement**, **Identity**, **Identity Attribute**, **Role** and **Source** ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/campaign_filters.html)). Common uses:

- Exclude birthright access that every employee gets through role criteria.
- Include only privileged or sensitive entitlements on in-scope systems for a high-frequency review.
- Exclude a pilot department while you test the campaign design.

**Search-based campaigns** go further. A query such as all identities with access to a payment application, or all access items flagged as privileged, gives a campaign that a reviewer can finish in one sitting and an auditor can understand.

## Reviewers and reassignment

Search-based campaigns let you choose the reviewer: **Manager**, **Individual**, **Role Owner**, **Source Owner**, **Governance Group**, **Account Owner** or **Access Owner**, depending on the campaign type. If an identity has no manager, the review goes to the campaign creator. ISC also stops people reviewing their own access: a review that would include the reviewer's own access is routed elsewhere.

Choose the reviewer who can actually judge the access. Managers know whether someone still does a job; application or access owners know what an entitlement really grants. Many organisations use managers for broad reviews and owners for privileged entitlements.

Reviews can be **reassigned** while the campaign is in preview or active, from the campaign details, as long as that reviewer has not signed off. **Work reassignments** can redirect reviews automatically as they are generated, which is useful for leave cover. SailPoint suggests putting your name in the reassignment reason so the new reviewer knows whom to ask ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/config_reassignment.html)).

## Deadlines, reminders and finishing

Key settings for manager and source owner campaigns ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/starting_campaign.html)):

- **Deadline**: defaults to two weeks after creation. Set it to fit your audit calendar, with time left for remediation.
- **Email**: unless you tick **Disable Email Notifications**, reviewers get a reminder every week until they sign off. Test the emails before launch.
- **Undecided items**: either **Maintain access to undecided items** (the default, so unreviewed items are kept) or let the administrator choose to maintain or revoke them when completing the campaign. SailPoint recommends maintaining access, because reinstating wrongly revoked access is hard.
- **Comments**: decide when reviewers must explain a decision. Requiring a comment on revocations is a common choice.

Campaigns go through a **preview** before they start, so you can check reviewers and volumes. Start the campaign within a day of generating the preview, or recreate it. A search campaign can be saved as a template, with preview generation on a schedule, but a scheduled preview still needs someone to start it.

When the deadline passes, the campaign does not finish itself unless every reviewer has signed off. An administrator completes it with **Complete**, or **Complete & Maintain Access** or **Complete & Revoke Access** if the campaign allows that choice.

## Remediation: making revocations real

A revocation is not applied until the reviewer **signs off**. After sign-off, ISC removes revoked access in one of two ways ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/understanding_certifications.html)):

- On a **connected source** that supports provisioning, the change is made automatically. If it fails, ISC may retry.
- On a **disconnected source**, ISC creates a **manual task** for the source owner, who makes the change in the target system.

Do not treat the campaign as done until you have checked this. The **Campaign Remediation Status Report**, available once the campaign is complete, shows each revoked item and marks it "Finished" only when the access was removed on a connected source or the related manual task or service desk ticket was completed ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/certs/campaign_status_reports.html)). Chase open items, then regenerate the report.

## Reducing reviewer fatigue

Reviewer fatigue is what happens when a manager receives thousands of lines of cryptic entitlement names and clicks **Approve** on all of them. The fixes are mostly design choices:

- **Review less, more often, by risk.** Privileged and regulated access quarterly; low-risk access annually or not at all if it is governed by role criteria.
- **Use event-based reviews for movers.** In ISC, Workflows include **Create Certification Campaign** and **Activate Certification Campaign** actions (the campaign must be activated separately), so a workflow triggered by an identity attribute change, such as a new manager or department, can launch a small, focused review ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/workflows/workflow-actions.html)).
- **Make access readable.** Good display names and descriptions on entitlements and access profiles help reviewers more than any reminder email.
- **Use Access Recommendations if you have them.** ISC customers with **Access Recommendations** see an icon on each item based on how common the access is in the identity's peer group. For search-based campaigns, switch on **Include Recommendations in your campaign**; for manager and source owner campaigns, it is under **Admin > Global > System Settings > Feature Settings** ([SailPoint documentation](https://documentation.sailpoint.com/saas/help/ai/access_recs/recommendations.html)). Recommendations are guidance only, and the reviewer still owns the decision. Check your entitlement with SailPoint.

Reviewers can use tablets but not phones for certification reviews, which is worth telling managers before launch.

## Where IdentityIQ differs

IdentityIQ has a richer, more configurable certification engine, with its own vocabulary ([SailPoint IdentityIQ documentation](https://documentation.sailpoint.com/identityiq/help/certifications_and_access_reviews/about_certifications.html)):

- **More types**: Targeted, Manager, Application Owner, Entitlement Owner, Advanced, Account Group Membership, Account Group Permissions, Role Membership, Role Composition, Identity and Event-Based certifications.
- **Phases**: Staging, Active, Challenge, Revocation and End. The **Challenge** period lets users contest a revocation before it happens (not available for role composition or role membership certifications), and the **Revocation** period tracks remediation and can escalate overdue work.
- **Automatic Closing** decides what happens to items left undecided: approve, revoke or allow an exception.
- **Process Revokes Immediately** sends revocations as soon as a decision is saved, instead of waiting for sign-off.
- **Behaviour settings** control delegation, reassignment and required comments, and a **pre-delegation rule** can route reviews during generation.
- **Event-based certifications** launch during an identity refresh when a configured event is detected: **Create**, **Manager Transfer**, **Attribute Change**, **Rule**, **Native Change** or **Alert** ([SailPoint IdentityIQ documentation](https://documentation.sailpoint.com/identityiq/help/certifications_and_access_reviews/certification_events.html)).
- **Global settings** in Compliance Manager include who may self-certify and whether sign-off requires an **electronic signature**.

The extra flexibility is powerful but easy to over-engineer. Start from a simple manager or targeted certification and add phases and rules only when an audit requirement calls for them. Menu names and options vary between IdentityIQ versions, so check the documentation for yours.

## Audit evidence

Auditors usually want to see what was reviewed, by whom, what they decided and that revocations were carried out. In ISC, download these from the campaign as CSV or PDF:

- **Campaign Composition Report**: the campaign's configuration, including due date, email settings and filter.
- **Campaign Status Report**: every item, its reviewer, the decision, the decision date and revocation status.
- **Certification Sign Off Report**: each certification and when it was signed off.
- **Campaign Remediation Status Report**: proof that revoked access was removed.

Reports reflect the campaign at the moment they are generated, and **deleting a campaign deletes its reports**, so export final copies and store them with a short note explaining why the scope was chosen.

## Common mistakes

- **Launching without checking managers or source owners**, so reviews go missing or land with the campaign creator.
- **Certifying everything**, including birthright access that role criteria will grant again.
- **Leaving undecided items to be kept silently.** The default is safe for operations but weak for audit; follow up on non-responders before the deadline.
- **Calling the campaign done at sign-off** without checking the remediation report and manual tasks.
- **Reviewing entitlements nobody can understand.** Fix descriptions before the campaign, not during it.
- **Deleting old campaigns** and losing the evidence with them.

## Next steps

- Keep the [SailPoint cheat sheet](/resources/sailpoint-cheat-sheet) handy for the access model and lifecycle states that decide what appears in a review.
- Practise answering certification questions with the [SailPoint interview questions](/resources/sailpoint-interview-questions).
- See where access reviews fit in governance with [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained).
- Look up terms such as entitlement, access profile and certification in the [identity security glossary](/resources/identity-security-glossary).
- For guided labs on campaigns in Identity Security Cloud and IdentityIQ, see our [SailPoint training](/sailpoint-training).

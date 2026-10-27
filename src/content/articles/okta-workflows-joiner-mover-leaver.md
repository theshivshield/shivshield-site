---
title: "Automating joiner, mover and leaver processes with Okta Workflows"
description: "How Okta Workflows automates joiner, mover and leaver tasks alongside Lifecycle Management, with event cards, helper flows, tables, error handling and a worked leaver flow."
date: 2026-10-26
platform: "okta"
author: "ShivShield"
tags: ["okta", "okta-workflows", "lifecycle-management", "joiner-mover-leaver", "automation"]
draft: false
---

Joiner, mover and leaver (JML) processes are where identity work meets the rest of the business. A new starter needs accounts on day one, someone who changes team needs their old access removed as well as new access added, and a leaver needs everything switched off, often with a few extra steps such as handing files to a manager or raising a ticket for a system nobody has integrated.

In Okta, most of the account work belongs to **Lifecycle Management**. The extra steps, the logic and the notifications are where **Okta Workflows** comes in. This article explains how the two fit together, the Workflows building blocks you need for JML, and walks through a leaver flow card by card.

## Lifecycle Management first, Workflows second

Before building a flow, check whether Okta can already do the job without one.

**Profile sourcing** lets an HR system such as Workday, SuccessFactors or BambooHR (or a directory such as Active Directory) act as the source of truth for users. Okta calls this pattern **HR-driven IT provisioning**: hires, changes and terminations in HR flow into Okta, and from there to downstream applications ([Okta documentation](https://help.okta.com/en-us/content/topics/provisioning/lcm/con-okta-prov.htm)). With Workday, for example, a **Pre-Start Interval** can bring new hires into Okta before their start date, and imports run a deactivation query to pick up terminations ([Okta documentation](https://help.okta.com/en-us/content/topics/provisioning/workday/workday-provisioning.htm)).

**Provisioning** to applications, through Okta Integration Network connectors or SCIM, creates, updates and deactivates accounts. When a user is deactivated in Okta, their accounts in provisioned applications are deactivated automatically, and removing someone from a group that granted an application deprovisions them from it. Where an application needs manual deprovisioning, administrators get a notice on their dashboard ([Okta documentation](https://help.okta.com/en-us/content/topics/provisioning/lcm/lcm-provisioning-workflow.htm)).

**Group rules** add users to groups based on profile attributes, which covers most birthright access for joiners and movers.

Use Workflows for the parts these features do not cover:

- Applications with no provisioning connector, where a ticket or an API call is the only option.
- Multi-step logic: "if the leaver is a manager, notify HR and reassign their reports".
- Notifications to managers, service desks or chat channels.
- Delays and follow-ups, such as removing licences 30 days after a leaver's last day.
- Data handover, such as transferring a leaver's files to their manager.

A good rule: if an integration can provision it, let the integration do it. Two systems changing the same account is a reliable source of hard-to-trace bugs.

Workflows is licensed in plans, and the number of active flows you can run depends on yours: **Workflows Starter**, for example, includes five active flows ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/flow-limits.htm)). Check your org's entitlement before designing a large JML programme.

## The building blocks

### Flows and cards

A **flow** is a sequence of cards. The first card is an **event** that starts the flow. **Action cards** do something in Okta or another application, and **function cards** handle logic and data: branching, lists, text, dates and error handling ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/workflows-elements.htm)).

A **parent flow** can start from an application event, a **schedule**, an **API endpoint**, or as a **delegated flow** that an administrator runs from the Admin Console ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/learn/about-parent-flows.htm)).

### Connectors and connections

Each application is a **connector**, and a **connection** is an authorised link to a specific org or tenant. For the Okta connector, you authorise an account in your org and grant the OAuth scopes each card needs ([Okta documentation](https://help.okta.com/wf/en-us/Content/Topics/Workflows/connector-reference/okta/okta.htm)). Grant only the scopes your flows use.

### Okta event cards for JML

The Okta connector has event cards that map neatly to JML:

| Stage | Useful event cards |
| --- | --- |
| Joiner | **User Created**, **User Activated** |
| Mover | **User Okta Profile Updated**, **User Added to Group**, **User Removed from Group**, **User Assigned to Application** |
| Leaver | **User Suspended**, **User Deactivated**, **User Deleted** |

One detail catches many people out: these event cards return only four fields about the user (ID, Alternate ID, Display Name and Type). To use department, manager or custom attributes, follow the event with a **Read User** card. **User Okta Profile Updated** helpfully returns **Changed Attributes**, a list of the attributes that changed, which is ideal for mover logic ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/connector-reference/okta/events/oktauserprofileupdated.htm)).

### Helper flows

A **helper flow** is called by another flow, using **Call Flow** or **Call Flow Async**, or once per item in a list with the **For Each** or **Map** list functions. It sends values back with a **Return** card ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/learn/about-helper-flows.htm)). Helper flows keep parent flows short and let several JML flows share the same "notify the service desk" or "log this event" logic.

### Tables

**Tables** are simple data storage inside Workflows, with cards such as **Create Row**, **Read Row**, **Search Rows**, **Update Row** and **Delete Row**. In JML they work well for:

- An audit log of every leaver processed, with timestamps and outcomes.
- Configuration that would otherwise be hard-coded, such as a department to channel or department to group mapping.
- State between flows, such as leavers awaiting a 30-day clean-up.

Tables have limits (500,000 rows per table and 64 columns at the time of writing), so archive old rows ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/workflows-system-limits.htm)).

### Templates

Okta publishes templates for common JML jobs, including **Offboard Google Workspace users**, **Reassign files while deprovisioning with Google Drive**, **Suspend inactive users**, **Scheduled deactivation of suspended Okta users (after X days)** and **Manage Okta group membership based on profile attributes** ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/templates/templates-list.htm)). Templates are a good starting point, but read every card before you switch one on.

## Joiner and mover patterns

**Joiners.** Start from **User Created** or **User Activated**, then **Read User**. Typical steps are raising a hardware request in ServiceNow, posting a welcome message to the manager, or adding the user to groups that group rules cannot express. Leave account creation in provisioned applications to Lifecycle Management.

**Movers.** Start from **User Okta Profile Updated** and stop immediately with **Continue If** unless **Changed Attributes** includes something you care about, such as department or title. **Continue If** halts the flow normally, without an error, when its condition is false ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/function-reference/branching/branching_continueif.htm)). Then use a table to look up which groups belong to the old and new department and adjust membership. Movers are where access creep starts, so remove old access, not just add new.

Be careful with loops: if a mover flow updates the user's Okta profile, that update fires **User Okta Profile Updated** again. Filter on the attributes you change, or write to attributes the trigger ignores.

## Worked example: a leaver flow

This flow handles what Lifecycle Management does not: logging, telling the service desk about applications that need manual removal, and notifying the team. It assumes HR or an administrator deactivates the user in Okta and that provisioned applications are deprovisioned by their integrations.

### Parent flow: "JML Leaver: user deactivated"

1. **Okta > User Deactivated** (event). It outputs the **Okta User** object with ID, Alternate ID and Display Name.
2. **Okta > Read User**. Map the user ID into **ID or Login**. The outputs include **Status**, profile attributes such as **Department**, **Manager** and **ManagerId**, and any custom attributes.
3. **Branching > Continue If**. Stop for accounts you do not want processed, for example test accounts or service users, using an attribute your organisation maintains.
4. **Okta > Read User** again, this time with **ManagerId**, to get the manager's login and email.
5. **Date & Time > Now**, then **Tables > Create Row** in a "Leavers" table: user ID, login, manager, the timestamp and a status of "started".
6. **Flow Control > Call Flow**, calling the helper flow below and passing the user's display name, login, department and manager.
7. **Tables > Update Row** with the status the helper returned.

### Helper flow: "JML Leaver: notify"

1. The helper starts when the parent calls it, receiving the values passed in.
2. **Tables > Search Rows** on a "Manual apps" table to find applications that the leaver's department uses and that Okta does not provision.
3. **Error Handling > If Error**, containing:
   - **Text > Compose** to build a clear message: who left, their manager, and the manual applications to check.
   - **ServiceNow > Create Task** for the team that removes access to those applications.
   - **Microsoft Teams > Send Message to Channel** (or Slack's equivalent) to the service desk channel.
4. In the **If Error** section, compose a short error status instead, so the parent records a failure rather than a silent gap.
5. **Flow Control > Return** with the status.

**If Error** lets you handle a failure without stopping the whole flow. Keep nesting shallow (Okta recommends no more than three nested **If Error** blocks), and note that a **Return** inside a **Try** or **If Error** block only moves execution past the block ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/function-reference/error-handling/errorhandling_trycatch.htm)).

### Follow-up clean-up

For steps that must wait, such as deleting accounts or releasing licences after a retention period, a **scheduled** flow that searches the "Leavers" table each day is easier to audit and recover than a flow paused for weeks. For Google Workspace file handover, start from the **Offboard Google Workspace users** or **Reassign files while deprovisioning with Google Drive** templates rather than building from scratch.

## Error handling beyond If Error

Action cards have their own error settings. You can set a **Retry** count (default 0) and an interval (default five minutes), but built-in retries only happen for **HTTP 429 Too Many Requests** responses. When a card still fails, the flow can **Halt Flow**, **Return Values**, or **Run another Flow**, which is useful for sending all failures to one alerting helper flow ([Okta documentation](https://help.okta.com/wf/en-us/Content/Topics/Workflows/build/set-error-handling.htm)). For other errors, use **If Error** inside the flow.

Also plan for rate limits. Workflows has its own limits on how fast flows can be invoked and how many requests it sends to your Okta org, and Okta API rate limits are shared between Workflows and your other integrations ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/workflows-system-limits.htm)). A bulk HR change that deactivates hundreds of users at once will test this.

## Testing and running flows safely

- **Build in a preview or test org first**, with test users whose profiles look like real ones: managers, contractors, people with no manager.
- **Turn the flow on and wait.** Okta notes that a flow takes about 60 seconds to enable ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/workflows-build-a-flow.htm)).
- **Use Run** with test data, or trigger the real event with a test user. Successful cards show a check mark, and you can test individual cards while building.
- **Decide whether to save flow data.** The setting **Save all data that passes through the flow** stores each execution's inputs and outputs for 30 days. It makes debugging much easier, but for JML flows that data is personal information, so agree the setting with your security team ([Okta documentation](https://help.okta.com/wf/en-us/content/topics/workflows/execute/execution-history-save.htm)).
- **Export for backup and promotion.** Flows export as `.flow` files and folders as `.folder` files. Exports leave out connections and table data, so you reconnect after importing ([Okta documentation](https://help.okta.com/wf/en-us/Content/Topics/Workflows/build/export-import-flows.htm)).

## Common mistakes

- **Rebuilding provisioning in Workflows** when an integration could do it, then having both fight over the same account.
- **Expecting full profiles from event cards.** Always follow an Okta event with **Read User** when you need attributes.
- **Hard-coding IDs** for channels, groups and teams inside cards. Put them in a table so changes do not need a flow edit.
- **Silent failures.** No error handling, no log table and no alert means a missed leaver is found by an auditor, not by you.
- **Over-privileged connections.** Grant only the scopes the cards need, and limit who can edit flows.
- **No owner.** Every JML flow should have a named owner and a short description of what it does and why.

## Next steps

- Revise Workflows terms and System Log queries with the [Okta cheat sheet](/resources/okta-cheat-sheet).
- Practise lifecycle and Workflows questions with the [Okta interview questions](/resources/okta-interview-questions).
- See how lifecycle automation fits into identity governance in [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained).
- Build a joiner and leaver flow in a free Okta Integrator org (its Workflows allowance is small, so keep flows simple) using the [home lab guide](/resources/home-lab-guide).
- For guided labs on Lifecycle Management and Workflows, see our [Okta training](/okta-training).

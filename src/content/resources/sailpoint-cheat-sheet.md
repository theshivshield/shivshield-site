---
title: "SailPoint cheat sheet: Identity Security Cloud and IdentityIQ quick reference"
description: "SailPoint Identity Security Cloud and IdentityIQ at a glance: core objects, the identity lifecycle, transforms with small JSON examples, rule types, API basics and first checks."
kind: "cheat-sheet"
platform: "sailpoint"
updated: 2026-10-26
---

SailPoint has two main identity governance and administration (IGA) products. **SailPoint Identity Security Cloud (formerly IdentityNow)** is the SaaS platform; many job listings still call it IdentityNow. In August 2026 SailPoint introduced **SailPoint Human Fabric** as "the evolution of the Identity Security Cloud", and the SaaS documentation now uses that name ([SailPoint press release](https://www.sailpoint.com/press-releases/sailpoint-identity-security-solution)). The objects, transforms and APIs below are unchanged, and this sheet keeps the ISC name that most tenants and job listings still use. **IdentityIQ** is the software version that organisations run themselves; IdentityIQ 9.0 was announced in October 2026. The concepts overlap, the vocabulary differs, and this sheet maps one to the other.

## ISC and IdentityIQ side by side

| | Identity Security Cloud (ISC) | IdentityIQ (IIQ) |
|---|---|---|
| Delivery | Multi-tenant SaaS | Java web application on your app server and database |
| On-premises piece | Virtual Appliance (VA) clusters for connectivity | The whole product |
| Windows and AD connectivity | IQService on a Windows host | IQService on a Windows host |
| Customisation | Transforms, rules, workflows, APIs | XML objects, BeanShell rules, workflows, plugins, Java |
| Moving configuration | APIs, configuration export and import, SailPoint CLI | Services Standard Build (SSB) with environment tokens, `iiq console` import |

## Core objects

| ISC term | IIQ equivalent | What it is |
|---|---|---|
| Source | Application | A connected system or authoritative feed |
| Account | Link | One account on a source, belonging to an identity |
| Identity | Identity (the "identity cube") | A person or non-human identity |
| Entitlement | Managed attribute (entitlement) | A group, permission or right on a source |
| Access profile | Entitlement bundle or IT role, depending on design | Entitlements from one source, packaged for request and assignment |
| Role | Business role (Bundle) | A bundle of access, assigned by criteria or by request |
| Identity profile | Authoritative application plus identity attribute mappings | Turns source data into identity attributes |
| Lifecycle state | Lifecycle events and workflows | Joiner, mover and leaver behaviour |
| Certification campaign | Certification | Access review |
| SOD policy | Policy | Separation of duties rules |

## Identity lifecycle in ISC

1. **Aggregate** the authoritative source, usually HR, to create identities.
2. The **identity profile** maps source attributes to identity attributes, using transforms where the raw data needs work.
3. The **lifecycle state** is calculated, commonly from start and end dates, for example prehire, active and inactive.
4. Each lifecycle state can **enable or disable accounts**, add or remove access profiles and send emails.
5. **Role membership criteria** give birthright access, and **create account profiles** (provisioning policies) build new accounts.
6. **Access requests, certifications and SOD policies** govern access during employment.
7. The **leaver** state disables accounts and removes access.

In IIQ, the same outcomes come from lifecycle events that launch workflows when Identity Refresh runs with event processing turned on. The event types include Create, Attribute Change, Manager Transfer, Native Change and Rule; there is no separate leaver type, so leavers are usually an Attribute Change or Rule event (or handled through Rapid Setup).

## Transforms quick reference (ISC)

| Type | Use it to |
|---|---|
| `accountAttribute` | Read an attribute from an account on a named source |
| `identityAttribute` | Read an existing identity attribute (mainly in provisioning policies) |
| `static` | Return a fixed value, optionally with Velocity logic |
| `concat` | Join values |
| `conditional` | Simple if/then/else (supports `eq` comparisons) |
| `firstValid` | Return the first non-empty value from a list |
| `lookup` | Map one value to another with a table and a default |
| `lower`, `upper`, `trim` | Clean up text |
| `replace`, `replaceAll` | Replace text, with regular expressions |
| `split`, `substring` | Extract part of a string |
| `dateFormat` | Convert between date formats |
| `dateCompare`, `dateMath` | Compare or calculate dates, often for lifecycle state |
| `reference` | Reuse another saved transform |
| `uuid`, `randomAlphaNumeric` | Generate values |
| `rule` | Call a Generic rule when transforms are not enough |

**Read an HR attribute**

```json
{
  "name": "HR Department",
  "type": "accountAttribute",
  "attributes": { "sourceName": "Workday", "attributeName": "DEPARTMENT" }
}
```

**First non-empty value, with a fallback**

```json
{
  "name": "Preferred First Name",
  "type": "firstValid",
  "attributes": {
    "values": [
      { "type": "accountAttribute", "attributes": { "sourceName": "Workday", "attributeName": "PREFERRED_NAME" } },
      { "type": "accountAttribute", "attributes": { "sourceName": "Workday", "attributeName": "FIRST_NAME" } },
      "Unknown"
    ]
  }
}
```

**Lookup with a nested input**

```json
{
  "name": "Country Name",
  "type": "lookup",
  "attributes": {
    "input": { "type": "accountAttribute", "attributes": { "sourceName": "Workday", "attributeName": "COUNTRY_CODE" } },
    "table": { "IN": "India", "GB": "United Kingdom", "default": "Unknown" }
  }
}
```

**Date conversion**

```json
{
  "name": "Start Date ISO",
  "type": "dateFormat",
  "attributes": {
    "input": { "type": "accountAttribute", "attributes": { "sourceName": "Workday", "attributeName": "HIRE_DATE" } },
    "inputFormat": "dd/MM/yyyy",
    "outputFormat": "ISO8601"
  }
}
```

**Tips:** source and attribute names are case-sensitive; always set a `default` on lookups; preview the result on a few test identities before you save an identity profile; keep transforms in source control and deploy them through the API.

## Rule types

**ISC cloud rules** run in SailPoint's cloud and go through SailPoint's review before deployment. Common types: Attribute Generator (for create account profiles), Before Provisioning, Correlation, Manager Correlation, Identity Attribute and Generic (called from a transform).

**ISC connector rules** run on the VA and you manage them through the API. Examples: Connector Before/After Create, Modify and Delete for the Active Directory and Microsoft Entra ID (formerly Azure Active Directory) connectors (PowerShell run through IQService), BuildMap for delimited files, JDBC Provision and JDBC BuildMap, Web Services Before and After Operation. Connector rules skip the cloud rule review, so test them carefully in a non-production tenant.

**IdentityIQ rules** you will see most: BuildMap, Correlation, Manager Correlation, ResourceObjectCustomization, Creation, Identity Attribute, Field Value (provisioning forms), Before and After Provisioning, PreIterate and PostIterate, Identity Selector, Validation, and rules inside workflow steps.

```java
// Correlation rule (BeanShell): match an account to an identity by employee ID
import java.util.HashMap;
import java.util.Map;

Map result = new HashMap();
String empId = account.getStringAttribute("EMPLOYEE_ID");
if (empId != null) {
  result.put("identityAttributeName", "employeeId");
  result.put("identityAttributeValue", empId);
}
return result;
```

Prefer configuration (correlation settings, transforms, standard forms) over rules. Every rule is code that someone must maintain through upgrades.

## API basics

**ISC**: create a personal access token (PAT) in your user preferences, swap it for an access token, then call the versioned APIs. Some newer endpoints need an `X-SailPoint-Experimental: true` header.

```bash
TENANT="acme"
API="https://$TENANT.api.identitynow.com"

TOKEN=$(curl -s -X POST "$API/oauth/token" \
  -d grant_type=client_credentials -d client_id="$CLIENT_ID" -d client_secret="$CLIENT_SECRET" \
  | jq -r .access_token)

curl -s "$API/v3/sources" -H "Authorization: Bearer $TOKEN"
curl -s "$API/v3/transforms" -H "Authorization: Bearer $TOKEN"

curl -s -X POST "$API/v3/search" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"indices":["identities"],"query":{"query":"attributes.department:Finance"}}'
```

Other tools: the SailPoint CLI (`sail`), the PowerShell SDK and the API collections on the SailPoint developer site.

**IdentityIQ**

| Need | Where |
|---|---|
| Inspect or edit any object | Debug pages at `/identityiq/debug` (needs administrator rights) |
| Import XML, run commands | `iiq console` from the `WEB-INF/bin` folder, then `import <file>.xml` |
| Logging | `WEB-INF/classes/log4j2.properties`, with logging reloadable from the debug pages |
| SCIM API | `/identityiq/scim/v2/` (for example `Users`) |
| Core scheduled tasks | Account Aggregation, Identity Refresh, Perform Maintenance, Perform Identity Request Maintenance |

## Common issues and first checks

| Symptom | First checks |
|---|---|
| No identities after HR aggregation | Source set as the identity profile's authoritative source, aggregation errors, identity processing complete |
| Identity attribute empty or wrong | Transform logic, attribute name case, preview on a test identity |
| Accounts left uncorrelated | Correlation configuration or rule, matching attribute formats on both sides |
| Provisioning does nothing | Create account profile complete, source provisioning enabled, VA connectivity, errors in the activity or account events |
| VA cluster unhealthy | VA status, outbound connectivity and proxy, time sync, enough VAs in the cluster |
| IIQ task fails | Task result details, log level raised for the connector class, database health |
| Role not assigned | Membership criteria, refresh run with role options, identity attribute values |

## Next steps

- Practise answering transform and lifecycle questions with the [SailPoint interview questions](/resources/sailpoint-interview-questions).
- Read [IdentityNow, Identity Security Cloud and Human Fabric](/articles/identitynow-to-identity-security-cloud) to understand the renames and what moved, and [running access certification campaigns](/articles/sailpoint-access-certification-campaigns) for campaign design.
- See [PAM, IGA and access management explained](/articles/pam-iga-access-management-explained) for where IGA fits.
- For guided ISC and IdentityIQ labs, see the [SailPoint training](/sailpoint-training) or [book a demo](/book-demo).

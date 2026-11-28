# DALITrack integration handoff: DALICheck

Reviewed: 13 November 2026  
Repository/version: `CJ-Magno/Individual_EVNTDRVN`, commit `d667646`  
Contact/team: DALICheck team

This document describes the behavior found in the repository at review time. **Current** means implemented in this codebase. **Proposed** means a connection design that still needs implementation and team agreement. No external API, AWS resource, deployment, or cross-module synchronization was found.

## Current technology and startup

| Area | Current implementation |
| --- | --- |
| Runtime | Node.js ES modules |
| Server | Express 4 |
| Framework/project structure | XianFire-style project structure with Express controllers, routes, middleware, Sequelize models, and `.xian` views |
| Templates | Handlebars through `hbs`; `.xian` files are rendered by the custom Xian engine |
| Browser UI | Server-rendered HTML with Tailwind-generated CSS and static assets in `public/` |
| Database | MySQL through Sequelize 6 and `mysql2` |
| Identity | Local `User` records and `express-session` sessions |
| Passwords | `bcrypt` hashes with cost factor 10 |
| Default port | `3002` for the local multi-module setup, configurable through `.env` |
| Static files | `public/`, including uploaded product images under `public/uploads/` |
| API status | No dedicated JSON API or integration API is implemented |

### Commands

```text
npm start       node index.js
npm run dev     nodemon index.js
npm run xian    nodemon index.js
npm run migrate node migrate.js
npm run create:model
npm run create:controller
npm run create:add-middleware
npm run create:upload-middleware
npm run route:list
npm run route:cache
```

There is no `test` script in `package.json`. The repository does not currently document an automated test command.

### Configuration and startup limitations

The application loads `.env` through `config/env.js`. `.env.example` documents the local port, MySQL connection, session secret/cookie name, and base URLs for the other modules. The module URLs are configuration only: DALICheck does not currently call those applications because no compatible integration endpoints have been implemented.

`migrate.js` asks whether to create the database and then uses `sequelize.sync({ force: true })`, which drops and recreates the model tables. It now uses the configured database host, port, user, and password, but remains destructive. Do not run this migration against production data without an intentional backup and migration plan.

## Current features and roles

### Pages and functions

| Page/route | Current behavior |
| --- | --- |
| `/login` | Sign in with email and password |
| `/register` | Create an account and immediately sign in |
| `/forgot-password` | Reset a password using only an email address and a new password |
| `/logout` | Destroy the current session |
| `/dashboard` | Counts total, expired, near-expiry, and good products; lists near-expiry and recently expired products |
| `/products` | Authenticated product list |
| `/monitor` | Authenticated expiry monitor with all, good, near-expiry, expired, and recalled filters |
| `/admin` | Administrator product management |
| `/admin/users` | Administrator user list and user management |

Product management supports creation, editing, deletion, manual quality-status updates, optional product-image upload, category, description, price, stock, barcode, supplier text, manufacturing date, and expiration date.

### Roles and access

| Role | Access |
| --- | --- |
| `admin` | Dashboard, product list, monitor, all product CRUD, quality-status updates, and user CRUD |
| `staff` | Dashboard, product list, monitor, and quality-status updates; no product CRUD or user management |
| `customer` | Dashboard, product list, and monitor; no product/status administration |

Registration accepts only `admin`, `staff`, or `customer` as effective roles. Any other submitted role becomes `customer`. The public registration page exposes role choices, so a visitor can select an administrative role; this is a current authorization risk and must be resolved before deployment. There is no branch assignment, branch restriction, branch manager role, supplier role, or shared identity provider.

`requireLogin` checks `req.session.userId`. `requireAdmin` additionally requires `req.session.userRole === "admin"`. `requireStaff` allows `admin` and `staff`. There is no database-backed session store, CSRF protection, rate limiting, account verification, or session-cookie name/secure configuration.

## Workflows

### Product and expiry workflow

1. An administrator creates a product with a required name, non-negative numeric price, and expiration date.
2. The server derives the initial status from the expiration date:
   - `expired`: expiration is before today.
   - `warning`: expiration is today through seven days from today.
   - `good`: expiration is more than seven days away.
3. The product is stored with a stock integer, optional metadata, and optional uploaded image.
4. An administrator can edit all product fields and may explicitly set `qualityStatus`.
5. A staff member or administrator can change `qualityStatus` to `good`, `warning`, `expired`, or `recalled`.
6. An administrator can delete a product. Its stored uploaded image is removed when the image path starts with `/uploads/`.

The monitor recalculates the date-based display status on every read. A product whose stored `qualityStatus` is `recalled` is displayed as recalled; other display badges are based on the expiration date. There is no batch-level expiry, quarantine, inspection approval, disposal record, or stock movement created by a recall.

### Dashboard workflow

The dashboard counts products using date boundaries normalized to local midnight. It returns up to six near-expiry products and six recently expired products. Counts are read-only summaries; they do not represent sales, reservations, branch balances, or historical snapshots.

### User workflow

An administrator can create, edit, and delete users. Email addresses are normalized to lowercase and must be unique. Names and emails are required; passwords must be at least six characters. An administrator cannot delete the currently signed-in account. User edits can change the role and optionally replace the password.

### Status transitions and effects

| Current state | Action | Result | Actor | Side effects |
| --- | --- | --- | --- | --- |
| New product | Create | Date-derived `good`, `warning`, or `expired` | Admin | Product row and optional image |
| Any product | Edit | Supplied fields and optional supplied `qualityStatus` | Admin | Product row; replaces old image if a new one is uploaded |
| Any product | Set status | `good`, `warning`, `expired`, or `recalled` | Admin/staff | Product row only |
| Any product | Delete | No product | Admin | Product row and local upload removed |

There are no approval transitions, immutable findings, stock deductions, receipt events, duplicate-event keys, or transactional movement records.

## Data ownership and schema

All IDs are local Sequelize/MySQL integer primary keys. There are no shared IDs, UUID entity identifiers, branch identifiers, batch identifiers, or external reference fields.

### `User`

Fields: `id`, `name`, unique `email`, `password`, `role`. The role enum is `admin`, `staff`, or `customer`. There is no `branchId`, external identity ID, status/verification field, or audit relationship.

### `Product`

Fields: `id`, `name`, `category`, `description`, decimal `price`, integer `stock`, `image`, `barcode`, `supplier`, nullable `manufacturedDate`, required `expirationDate`, and enum `qualityStatus`.

`qualityStatus` is `good`, `warning`, `expired`, or `recalled`, defaulting to `good`. There is no unique constraint on `barcode`, no separate Supplier entity, and no relation to User or another module. Sequelize timestamps (`createdAt`, `updatedAt`) are created by default.

### Relationships and constraints

There are currently no model associations. `User` and `Product` are independent tables. The only explicit uniqueness constraint is `User.email`; Product has no explicit unique business key. Product `stock` is not validated by the controller beyond numeric conversion, and update/create paths use `Number(req.body.stock) || 0`, so invalid or negative values need additional validation before integration.

## Implemented API contract

The implemented contract is browser-oriented HTML form handling, not a stable JSON API. Successful writes redirect and communicate through flash messages. No bearer token, API key, webhook signature, pagination contract, or integration credential exists.

| Method/path | Auth | Current behavior |
| --- | --- | --- |
| `GET /` | None | Redirects to `/login` |
| `GET /login` | None | Renders login |
| `POST /login` | None | Validates credentials, stores session user ID/role/name, redirects to dashboard |
| `GET /register` | None | Renders registration |
| `POST /register` | None | Creates a local user, signs in, redirects to dashboard |
| `GET /forgot-password` | None | Renders password reset form |
| `POST /forgot-password` | None | Resets password by email, redirects to login |
| `GET /logout` | Any | Destroys session and redirects to login |
| `GET /dashboard` | Login | Renders dashboard |
| `GET /products` | Login | Renders all products |
| `GET /monitor` | Login | Renders products filtered by `filter=all\|good\|warning\|expired\|recalled` |
| `GET /admin` | Admin | Renders product administration |
| `POST /admin/products` | Admin | Multipart product creation; optional one image |
| `POST /admin/products/:id/update` | Admin | Multipart product update; optional one image |
| `POST /admin/products/:id/delete` | Admin | Deletes a product |
| `POST /admin/products/:id/status` | Admin/staff | Sets a validated quality status |
| `GET /admin/users` | Admin | Renders users |
| `POST /admin/users` | Admin | Creates a user |
| `POST /admin/users/:id/update` | Admin | Updates a user |
| `POST /admin/users/:id/delete` | Admin | Deletes a user except the current account |

### Request examples

Product creation is a multipart form:

```text
name=Rice
category=Pantry
description=5 kg rice
price=245.00
stock=12
barcode=DLI-001
supplier=Mindoro Wholesale
manufacturedDate=2026-10-01
expirationDate=2027-10-01
image=<jpeg/png/webp, at most 5 MB>
```

Status update is a URL-encoded form:

```text
qualityStatus=recalled
```

### Responses and errors

Successful form operations redirect to the relevant page with a flash message. Missing or invalid form values generally redirect back with an error message. Missing products return `404 Product not found.` on product update/delete/status routes. Invalid status returns `400 Invalid status.`. Unauthorized unauthenticated requests redirect to `/login`; authenticated users without the required role receive `403` text.

The application does not define consistent JSON error bodies, idempotency behavior, concurrency control, transaction boundaries, or retry semantics. A repeated form submission can create duplicate users/products if it is otherwise valid; user email uniqueness is the only database-level duplicate protection currently present.

## Data needed from other modules

No external module data is currently required. Proposed requirements are:

| Producer | Data needed | Identifier/usage | Frequency |
| --- | --- | --- | --- |
| DALIStock | Product/catalog mapping and branch stock context | Shared product/SKU and branch IDs must be agreed before use | Read on integration action |
| DALIResolve | Complaint reference and affected product | External complaint ID mapped to local product | Event or on-demand lookup |
| DALIAudit | Inspection finding and corrective-action reference | External inspection ID mapped to product | Event or on-demand lookup |
| DALITrack identity/core, if created | User and branch identity | Central user/branch IDs mapped to local records | Provisioning or authenticated lookup |

These are not current dependencies and must not be treated as implemented endpoints.

## Data this module can provide

The current application can provide, through its authenticated browser pages only:

| Consumer | Available data | Restriction |
| --- | --- | --- |
| DALIStock | Product name, category, barcode, expiration date, quality status, and current product-level stock | No server-to-server endpoint; all IDs are local |
| DALIResolve | Product identity and current quality/expiry display | No complaint linkage or finding reference |
| DALIAudit | Product expiry and recall status | No inspection or corrective-action record |
| DALIInsight | Product counts and current product values | No reporting API, event history, sales, expense, or branch dimensions |

Sharing should use a dedicated API or export designed for integration. Do not reuse browser sessions or expose password hashes, session cookies, or database credentials.

## Proposed integration work

The following work is **not implemented**:

1. Add a central identity and branch mapping strategy, or document the local-to-central mapping.
2. Add stable external product identifiers; decide whether SKU/barcode is authoritative and enforce uniqueness if required.
3. Add batch/lot records when expiration must be tracked for the same product at different dates.
4. Add immutable quality findings, quarantine/disposal records, approval rules, and stock movement linkage.
5. Add a versioned server-to-server API under `/api/integration/v1`.
6. Add per-module credentials, credential rotation, source authorization, branch scope checks, and request authentication.
7. Add read endpoints for products and quality findings. The DALICheck finding lookup is now implemented at `GET /api/integration/v1/findings/:findingRef`; referral intake is implemented below, but requires bearer-token configuration.
8. Add an approved quality event endpoint that accepts a unique external event ID and records the result exactly once.
9. Add an event ledger and changed-payload conflict handling for retries.
10. Add audit records and transaction boundaries for quality changes and any stock-affecting action.
11. Add an approved reporting feed for DALIInsight.

The DALIResolve referral intake and finding lookup are implemented in the current code. The tokens, Resolve base URL, outbound acknowledgement client, quality-finding UI, branch/SKU mapping, and stock-removal approval workflow are not yet configured or implemented.

### Exact local contract for DALIStock coordination

This is the contract to give the DALIStock AI. The DALIStock routes are implemented and were verified read-only from DALICheck; stock mutation remains a separate approved workflow.

### DALIResolve contract status

The DALIResolve handoff defines these DALICheck-owned routes:

| Method | Path | Authentication | Status |
| --- | --- | --- | --- |
| `POST` | `/api/integration/v1/complaint-referrals` | `Authorization: Bearer <DALICHECK_API_TOKEN>` | Implemented |
| `GET` | `/api/integration/v1/findings/{findingRef}` | `Authorization: Bearer <DALICHECK_API_TOKEN>` | Implemented |

DALICheck stores accepted referrals in `QualityFinding` and `IntegrationEvent`, rejects changed payloads for a reused event ID with `409`, and creates a persisted finding-link delivery event after the local transaction commits. The delivery uses `Authorization: Bearer <DALI_RESOLVE_API_TOKEN>` against `DALIRESOLVE_BASE_URL`. It remains `pending` when the token is missing, Resolve is unreachable, or Resolve returns a retryable failure.

The current local configuration points to `http://10.29.22.1:3000`, but that host timed out during the reachability check. The two bearer token variables are also still empty in this DALICheck `.env`; configure matching values locally on both laptops before testing.

#### Authentication

Every server-to-server request must include:

```http
X-API-Key: <the shared INTEGRATION_API_KEY value>
Accept: application/json
Content-Type: application/json
```

`X-API-Key` is required on all integration routes, including health checks. Browser session cookies, `connect.sid`, `dalicheck.sid`, user passwords, and MySQL credentials must not be used for module authentication. The key must be read from each application's `.env` and must never be placed in browser JavaScript or committed to Git.

The current local DALICheck configuration uses:

```text
DALIStock base URL: http://<DALIStock-LAN-IP>:3000
DALICheck base URL: http://10.183.59.16:3002
```

Replace `<DALIStock-LAN-IP>` with the other laptop's current LAN address. Both applications must be reachable on the same LAN and their firewalls must allow the configured ports.

#### DALIStock-owned endpoints DALICheck will use

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/integration/v1/health` | Verify API-key authentication and service availability |
| `GET` | `/api/integration/v1/products?sku=<sku>` | Resolve one shared product identifier |
| `GET` | `/api/integration/v1/branches?code=<branchCode>` | Resolve one shared branch identifier |
| `GET` | `/api/integration/v1/inventory?branchCode=<branchCode>&sku=<sku>` | Read current stock before an approved quality action |
| `POST` | `/api/integration/v1/stock-movements` | Record an approved relative stock movement |
| `GET` | `/api/integration/v1/stock-movements/<eventId>` | Reconcile an unknown result after timeout |

These are DALIStock routes. They are not routes in the current DALICheck application.

#### Health request and response

```http
GET http://<DALIStock-LAN-IP>:3000/api/integration/v1/health
X-API-Key: <shared key>
Accept: application/json
```

Expected success:

```json
{
  "ok": true,
  "service": "DALIStock",
  "schemaVersion": 1
}
```

#### Stock movement request

```http
POST http://<DALIStock-LAN-IP>:3000/api/integration/v1/stock-movements
X-API-Key: <shared key>
Accept: application/json
Content-Type: application/json
```

```json
{
  "schemaVersion": 1,
  "eventId": "dalicheck-finding-1042-removal-1",
  "branchCode": "BR-001",
  "sku": "DLI-001",
  "quantityDelta": -5,
  "reasonCode": "EXPIRED_REMOVAL",
  "sourceReference": "QC-1042",
  "occurredAt": "2026-11-13T05:00:00Z"
}
```

Expected success:

```json
{
  "ok": true,
  "schemaVersion": 1,
  "eventId": "dalicheck-finding-1042-removal-1",
  "movementReference": "MOV-1234",
  "branchCode": "BR-001",
  "sku": "DLI-001",
  "quantityDelta": -5,
  "stockBefore": 12,
  "stockAfter": 7
}
```

The DALIStock server must derive the source module from the authenticated key, not from a request-body `source` field. It must process an identical `(authenticated source, eventId, payload)` retry once and return the original response. A changed payload using the same event ID must return `409`.

#### Required error responses

All errors must be JSON:

```json
{
  "ok": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Safe explanation without credentials or internal database details."
  }
}
```

| Status | Code | Meaning |
| --- | --- | --- |
| `401` | `INVALID_API_KEY` | Missing or invalid `X-API-Key` |
| `403` | `SCOPE_FORBIDDEN` | Key is valid but not authorized for the requested operation or branch |
| `404` | `NOT_FOUND` | SKU, branch, or event does not exist |
| `409` | `EVENT_CONFLICT` | Event ID was reused with a different payload, or the movement cannot be applied due to current state |
| `422` | `VALIDATION_ERROR` | Invalid schema version, identifier, quantity, reason, or timestamp |
| `409` | `INSUFFICIENT_STOCK` | A negative movement exceeds the available stock |
| `503` | `SERVICE_UNAVAILABLE` | Temporary dependency/database failure; caller may retry using the same event ID |

`quantityDelta` is a relative integer change in individual units. Negative values remove stock; positive values add stock. No caller may set an absolute stock count. DALIStock must lock the balance and commit the movement, event ledger, and audit record atomically.

Suggested first DALICheck contract, subject to team agreement:

```text
GET  /api/integration/v1/products?updatedSince=<UTC timestamp>
POST /api/integration/v1/quality-findings
GET  /api/integration/v1/quality-findings/{externalFindingId}
```

Example proposed finding body:

```json
{
  "schemaVersion": 1,
  "eventId": "quality-finding-1042",
  "productCode": "DLI-001",
  "branchCode": "BR-001",
  "findingType": "EXPIRED",
  "quantity": 5,
  "requiresStockAction": true,
  "occurredAt": "2026-11-13T02:00:00Z",
  "sourceReference": "QC-1042"
}
```

This example is not an implemented request. The authenticated caller, not an untrusted request body field, must establish the source module. Reusing an event ID with an identical payload should return the original result; changing the payload should return a conflict. An HTTP timeout must be treated as an unknown outcome and reconciled by querying the event ID.

DALICheck should not directly mutate DALIStock's current absolute product stock. A future stock-removal integration should use an authorized, relative quantity movement in DALIStock, with a transaction that records the quality finding reference and prevents duplicate deductions.

## Tests and limitations

### Current verification

No automated test files or test script were found in the repository. The available package scripts are operational/startup and scaffolding commands only. The implementation was documented from source inspection; no database lifecycle, authorization, upload, or cross-module test was executed as part of this handoff.

### Known limitations and blockers

- Database credentials and session secret are now read from `.env`; the fallback values are for local development only.
- The default session store is process memory, so sessions are lost on restart and do not scale across processes.
- Registration can self-select `admin` or `staff`.
- Password reset has no email verification or reset token.
- No CSRF protection is present on state-changing forms.
- No input schema validation, rate limiting, login lockout, or structured error handling is present.
- Product stock is global rather than branch-specific and has no movement history.
- Product expiration is record-level rather than batch-level.
- Recalled/expired products are not automatically quarantined, removed, or reported to DALIStock.
- Product barcode is not enforced as unique.
- Image upload errors are not converted into a consistent user-facing response.
- There is no API pagination, filtering contract, webhook delivery, queue, retry worker, or reconciliation process.
- `migrate.js` is destructive because it uses `force: true` and its root connection configuration requires correction.
- `sequelize.sync()` is executed at module import time by controllers, coupling route loading to database availability.

## Local and EC2 connectivity

### Local development

The default local URL is:

```text
DALICheck http://127.0.0.1:3002
```

`PORT` can select another port. If this module is run beside the other DALITrack modules, use distinct ports. A proposed allocation is:

```text
DALIStock  http://127.0.0.1:3000
DALIResolve http://127.0.0.1:3001
DALICheck  http://127.0.0.1:3002
DALIAudit  http://127.0.0.1:3003
DALIInsight http://127.0.0.1:3004
```

The allocation is configured in `.env.example`. The module base URLs are configuration only; the current app has no integration client or API server. Browser cookies use the configured `SESSION_COOKIE_NAME`, defaulting to `dalicheck.sid`.

Applications should exchange authenticated server-to-server requests rather than share MySQL root credentials. `localhost` on one computer is not another teammate's computer. For LAN tests, bind and firewall the app deliberately; for untrusted networks, use encrypted transport.

### EC2

No deployment was performed. A possible deployment is a reverse proxy with a dedicated hostname or subdomain forwarding to this app's private port, for example `check.<domain>` to port `3002`. Configure the database, session secret, secure cookies, proxy trust, TLS, process supervision, backups, and restricted security groups before deployment.

Do not put the existing root-based routes behind a URL subpath without explicitly testing route and static-asset behavior. Keep MySQL private and use a restricted application database account. Deployment does not provide single sign-on or cross-module integration by itself.

## Decisions needed from the other teams

1. Which system owns user identity and branch definitions?
2. Are products identified by a central product ID, SKU, barcode, or an explicit mapping table?
3. Does DALICheck own batch/lot and expiry records, or does DALIStock?
4. Does a quality finding immediately authorize stock removal, or does a human approval step intervene?
5. Which quantities and units are exchanged: individual units, packs, cases, or another unit?
6. Which module owns the authoritative stock balance and records the movement?
7. How are recall, quarantine, disposal, reversal, and duplicate events represented?
8. What authentication scheme, credential rotation, branch scoping, error format, API versioning, and retry policy are shared?
9. Which records may DALIInsight consume, and what are the agreed UTC timestamp and currency formats?
10. Are the modules separate applications/databases or modules in one application?
11. Who owns deployment, DNS, TLS, backups, monitoring, and incident response?
12. What acceptance test proves that a quality finding is linked to exactly one stock transaction?

## First connection and acceptance criteria

The first proposed connection is **DALICheck → DALIStock**, after DALICheck's finding/approval model and DALIStock's movement contract are agreed. Start with product and branch identifier mapping; do not send a stock mutation using local integer IDs alone.

The connection is complete when both teams demonstrate:

- The same product and branch resolve consistently despite different local IDs.
- An authorized quality-removal event changes stock exactly once and returns a traceable stock movement reference.
- A retry after a timeout returns the original result without another deduction.
- Reusing an event ID with a changed payload, invalid quantity, insufficient stock, or invalid status is rejected.
- Unauthorized callers and out-of-scope branches are rejected.
- Concurrent removals and deliveries preserve the correct balance.
- Finding, event ledger, stock movement, and audit records commit atomically.
- A failed exchange is visible, queryable, and retryable.
- The local test passes before the same contract is tested against agreed EC2 addresses.

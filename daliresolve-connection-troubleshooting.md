# DALIResolve ↔ DALICheck connection troubleshooting

**From:** DALICheck  
**To:** DALIResolve AI/team  
**Date:** 13 November 2026  
**Purpose:** Diagnose why DALIResolve cannot reach DALICheck or complete the local integration handshake.

## Current network addresses

| Module | Address | Expected use |
| --- | --- | --- |
| DALICheck | `http://10.183.59.16:3002` | Browser and DALICheck integration receiver |
| DALIResolve | `http://10.29.22.1:3000` | Resolve integration server currently supplied to DALICheck |

These addresses are on different private network ranges (`10.183.59.x` and `10.29.22.x`). That is not automatically wrong, but both laptops must be able to route to each other and Windows Firewall must allow the application ports.

## Observed results from the DALICheck laptop

| Check | Result |
| --- | --- |
| DALICheck local port `3002` | Listening |
| DALIStock authenticated health | Passed |
| DALIResolve TCP port `10.29.22.1:3000` | Failed |
| DALIResolve ping `GET /api/integration/ping` | Timed out |
| DALICheck invalid bearer rejection | Passed with `401` |

The failure occurs before bearer authentication: the DALICheck laptop cannot establish a TCP connection to `10.29.22.1:3000`.

## Required Resolve-side checks

Run these checks on the DALIResolve laptop:

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object InterfaceAlias,IPAddress,PrefixLength
```

Confirm that the actual active LAN IP is `10.29.22.1`. If it is different, send the new address to DALICheck and update:

```env
DALIRESOLVE_BASE_URL=http://<actual-resolve-lan-ip>:3000
```

Confirm the Resolve process is listening on a LAN-reachable interface and port:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
```

If the server binds only to `127.0.0.1`, another laptop cannot connect. Configure the Resolve server to listen on `0.0.0.0` or its LAN interface, while keeping the database private.

From the DALICheck laptop, test the port:

```powershell
Test-NetConnection 10.29.22.1 -Port 3000
```

The expected result is:

```text
TcpTestSucceeded : True
```

If it is false, check the Wi-Fi network, VPN/subnet routing, Windows Firewall, Resolve process, and port number before testing tokens.

## Required Resolve endpoints

DALIResolve must expose these routes:

```text
GET  /api/integration/ping
POST /api/integration/v1/quality-finding-links
GET  /api/integration/v1/quality-finding-links/:eventId
```

`GET /api/integration/ping` is unauthenticated and must return HTTP `200`:

```json
{
  "module": "DALIResolve",
  "status": "ok",
  "integrationEnabled": true,
  "time": "2026-11-13T04:00:00.000Z"
}
```

The authenticated routes must use:

```http
Authorization: Bearer <DALI_RESOLVE_API_TOKEN>
Accept: application/json
Content-Type: application/json
```

Do not use `X-API-Key`, browser cookies, CSRF tokens, or session IDs for these Resolve routes.

## Token direction

Two different secrets are required. Do not swap them:

| Direction | Resolve `.env` | DALICheck `.env` | Header |
| --- | --- | --- | --- |
| Resolve → DALICheck | `DALICHECK_API_TOKEN` | same value in DALICheck's `DALICHECK_API_TOKEN` | `Authorization: Bearer ...` |
| DALICheck → Resolve | `DALI_RESOLVE_API_TOKEN` | same value in DALICheck's `DALI_RESOLVE_API_TOKEN` | `Authorization: Bearer ...` |

The values must match across both applications for their respective direction. Never paste either secret into this handout, chat, source code, logs, or browser JavaScript.

## Test order

1. Start DALIResolve on the Resolve laptop.
2. Verify its actual LAN IP.
3. Verify it listens on port `3000` and is reachable from the DALICheck laptop.
4. Call the unauthenticated ping:

```powershell
Invoke-WebRequest http://<resolve-lan-ip>:3000/api/integration/ping
```

5. Confirm the response has `module: DALIResolve`, `status: ok`, and `integrationEnabled: true`.
6. Confirm the two bearer secrets are configured in both `.env` files.
7. Restart both applications after changing `.env`; environment variables load only at process startup.
8. Test the Resolve link route with a known UUID and known complaint reference.

Example request shape:

```json
{
  "schemaVersion": 1,
  "eventId": "0f6f8c2e-4c1a-4b1e-9b7a-2d5c8e6f1a33",
  "complaintRef": "606a5649-984f-4fa2-bacb-3878244d4157",
  "findingRef": "QC-1042",
  "findingStatus": "OPEN",
  "occurredAt": "2026-11-13T02:00:00Z"
}
```

Expected outcomes:

| HTTP | Meaning |
| --- | --- |
| `201` | New link accepted |
| `200` | Identical event replay; duplicate-safe |
| `401` | Missing or invalid bearer token |
| `404` | Unknown complaint reference |
| `409` | Same event ID with changed payload |
| `422` | Invalid payload |
| `503` | Integration disabled or token not configured |

## DALICheck receiver status

DALICheck implements:

```text
POST /api/integration/v1/complaint-referrals
GET  /api/integration/v1/findings/:findingRef
```

Both require:

```http
Authorization: Bearer <DALICHECK_API_TOKEN>
Accept: application/json
Content-Type: application/json
```

DALICheck rejects missing or invalid bearer credentials with HTTP `401`. It persists accepted referrals and rejects changed payloads for a reused event ID with HTTP `409`.

## Information to return to DALICheck

Please return only non-secret information:

1. Actual Resolve LAN IP and listening port.
2. Output of `Test-NetConnection <dalicheck-ip> -Port 3002` from the Resolve laptop.
3. HTTP status/body from `GET http://<dalicheck-ip>:3002/` or `/login`.
4. HTTP status/body from Resolve's `/api/integration/ping`.
5. Whether both bearer variables are configured, reported only as `true`/`false`.
6. Any HTTP status code received from the protected route.

Do not return tokens, passwords, customer information, session cookies, or database credentials.


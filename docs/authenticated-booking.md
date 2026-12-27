# GearUp Car Hire — authenticated demo rental requests

**Review candidate / 28 December 2026.** Existing public main was
`38f739ece21ce2c2cf921bb990c377ced38c055b`. This candidate was exercised locally
with synthetic data only. It is not a live rental business or a validated
production deployment.

## What changed and why

The original client stored a fixed placeholder instead of the API token.
The backend had no token generator, logged a password during sign-in, returned
the newly registered user's password hash, and did not terminate the
missing-user path correctly. Its booking endpoint accepted anonymous
requests and copied request bodies directly into a model. The attempted
middleware imported a nonexistent model and logged tokens. A tracked
environment file and a credential-looking database URI in a comment
were also present. No credential is included in this candidate or review
artifact.

| File | Change / purpose |
|---|---|
| `.gitignore`, both `.env.example`, deleted `Backend/.env` | Private configuration is ignored; non-secret examples describe local setup. |
| `Backend/database/db.js` | Removed hardcoded credential-like comment; require runtime URI, propagate DB failure without logging URI. |
| `Backend/server.js` | Express entry point separated from startup for real HTTP testing; JSON 16 KiB limit, controlled origin, generic errors, startup refuses weak/missing JWT secret and waits for user model index initialization. |
| `Backend/models/userAuth.model.js` | Normalized bounded email, unique index, password excluded from default queries. |
| `Backend/controllers/userAuth.controller.js` | Primitive validation prevents object-shaped Mongo query injection, bcrypt cost 10, no password/hash/token logging, generic credential rejection, signed one-hour HS256 JWT with issuer/audience/subject; registration sends only status/user ID. |
| `Backend/middleWare/userAuthMiddleWare.js` | Strict Bearer parsing, algorithm/issuer/audience/expiry verification, trusted account ID from signed subject and current account lookup. |
| `Backend/models/booking.model.js` | New required indexed account ID for new requests; historical ownerless documents stay unassigned. |
| `Backend/controllers/bookCar.controller.js` | Allowlisted fields, six listed car types, eight locations, 18+ age, bounded contact fields, canonical UTC dates, future/ordered period max 30 days. Client owner/ID/date-of-creation/price cannot override server values. Saved response returns request ID only; newest 50 requests filtered by signed account and projected to omit contact details. |
| `Backend/routes/userRoutes.js` | Require authentication for create and list. |
| `Frontend/src/api.js` | One configurable API base URL and Bearer header helper. |
| `Frontend/src/context/authContext.js` | Store real API token, remove invalid legacy placeholder, check expiry for presentation only, remove token on sign-out. |
| `Frontend/src/Pages/Login.jsx`, `Register.jsx` | Send requests through configured API, use actual sign-in response, no response logging, route after signup. |
| `Frontend/src/components/BookCar.jsx` | Authenticate booking request, handle rejection and duplicate-button state, clear contact fields after successful save, clear demo copy, refresh history. |
| `Frontend/src/components/BookingHistory.jsx` | Display only account-scoped request summaries and empty/loading/error states. |
| `Backend/package.json`, `Backend/tests/*` | Repeatable native Node HTTP regression tests and optional actual browser smoke using a persistence double. No dependency version changes. |

## Request flow

```
React signup -> POST /api/user/register -> validation -> bcrypt -> Mongo User
React sign-in -> POST /api/user/signin -> compare stored hash -> signed JWT
React demo form -> Authorization: Bearer JWT -> verified subject/account
                -> validated listing/dates/contact -> Mongo Booking.userId
React history -> GET /api/user/booking -> same authorization
              -> own request documents only -> minimal projection
```

CORS is not authentication. Server verifies JWT and account lookup on every
protected call. The UI's expiry check merely controls display. Token storage
in localStorage is still vulnerable to XSS; an HttpOnly cookie/session design
with CSRF defenses, CSP and revocation is future hardening. A logout clears
the browser copy; it does not revoke an already-issued one-hour token.
Registration does not prove email ownership. Do not use real customer data.

## Local setup (Windows PowerShell or WSL/Linux)

Install Node.js 20+ and npm; the build/test environment was Node 24.24.0 and
npm 11.21.3. Install MongoDB Community or run the official MongoDB container
on a personal development machine. Use a dedicated empty fictional database
(not the previously committed URI). A local Docker example, if available:

```bash
docker run --name gearup-demo-mongo -p 127.0.0.1:27017:27017 -d mongo:8
```

This Docker command is an optional setup recipe, not an executed test. The
uncredentialed Mongo instance is bound to localhost and should never be
exposed publicly. Start with a fresh database.

In WSL/Linux (two terminals):

```bash
cd Backend
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
# Paste the generated value into JWT_SECRET_KEY in Backend/.env privately.
npm ci
npm start
```

```bash
cd Frontend
cp .env.example .env
npm ci
npm start
```

PowerShell equivalent:

```powershell
Set-Location Backend
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
# Open .env locally and set JWT_SECRET_KEY; never commit it.
npm ci
npm start
```

In a second PowerShell terminal:

```powershell
Set-Location Frontend
Copy-Item .env.example .env
npm ci
npm start
```

Visit http://localhost:3000. API health at http://localhost:5000/ returns
`{"message":"API is running"}`. In this project CRA compiles
`REACT_APP_API_URL` into the bundle; rebuild after changing it. The backend
origin must exactly match the frontend origin.

### Demo script

1. Register `fictional@example.invalid` with a made-up password of at least
   eight characters and no more than 72 UTF-8 bytes. Sign in after registration.
2. Select VW Golf 6, Mumbai → Noida, tomorrow and following day.
3. Fill driver/contact fields with synthetic values only (e.g. Fictional Driver,
   25, 0000000000, fictional@example.invalid, Synthetic Street, Demo City,
   000000). Save demo request, see history and reload.
4. Sign out, register second fictional account, sign in; its history is empty.
   Invalid/expired/legacy placeholder tokens cannot create or list requests.
5. No payment, voucher, email or car availability is provided.

### API contract

| Request | Input | Result |
|---|---|---|
| GET / | none | 200 health (API process only, not DB health) |
| POST /api/user/register | username, email, password | 201 msg/userId; 400 invalid, 409 duplicate |
| POST /api/user/signin | email, password | 200 msg/token/userId; 400 format, 401 invalid |
| POST /api/user/booking | Bearer JWT + carType, pickUp, dropOff, pickTime, dropTime, name, lastName, phone, age, email, address, city, zipcode | 201 demo request ID only; 400 validation, 401 auth, 413 body limit |
| GET /api/user/booking | Bearer JWT | 200 own newest 50 minimal summaries; 401 auth |

Dates are canonical UTC ISO strings, e.g. the UI converts the chosen local
date/time to `new Date(...).toISOString()`. The backend ignores client
identity, arbitrary fields and pricing. Car type/location choices are the
existing demo catalog only; no inventory check. Authentication database failures
return 503; other errors use generic messages. No raw error/secret is returned.

## Tests: observed local results

`cd Backend && npm test`. Both locked installs with scripts disabled passed
(`npm ci --ignore-scripts --no-audit --no-fund`). The following second
complete execution used actual local HTTP (Express app, bcrypt, jsonwebtoken,
Mongoose schema validation), with database methods replaced by in-memory
model doubles. No real database or remote environment was contacted.

| ID | Expected | Actual | ms |
|---|---|---|---:|
| 01 | normalized email; bcrypt hash; no response credential | PASS 201 | 197.34 |
| 02 | reject object injection, short/oversized password | PASS 400 all | 11.71 |
| 03 | duplicate denied | PASS 409 | 2.35 |
| 04 | malformed/unknown/bad password terminates | PASS 400/401 | 84.40 |
| 05 | valid signed expiring token | PASS HS256 and 3600 seconds | 94.96 |
| 06 | reject no/placeholder/forged/expired/no-expiry/wrong-issuer tokens for both routes | PASS 401 all | 13.53 |
| 07 | reject signed token for absent account | PASS 401 | 1.37 |
| 08 | save owner from auth; ignore ID/price/date injection; no contact response | PASS 201 | 3.85 |
| 09 | reject unsupported car/location, invalid/past/reversed/overlong dates | PASS 400 all | 6.14 |
| 10 | reject age/contact errors and oversized request | PASS 400/413 | 6.84 |
| 11 | account B sees no account A requests; contact omitted | PASS two identities | 162.81 |
| 12 | health and configured CORS origin | PASS 200 and header behavior | 1.75 |

**12 passed, zero failed/skipped, 898.45 ms suite.** First complete run also
passed 12/12 (1165.17 ms). Mongoose database persistence, real query execution,
unique index enforcement under concurrency, migration, server startup with
real DB, live environment and dependency vulnerability scan are not verified.

`cd Frontend && npm run build` compiled successfully, 98.86 kB JS and
5.54 kB CSS gzipped; existing Browserslist data is stale and Node reports
a deprecation warning. No lint/type test claim beyond the CRA build.

Optional actual browser regression uses temporary Playwright and Chromium, no
change to production dependencies:

```bash
cd Frontend
npm run build
cd ../Backend
# Install Playwright in a temporary directory; use local installed Chromium
# or official Playwright Chromium. Example for Linux:
npm install --prefix /tmp/gearup-ui-tools playwright @sparticuz/chromium
cd /tmp/gearup-ui-tools
node -e 'import("@sparticuz/chromium").then(async m=>console.log(await m.default.executablePath()))'
cd /path/to/GearUp-Car-Hire/Backend
NODE_PATH=/tmp/gearup-ui-tools/node_modules CHROMIUM_PATH=/tmp/chromium node tests/browser-smoke.cjs
```

Alternatively on Windows use a temporary Playwright install, install its
Chromium browser, set `NODE_PATH` to that temporary node_modules, and omit
`CHROMIUM_PATH` so Playwright finds its own installed browser. Ports 3000/5000
must be free. This test serves the production build and actual backend HTTP
app with synthetic database doubles; external requests are blocked. Observed
five browser checks PASS:

1. Signup, sign-in, actual JWT and empty history.
2. Booking form submits to API; account history displays saved record.
3. Reload retains session and retrieves request history.
4. Independent account at 390px mobile viewport sees no first-account request.
5. Legacy fixed token is cleared on reload; protected history hidden.

## Deployment and rollback

This repository has an existing frontend URL, but no live candidate deployment
was performed or authorized. Before any deployment:

- Rotate/revoke any genuine database credentials that were ever checked into
  public history. Removing files/comments in this patch does **not** erase
  previous commits, forks, caches or logs. Review previous plaintext password
  logs and exposure separately; assess affected accounts and reset passwords
  where required. Never use an old URI from Git history.
- Verify actual database access privately, backup and rehearse restore; use a
  fresh synthetic DB for the demo. For legacy user records, first review
  duplicate emails and casing normalization with a private backup; resolve
  conflicts before unique index creation. New app startup waits for model
  initialization and fails if index creation fails; do not blindly delete or
  combine existing accounts. Initially test account migration in staging.
- Existing bookings without trusted userId are deliberately not displayed or
  automatically attributed to new accounts. Never infer ownership from email.
- Configure private backend `MONGO_URI`, fresh random `JWT_SECRET_KEY`,
  `FRONTEND_ORIGIN` to the exact deployed HTTPS frontend and host-provided
  PORT. Configure frontend build-time `REACT_APP_API_URL` to backend HTTPS
  origin; do not include secrets in frontend build variables.
- Deploy candidate API/frontend together in staging; verify signup/login,
  cross-account isolation, preflight, schema/index, errors, actual persistence,
  credential rotation and backup restore. Existing users must sign in again;
  legacy placeholder is invalid. Verify on the real deployed endpoints before
  claiming a live release.
- Do not roll back to original public code that leaks passwords and permits
  unauthenticated booking. On release failure, disable access/booking while
  diagnosing, then restore a known safe separately validated release or fix
  forward. Keep data backups and old documents; don't revert indexes or drop
  bookings without reviewed migration.

Outstanding: real database integration, concurrent duplicate registration,
rate limiting, email verification/recovery, safe session-cookie design,
data retention/privacy notification, dependency audit/upgrades, CI, monitoring,
fleet availability, real inventory and payments. No AI feature is falsely
claimed; the priority here was a real security and full-stack reliability fix.

## Layman explanation (Hinglish)

Pehle login button sirf browser me ek fake token rakh raha tha, aur koi bhi
API se booking create kar sakta tha. Ab server password ka hash validate
karke ek signed temporary pass deta hai. Har booking par server pass ko
verify karke asli account ki ID khud set karta hai. Doosra user pehle user ki
booking history nahi dekh sakta. Demo me real gaadi reserve nahi hoti.

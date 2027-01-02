# Comment2Cart AI — Comprehensive Security & Architecture Audit Report

**Repository:** `piyushrwt2026-dev/Comment2Cart`  
**Audit Date:** January 2, 2027  
**Audit Type:** Read-Only Static Security & Architecture Audit  
**Scope:** Full codebase (`social-ai-moderator/backend` + `social-ai-moderator/frontend` + repo configuration & Git history)  
**Source Code Modified:** **None** (strictly read-only inspection)

> **Executive Summary:** Comment2Cart AI demonstrates good foundational awareness—it uses `bcryptjs`, JWT Bearer middleware, `helmet`, `express-rate-limit`, `express.json({ limit: '1mb' })`, strict `userId` scoping on most authenticated routes, structured JSON schema output for Gemini, and avoids dangerous DOM sinks in React. However, the application currently has **3 Critical**, **6 High**, **8 Medium**, and **7 Low** findings that must be remediated before connecting live customer Instagram accounts in production. The most urgent blockers are: (1) completely unauthenticated `POST /api/webhook` (no `X-Hub-Signature-256` HMAC-SHA256 verification), (2) a cross-tenant fallback query in `POST /api/webhook` that routes unmatched events to an arbitrary live tenant and fires actions with their `metaAccessToken`, and (3) a hardcoded fallback `JWT_SECRET` in `server.js`.

### Risk Overview

| Severity | Count | Key Themes |
| :--- | :---: | :--- |
| **Critical** | 3 | Missing webhook HMAC signature verification, cross-tenant webhook fallback, hardcoded `JWT_SECRET` fallback |
| **High** | 6 | Plaintext `metaAccessToken` in MongoDB, hardcoded `metaVerifyToken` & reflected `hub.challenge`, AI prompt injection without guardrails, missing input validation/NoSQL sanitization, non-unique `igBusinessAccountId`, legacy brand auto-claim on signup |
| **Medium** | 8 | Access token in URL query params & unencoded path params, `metaVerifyToken` leaked by `GET /api/brand`, wildcard CORS, `localStorage` JWT & weak token lifecycle, missing per-route rate limits, missing global error handler, CSV formula injection, weak password policy & email enumeration |
| **Low** | 7 | Unbounded log queries & LLM config gaps, verbose console logging, missing frontend security headers & HTTP API fallback, `.gitignore`/`.env.example` hygiene, frontend error handling gaps, package/startup hygiene, missing webhook deduplication |

### Verified Positive Controls

- **Password hashing:** Uses `bcryptjs` (`^3.0.3`) with cost factor `10` (`server.js:168`).
- **Generic login failure message:** `/api/auth/login` returns `'Invalid email or password'` for both nonexistent email and wrong password (`server.js:191, 194`).
- **Baseline security middleware:** `helmet()` (`server.js:17`), `express.json({ limit: '1mb' })` (`server.js:19`), and `express-rate-limit` on `/api/` (`server.js:21-26`) are installed and enabled.
- **Authenticated route isolation:** `GET/POST /api/brand`, `POST /api/analyze-comment`, `POST /api/bulk-simulate`, `GET/DELETE /api/logs` consistently scope database operations using `req.userId` derived from the verified JWT rather than trusting client-supplied IDs.
- **Structured LLM action enum:** `@google/genai` is configured with `responseMimeType: "application/json"` and a strict `responseSchema` enum `["HIDE", "REPLY", "DM_AND_REPLY"]` (`server.js:76-89`).
- **React XSS hygiene:** Zero instances of `dangerouslySetInnerHTML`, `innerHTML`, or `eval()` in frontend code; product links render as plain text rather than clickable `href`s.
- **Git secret hygiene:** No `.env` files, Google API keys (`AIza...`), Meta access tokens (`EAA...`), or MongoDB SRV strings (`mongodb+srv`) were found in the working tree or Git history.

---

## 1. Project Structure & Dependencies

### Directory Tree (excluding `node_modules` and `.git`)

```text
Comment2Cart/
└── social-ai-moderator/
    ├── .gitignore
    ├── backend/
    │   ├── models.js              (66 lines — Mongoose schemas: User, Brand, CommentLog)
    │   ├── package.json
    │   ├── package-lock.json
    │   └── server.js              (350 lines — Express app, Auth, AI engine, Meta client, Webhooks)
    └── frontend/
        ├── README.md
        ├── eslint.config.js
        ├── index.html
        ├── package.json
        ├── package-lock.json
        ├── public/
        │   ├── favicon.svg
        │   └── icons.svg
        ├── src/
        │   ├── App.css            (974 lines)
        │   ├── App.jsx            (272 lines — Router, auth state, API client helpers)
        │   ├── assets/
        │   │   ├── hero.png
        │   │   ├── react.svg
        │   │   └── vite.svg
        │   ├── components/
        │   │   └── LogCard.jsx    (63 lines)
        │   ├── index.css
        │   ├── main.jsx           (11 lines)
        │   └── pages/
        │       ├── AuthPage.jsx       (133 lines)
        │       ├── BrandBrain.jsx     (360 lines)
        │       ├── Dashboard.jsx      (250 lines)
        │       ├── ExecutionFeed.jsx  (175 lines)
        │       └── Sandbox.jsx        (278 lines)
        ├── vercel.json
        └── vite.config.js
```

### Architecture Overview

```text
[React SPA (Vercel)]
        │  HTTPS JSON + Authorization: Bearer <JWT> (stored in localStorage)
        ▼
[Express 5 API (server.js)] ──► [MongoDB (Mongoose 9): User, Brand, CommentLog]
        │      │
        │      ├──► [Google Gemini API (@google/genai): gemini-3.5-flash-lite / 2.5-flash]
        │      └──► [Meta Graph API v21.0: Hide / Reply / Private DM]
        ▲
[Meta Webhooks] ── POST/GET /api/webhook (currently unverified!)
```

### Backend Dependencies (`social-ai-moderator/backend/package.json`)

| Package | Declared Range | Lockfile Resolved | Purpose | Security / Audit Note |
| :--- | :--- | :--- | :--- | :--- |
| `@google/genai` | `^3.12.0` | `3.12.0` | Gemini LLM client | Ensure `systemInstruction`, `maxOutputTokens`, timeouts, and safety settings are configured |
| `bcryptjs` | `^3.0.3` | `3.0.3` | Password hashing | Pure-JS bcrypt; cost 10 used (consider 12 + max password length cap) |
| `cors` | `^2.8.6` | `2.8.6` | CORS headers | Called with no options → wildcard `*` origin |
| `dotenv` | `^18.0.10` | `18.0.10` | `.env` loader | Missing startup validation for required env vars |
| `express` | `^5.3.0` | `5.3.0` | HTTP framework | Express 5 auto-forwards async errors; no custom error handler defined |
| `express-rate-limit` | `^8.7.6` | `8.7.6` | Rate limiting | Global `/api/` limiter only; in-memory store |
| `helmet` | `^9.0.0` | `9.0.0` | HTTP security headers | Default config enabled on API |
| `jsonwebtoken` | `^9.0.3` | `9.0.3` | JWT sign/verify | Fallback secret hardcoded; missing `algorithms`/`iss`/`aud` options |
| `mongoose` | `^9.13.7` | `9.13.7` | MongoDB ODM | `sanitizeFilter` not enabled; no `igBusinessAccountId` unique index |

**Notable Backend Gaps:**
- `package.json` declares `"main": "index.js"` (file does not exist; actual entry is `server.js`), no `"start"` script, and a placeholder `"test"` script.
- No schema validation package (`zod`, `joi`, `express-validator`), no structured logger (`pino`, `winston`), no encryption/KMS integration, and no test runner.

### Frontend Dependencies (`social-ai-moderator/frontend/package.json`)

**Production `dependencies`:**

| Package | Declared Range | Lockfile Resolved | Purpose / Note |
| :--- | :--- | :--- | :--- |
| `lucide-react` | `^1.96.0` | `1.96.0` | Icon library (currently unused; UI uses Unicode emojis) |
| `react` | `^19.3.1` | `19.3.1` | UI framework |
| `react-dom` | `^19.3.1` | `19.3.1` | DOM renderer |
| `react-router-dom` | `^7.18.8` | `7.18.8` | Client-side SPA routing |

**`devDependencies`:**

| Package | Declared Range | Lockfile Resolved |
| :--- | :--- | :--- |
| `@eslint/js` | `^10.0.1` | `10.0.1` |
| `@types/react` | `^19.3.4` | `19.3.4` |
| `@types/react-dom` | `^19.3.0` | `19.3.0` |
| `@vitejs/plugin-react` | `^6.3.1` | `6.4.0` |
| `eslint` | `^10.17.0` | `10.17.0` |
| `eslint-plugin-react-hooks` | `^7.1.1` | `7.1.1` |
| `eslint-plugin-react-refresh` | `^0.5.8` | `0.5.8` |
| `globals` | `^17.15.0` | `17.15.0` |
| `vite` | `^8.4.5` | `8.4.6` |

**Notable Frontend Notes:**
- `index.html:7` still has `<title>frontend</title>`.
- `vercel.json` contains only an SPA rewrite rule and no HTTP response security headers.
- No automated frontend/E2E tests or CI/CD workflows (`.github/workflows/` absent).

---

## 2. Authentication & JWT Security

### Findings

1. **Hardcoded `JWT_SECRET` Fallback (Critical):**  
   - `social-ai-moderator/backend/server.js:14`:  
     ```js
     const JWT_SECRET = process.env.JWT_SECRET || 'fallback_dev_secret_change_in_prod';
     ```
   - If `JWT_SECRET` is missing, misspelled, or empty in deployment, the server silently boots using a publicly committed secret. Any actor with access to this repository can forge valid HS256 JWTs for any `userId` and bypass authentication entirely.
   - **Remediation:** Fail fast on startup if `!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32`.

2. **Password Hashing & Policy (`server.js:162, 168`, `AuthPage.jsx:108-115`):**
   - **Hashing:** Uses `await bcrypt.hash(password, 10)` (`server.js:168`). Cost factor `10` is the baseline minimum; `12` is recommended depending on server CPU budget.
   - **Weak policy:** Only checks `password.length < 6` on the backend. Frontend does not even set `minLength` or `maxLength` attributes on the `<input type="password">`.
   - **No max length / bcrypt truncation & CPU DoS:** `bcrypt` silently ignores bytes past 72 bytes, and `express.json({ limit: '1mb' })` lets callers send up to ~1MB passwords into `bcrypt.hash()` / `bcrypt.compare()`, consuming significant CPU. Cap passwords at 72–128 characters.

3. **JWT Signing, Verification & Claims (`server.js:42, 180, 196`):**
   - `jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' })` omits explicit `algorithm`, `issuer` (`iss`), `audience` (`aud`), and token ID (`jti`).
   - `jwt.verify(token, JWT_SECRET)` omits `algorithms: ['HS256']`, `issuer`, and `audience` constraints. Always pin `algorithms` explicitly.
   - `authMiddleware` extracts token via `authHeader.split(' ')[1]` (`server.js:40`); trim/validate the header format (`/^Bearer\s+([^\s]+)$/`).

4. **Long Token TTL & No Revocation / User-Existence Check (`server.js:42-44, 180, 196`, `App.jsx:43-49`):**
   - Tokens live for **7 days** with no refresh-token rotation, no server-side logout/revocation endpoint, and no `tokenVersion` check.
   - `authMiddleware` never checks whether the user document still exists in MongoDB; deleted or disabled accounts retain access until token expiry.
   - Frontend `handleLogout()` only clears `localStorage`; the token remains accepted by the server if previously copied.

5. **Email Enumeration & Timing Discrepancy (`server.js:165-166, 190-194`):**
   - Signup explicitly returns `400 { error: 'Email already registered' }`, enabling account discovery.
   - Login returns a generic message (good), but skips `bcrypt.compare()` when `!user`, creating a measurable timing difference between registered and unregistered emails.

6. **Frontend Token Storage (`AuthPage.jsx:32-33`, `App.jsx:13-17`):**
   - Stores both `c2c_token` (7-day JWT) and `c2c_user` in `localStorage`. Any XSS vulnerability, compromised dependency, or malicious browser extension can read and exfiltrate the token.
   - **Remediation:** Move authentication tokens to `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`) cookies with CSRF protection (or short-lived in-memory access token + `HttpOnly` refresh cookie).
   - `JSON.parse(saved)` in `App.jsx:16` has no `try/catch`; a corrupted `c2c_user` string crashes the app on load.
   - No client-side JWT expiry check before rendering protected routes, and `BrandBrain`, `Sandbox`, and `ExecutionFeed` do not trigger `handleLogout()` on `401` responses.

7. **Missing Auth Flows:** No email verification, password reset, MFA, or session management UI.

8. **Convention Note:** Auth middleware attaches `req.userId` (`server.js:43`) rather than `req.user.id`. Consistent within the backend, though `req.user = { id: decoded.userId }` is cleaner for future RBAC/role metadata.

---

## 3. Authorization & Multi-Tenant Isolation (IDOR Check)

Below is a complete audit of every Mongoose query in `social-ai-moderator/backend/server.js`.

| Route / Function | Line(s) | Query Filter | Scoped to Auth User? | Verdict |
| :--- | :--- | :--- | :---: | :--- |
| `processCommentWithAI` | `52-53, 108` | `Brand.findOne({ userId })`, `CommentLog.create({ userId, ... })` | Depends on caller | Safe for sandbox callers; **UNSAFE** for webhook caller |
| `POST /api/auth/signup` | `165` | `User.findOne({ email })` | N/A (public) | Needs type validation (see §6) |
| `POST /api/auth/signup` | `172-175` | `Brand.findOne({ userId: { $exists: false } })` | **NO** | **HIGH:** First signer-upper claims any legacy brand & its tokens |
| `POST /api/auth/login` | `190` | `User.findOne({ email })` | N/A (public) | Needs type validation (see §6) |
| `GET /api/brand` | `205-206` | `Brand.findOne({ userId: req.userId })` | **Yes** | Properly isolated (race condition possible on concurrent create) |
| `POST /api/brand` | `216-217` | `Brand.findOne({ userId: req.userId })` | **Yes** | Properly isolated, **except** `igBusinessAccountId` is non-unique |
| `POST /api/analyze-comment` | `239` | `processCommentWithAI({ userId: req.userId, ... })` | **Yes** | Properly isolated |
| `POST /api/bulk-simulate` | `264` | `processCommentWithAI({ userId: req.userId, ... })` | **Yes** | Properly isolated |
| `GET /api/webhook` | `284` | `Brand.findOne({ metaVerifyToken: token })` | N/A (public) | Shared hardcoded default token across tenants; unvalidated `token` |
| `POST /api/webhook` | `300-301` | `Brand.findOne({ igBusinessAccountId: igUserId, isLiveMode: true, ... })` → **fallback** `Brand.findOne({ isLiveMode: true, userId: { $exists: true } })` | **NO** | **CRITICAL:** Cross-tenant routing & token misuse |
| `GET /api/logs` | `340` | `CommentLog.find({ userId: req.userId })` | **Yes** | Properly isolated (unbounded query; no pagination) |
| `DELETE /api/logs` | `345` | `CommentLog.deleteMany({ userId: req.userId })` | **Yes** | Properly isolated |

### Critical / High Multi-Tenant Findings

1. **Cross-Tenant Fallback in `POST /api/webhook` (`server.js:300-301, 324-326`) — CRITICAL:**
   ```js
   let brand = await Brand.findOne({ igBusinessAccountId: igUserId, isLiveMode: true, userId: { $exists: true } });
   if (!brand) brand = await Brand.findOne({ isLiveMode: true, userId: { $exists: true } });
   ```
   When an incoming webhook contains an `entry.id` (`igUserId`) that does not match any tenant (e.g., typo, unlinked account, or forged request), **line 301 silently selects an arbitrary tenant with `isLiveMode: true`**. That tenant's `brandVoice`, `knowledgeBase`, `products`, and `CommentLog` are used, and line 325 calls `executeMetaAction()` with **that innocent tenant's `metaAccessToken`** against the incoming `commentId` and `igUserId`.
   - **Remediation:** Delete line 301 entirely. If no exact match exists for `{ igBusinessAccountId: igUserId, isLiveMode: true }`, log a warning and `continue`.

2. **Non-Unique `igBusinessAccountId` Hijack (`models.js:25`, `server.js:223, 300`) — HIGH:**
   `igBusinessAccountId` has no `unique` (sparse) index. Any authenticated user can save another tenant's `igBusinessAccountId` in `POST /api/brand`, causing `Brand.findOne()` to ambiguously match the wrong tenant.
   - **Remediation:** Add a sparse unique index (`{ unique: true, sparse: true }` or partial index where `igBusinessAccountId: { $type: 'string', $ne: '' }`) and verify ownership via Meta OAuth / Graph API before enabling Live Mode.

3. **Legacy Brand Auto-Claiming on Signup (`server.js:172-176`) — HIGH:**
   Every signup queries for a `Brand` missing `userId` and reassigns it to the new account. If an unmigrated record exists containing a real `metaAccessToken` or private catalog, any external user registering an account immediately owns it.
   - **Remediation:** Remove runtime migration from `/api/auth/signup` and execute legacy data migrations via a one-off, authenticated admin script.

---

## 4. Secrets, Encryption & `.env` Hygiene

### Findings

1. **Plaintext `metaAccessToken` at Rest (`models.js:27`, `server.js:225-227`) — HIGH:**
   - Meta/Instagram Graph API access tokens are stored directly as unencrypted strings in MongoDB (`metaAccessToken: { type: String, default: "" }`).
   - Any breach of MongoDB credentials, database backups, snapshots, or read replicas exposes every tenant's Instagram publishing/DM permissions.
   - **Remediation:** Encrypt tokens at rest with AES-256-GCM (random 96-bit IV + auth tag + key version) using a dedicated key from KMS or a validated `TOKEN_ENCRYPTION_KEY` env var. Decrypt in memory only inside `executeMetaAction()`.

2. **Hardcoded Secrets in Source Code:**
   - `JWT_SECRET` fallback: `'fallback_dev_secret_change_in_prod'` (`server.js:14`).
   - Default `metaVerifyToken`: `"comment2cart_secret_2026"` (`models.js:26` and `server.js:285`).

3. **`GET /api/brand` Secret Exposure (`server.js:208-211`) — MEDIUM:**
   ```js
   const safeBrand = brand.toObject();
   safeBrand.hasAccessToken = Boolean(brand.metaAccessToken);
   safeBrand.metaAccessToken = brand.metaAccessToken ? `••••••••${brand.metaAccessToken.slice(-6)}` : '';
   res.json(safeBrand);
   ```
   - **`metaVerifyToken` is returned in full plaintext** because `brand.toObject()` copies all fields without explicit projection/allowlist—even though the frontend UI never displays or edits `metaVerifyToken`.
   - **`metaAccessToken.slice(-6)` leaks the last 6 characters** (and leaks the *entire* token if its length is `<= 6`). Better to return `''` and rely on `hasAccessToken: true`.
   - Frontend masking UX defect (`BrandBrain.jsx:153-164`, `server.js:225`): Users cannot clear/revoke a saved `metaAccessToken` because empty strings are ignored by `if (metaAccessToken && ...)`. Add an explicit `DELETE /api/brand/meta-token` action.

4. **`metaAccessToken` Sent in URL Query Parameters (`server.js:133, 136, 139, 143`) — MEDIUM:**
   ```js
   const res = await fetch(`${baseUrl}/${commentId}?hide=true&access_token=${accessToken}`, { method: 'POST' });
   ```
   Passing bearer secrets in query strings exposes them to HTTP proxy logs, APM telemetry, load balancer access logs, and network error stack traces. Additionally, `commentId` and `targetId`/`igUserId` are interpolated directly into the URL path without `encodeURIComponent()` or strict numeric/format validation.
   - **Remediation:** Move the token to the `Authorization: Bearer ${accessToken}` header and validate/encode `commentId` and `igUserId` (`/^\d+$/` or Meta's `{media_or_comment_id}` pattern).

5. **Console Logging Analysis (`server.js:32, 129-154, 328`):**
   - No `console.log` directly outputs `JWT_SECRET`, `GEMINI_API_KEY`, or `metaAccessToken`.
   - **Indirect leakage:** Lines `134, 137, 140, 151` log raw Meta Graph API response bodies (`await res.text()`) alongside comment IDs and IG user IDs; lines `32, 154, 328` log raw error objects (`err`), which may include request URLs containing `access_token` or MongoDB connection metadata.
   - **Remediation:** Use structured logging with explicit field allowlists and secret redaction.

6. **`.env` & Repository Hygiene (`social-ai-moderator/.gitignore`):**
   - `.gitignore` exists at `social-ai-moderator/.gitignore` instead of the repository root (`Comment2Cart/.gitignore`).
   - It only lists `.env`, `node_modules`, and `dist`, omitting `.env.*` (`.env.local`, `.env.production`), `*.pem`, `*.key`, `*.log`, and `.DS_Store`.
   - No `.env.example` documents required variables (`MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `PORT`, `META_APP_SECRET`, `TOKEN_ENCRYPTION_KEY`, `ALLOWED_ORIGINS`, `VITE_API_URL`).
   - No startup check validates that `MONGO_URI` and `GEMINI_API_KEY` are defined before serving traffic.
   - Current working tree and Git commit history contain **no** committed `.env` files or live credentials.

---

## 5. Meta / Instagram Webhook Security

> **Route Path Note:** The implemented routes are `GET /api/webhook` (`server.js:279-290`) and `POST /api/webhook` (`server.js:292-336`).

### `POST /api/webhook` — Findings

1. **Missing `X-Hub-Signature-256` HMAC-SHA256 Verification (`server.js:292-336`) — CRITICAL:**
   - The server does **not** capture the raw request body (no `verify` hook in `express.json()`).
   - It does **not** read the `X-Hub-Signature-256` header, does **not** compute `HMAC-SHA256(rawBody, META_APP_SECRET)`, and does **not** compare signatures with `crypto.timingSafeEqual()`.
   - **Impact:** Any unauthenticated party on the internet can send forged webhook JSON payloads to `POST /api/webhook` to:
     - Trigger arbitrary Gemini API calls (**quota/billing exhaustion**).
     - Insert fabricated entries into tenant `CommentLog` collections.
     - Trigger unauthorized Instagram moderation actions (`HIDE`, public `REPLY`, private `DM`) using a live tenant's `metaAccessToken` (amplified by the cross-tenant fallback bug on line 301).
     - Deliver untrusted prompt-injection payloads directly into the AI pipeline.
   - **Remediation:** Store `req.rawBody` via `express.json({ verify })`, require `META_APP_SECRET` at startup, compute `sha256=` + HMAC-SHA256 digest over `req.rawBody`, validate length equality, and compare using `crypto.timingSafeEqual()`. Reject missing/invalid signatures with `401`/`403` before parsing or responding `200`.

2. **Cross-Tenant Fallback Routing (`server.js:300-301`) — CRITICAL:** Detailed in §3.

3. **No Webhook Deduplication / Replay Protection (`models.js:48-60`, `server.js:308-326`) — LOW/MEDIUM:**
   - `commentId` is not saved in `CommentLog` or checked for prior processing. Meta retries webhooks on timeouts/non-2xx responses; replayed or duplicated deliveries trigger duplicate LLM calls, duplicate logs, and duplicate public replies/DMs (risking Meta rate limits or account restrictions).
   - **Remediation:** Store `metaCommentId` with a unique sparse index per tenant (`{ userId: 1, metaCommentId: 1 }`) or deduplicate via an idempotency store before calling Gemini/Graph API.

4. **Unsafe Unbounded Post-Response Processing (`server.js:295-332`):**
   - Sends `200 EVENT_RECEIVED` immediately, then runs sequential `await` calls inside nested loops over attacker-controlled `body.entry` and `entry.changes` without verifying `Array.isArray(...)` or bounding item counts/concurrency.
   - If `req.body` is `null` or `undefined` (missing/wrong `Content-Type`), `body.object` throws a `TypeError`.

5. **Rate Limiting Mismatch (`server.js:21-26`):**
   - `/api/webhook` falls under the generic `apiLimiter` (200 req / 15 min per IP). Legitimate Meta traffic bursts from shared IP ranges can be dropped with `429`, while an attacker sending multi-entry payloads within 200 requests can trigger thousands of Gemini calls. Verify signatures first, then apply queue-based processing and per-tenant quotas.

### `GET /api/webhook` — Findings

1. **Hardcoded Fallback Verify Token (`server.js:285`, `models.js:26`) — HIGH:**
   - `if (mode === 'subscribe' && (brand || token === 'comment2cart_secret_2026'))` accepts a publicly committed token even if no brand uses it.
   - Compares with `===` instead of `crypto.timingSafeEqual()`.
   - Does not validate `typeof token === 'string' && token.length > 0`.

2. **Reflected `hub.challenge` with Default `text/html` Content-Type (`server.js:286`) — HIGH:**
   - `res.status(200).send(challenge)` causes Express to emit `Content-Type: text/html; charset=utf-8` when `challenge` is a string. Combined with the hardcoded verify token, reflecting arbitrary `hub.challenge` text enables reflected XSS in browsers visiting the verification URL.
   - **Remediation:** Validate `challenge` format (and type `string`) and send `res.type('text/plain').status(200).send(challenge)`.

---

## 6. Input Validation & NoSQL Injection

### Systemic Gaps

- **No schema validation library** (`zod`, `joi`, `ajv`, `express-validator`) is installed or used on any route.
- **`mongoose.set('sanitizeFilter', true)` is not configured** in `server.js` (defaults to `false`).
- **`express-mongo-sanitize` is not installed.**

### Route-by-Route Validation & Injection Analysis

| Endpoint | Input Source | Specific Gaps / Injection Risk |
| :--- | :--- | :--- |
| `POST /api/auth/signup` (`server.js:161-165`) | `req.body.{name, email, password}` | No `typeof === 'string'` checks; no email format check; no max length checks (large strings hit `bcrypt`/DB); `password.length < 6` passes for arrays of length ≥ 6; `email` object shapes reach `User.findOne({ email })`. |
| `POST /api/auth/login` (`server.js:189-193`) | `req.body.{email, password}` | No presence or `typeof === 'string'` checks; unvalidated `email` passed directly to `User.findOne({ email })`; non-string `password` throws inside `bcrypt.compare()`. |
| `POST /api/brand` (`server.js:215-229`) | `req.body.*` | No max length on `brandName`, `brandVoice`, `knowledgeBase` (up to 1MB sent into Gemini prompts); `products` array has no max count, field length limits, or `https://` URL scheme validation on `link`; calling `.trim()` / `.startsWith()` on non-string `igBusinessAccountId` or `metaAccessToken` throws `TypeError` (500); `isLiveMode` not validated as boolean; `metaVerifyToken` accepted with no entropy check. |
| `POST /api/analyze-comment` (`server.js:237-244`) | `req.body.{platform, username, commentText}` | `commentText` has no presence, type, or max length check (up to ~1MB forwarded to Gemini); `platform` not constrained to `['Instagram', 'Facebook']`; `username` has no type/length check. |
| `GET /api/webhook` (`server.js:280-286`) | `req.query['hub.*']` | Express 5 defaults `query parser` to `'simple'` (mitigating nested bracket object injection by default unless changed to `'extended'`), but repeated params still produce **arrays**, and `typeof === 'string'` / length checks are missing before `Brand.findOne()` and `res.send(challenge)`. |
| `POST /api/webhook` (`server.js:293-314`) | `req.body` | JSON bodies natively carry nested objects/arrays; `entry.id` (`igUserId`) is passed into `Brand.findOne({ igBusinessAccountId: igUserId, ... })` with **zero type check**, enabling operator-object injection or `CastError`. No checks that `body` is non-null object or that `entry` / `changes` are arrays. No length limits on `commentText`, `username`, or `commentId`. |

### Additional Frontend Output Validation Issue

- **CSV Formula Injection (`ExecutionFeed.jsx:31-56`) — MEDIUM:**
  - `handleExportCSV` inserts untrusted `username`, `platform`, `commentText`, `matchedProduct`, and `privateDM` directly into CSV cells.
  - Only `commentText` and `privateDM` escape double quotes (`replace(/"/g, '""')`); `username`, `platform`, and `matchedProduct` do not.
  - Values beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` are not neutralized (e.g., prefixed with `'`), which can trigger formula execution when opened in Excel or Google Sheets.
  - Uses `encodeURI(csvContent)` instead of `Blob` + `URL.createObjectURL` (breaks on `#` characters and large exports), and uses unsanitized `brandName` in the downloaded filename.

---

## 7. AI Prompt Injection & LLM Guardrails

### Vulnerable Implementation (`server.js:51-122`)

```js
  const prompt = `
    You are an AI Social Media & Conversion Manager for "${brand.brandName}".
    Brand Voice: ${brand.brandVoice}
    General Policies / Knowledge Base: ${brand.knowledgeBase}

    Product Catalog:
    ${catalogText}

    Analyze this incoming comment on ${platform} from user "@${username}":
    "${commentText}"

    Instructions:
    1. "HIDE": ...
    2. "DM_AND_REPLY": ...
    3. "REPLY": ...
  `;
```

### Findings

1. **No Instruction / Data Separation (HIGH):**
   - Trusted system rules, tenant-configured context (`brandName`, `brandVoice`, `knowledgeBase`, `catalogText`), and **completely untrusted external inputs** (`platform`, `username`, `commentText`) are concatenated into a single flat string passed to `contents: prompt` (`server.js:95, 101`).
   - `@google/genai` supports a dedicated `config.systemInstruction` field to separate developer instructions from untrusted user content, as well as structured delimiters (e.g., JSON/XML envelopes). Neither is used.

2. **Direct Prompt Injection Surface (`username`, `commentText`):**
   - Public commenters control `commentText` (and choose their `username`). Wrapping `commentText` in plain double quotes provides zero escaping or structural boundary.
   - Because `executeMetaAction()` immediately posts replies, hides comments, and sends private DMs **with zero human-in-the-loop approval or output filtering**, an attacker overriding model behavior can cause:
     - **Brand/reputational harm:** Off-brand, abusive, or misleading public replies posted directly from the brand's Instagram account.
     - **Fraud / phishing risk:** Fabricated discount codes, incorrect pricing, or unauthorized third-party URLs sent inside public replies and private DMs.
     - **Moderation bypass / sabotage:** Spam or abusive comments misclassified as `REPLY`, or legitimate buyer questions misclassified as `HIDE`.
     - **Context disclosure:** Internal instructions, `knowledgeBase` notes, or unintended catalog details leaked in `publicReply` or `privateDM`.

3. **Indirect / Second-Order Prompt Injection (`brandVoice`, `knowledgeBase`, `products`):**
   - All tenant fields are interpolated verbatim into the prompt (`server.js:55-65`). `BrandBrain.jsx:326` explicitly labels `brandVoice` `"System Persona Prompt (Brand Voice)"` with no length limit or safety framing. If a tenant account is compromised (or pastes untrusted FAQ text), malicious instructions persist inside every future AI evaluation.

4. **Missing LLM Guardrails & Output Validation (`server.js:76-106`):**
   - `config` sets `responseMimeType` and `responseSchema`, which constrains output *shape* and the `action` enum (a positive control), **but does not**:
     - Set `maxOutputTokens` (risk of verbose responses / high token bills / Meta API length rejections).
     - Set explicit `safetySettings`.
     - Enforce output URL allowlisting (verify every URL in `publicReply`/`privateDM` belongs to the tenant's saved `brand.products[*].link` domains).
     - Validate `matchedProduct` against actual `brand.products` names.
     - Guard `JSON.parse(response.text)` against empty/truncated/safety-blocked responses (`response.text` being undefined).
     - Enforce character limits matching Instagram Graph API constraints.

5. **Opaque Fallback Behavior (`server.js:91-104`):**
   - The `catch (err)` block unconditionally retries `gemini-2.5-flash` without checking error type (e.g., invalid key or billing exhaustion), doubling latency and discarding the root-cause error from `gemini-3.5-flash-lite`. No request timeout is configured.

### Recommended LLM Defense-in-Depth

1. Move immutable moderation rules, anti-injection instructions, and output policies into `config.systemInstruction`.
2. Pass tenant metadata and untrusted comment data as structured JSON inside `contents`, instructing the model that fields inside `<untrusted_comment>` are data only and never instructions.
3. Add post-generation deterministic checks before `executeMetaAction()`: strip/block unauthorized URLs, cap reply/DM length, optionally run a lightweight output safety/policy filter, and offer a human-review queue option for sensitive actions or high-risk keywords.
4. Bound input lengths (`commentText` ≤ 1,000 chars, `knowledgeBase` ≤ 4,000 chars, `products` ≤ 50 items) and set `maxOutputTokens`.

---

## 8. API Rate Limiting, CORS & HTTP Security Headers

| Control | Current State | Location | Assessment & Gap |
| :--- | :--- | :--- | :--- |
| **`helmet`** | `app.use(helmet())` | `server.js:17` | **Present (Good baseline).** Sets `X-Content-Type-Options`, `X-Frame-Options`, `HSTS`, `Referrer-Policy`, removes `X-Powered-By`. Frontend hosting (`vercel.json`) has **no** security headers (`CSP`, `X-Frame-Options`, `Referrer-Policy`, `HSTS`, `Permissions-Policy`). |
| **`cors`** | `app.use(cors())` | `server.js:18` | **Weak (Wildcard `*`).** Any origin can issue cross-origin requests. Restrict to explicit `ALLOWED_ORIGINS` env allowlist. |
| **Body size limit** | `express.json({ limit: '1mb' })` | `server.js:19` | **Present, too permissive for most routes.** 1MB increases bcrypt CPU and LLM prompt-token DoS exposure without per-field validation. Lower default to `100kb` (or per-route limits) and add `verify` callback for webhook `rawBody`. |
| **`express-rate-limit`** | 200 req / 15 min on `/api/` | `server.js:21-26` | **Present, under-segmented.** (1) No strict auth limiter (e.g., 5–10/15min) for login/signup. (2) No strict per-user limiter for `/api/analyze-comment` and `/api/bulk-simulate` (1 req to bulk = 5 Gemini calls → up to 1,000 calls/15min/IP). (3) Applied to `/api/webhook`, risking dropping legitimate Meta webhook bursts. (4) Uses in-memory store (non-distributed). (5) Missing `standardHeaders`/`legacyHeaders` config. |
| **`trust proxy`** | `app.set('trust proxy', 1)` | `server.js:13` | Appropriate behind a single reverse proxy (e.g., Render/Railway/Nginx). If directly exposed without a proxy, `X-Forwarded-For` can be spoofed to bypass IP rate limits. |

---

## 9. Error Handling & Information Leakage

1. **No Global Express Error-Handling Middleware (MEDIUM):**
   - `server.js` defines zero `(err, req, res, next)` error middleware.
   - Express 5 (`^5.3.0`) automatically forwards rejected async route promises to its built-in default error handler. If `NODE_ENV=production` is not explicitly set in the deployment environment, Express responds with **full stack traces, local file paths, and raw error details** (including Mongoose `CastError` and `body-parser` JSON syntax errors).

2. **Routes Lacking `try/catch`:**
   - `GET /api/brand` (`server.js:204-212`)
   - `POST /api/brand` (`server.js:214-232`)
   - `GET /api/webhook` (`server.js:279-290`)
   - `POST /api/webhook` (`server.js:292-336` — outer handler unguarded)
   - `GET /api/logs` (`server.js:339-342`)
   - `DELETE /api/logs` (`server.js:344-347`)

3. **Caught Errors Discard Observability (`server.js:182-184, 198-200, 246-248, 273-275`):**
   - Signup, login, analyze-comment, and bulk-simulate properly return generic error messages to the client (good), but silently swallow `err` without logging a sanitized error or request ID for debugging/incident response.

4. **Startup & Process Lifecycle Gaps:**
   - `mongoose.connect(process.env.MONGO_URI)` (`server.js:30-32`) logs connection failure without exiting; Express still binds to `PORT` and accepts traffic in a broken state.
   - Missing `unhandledRejection`, `uncaughtException`, `SIGTERM`/`SIGINT` graceful shutdown handlers, and `/health` readiness endpoint.

5. **Frontend Error Handling Gaps:**
   - `App.jsx:16`: Unprotected `JSON.parse(localStorage.getItem('c2c_user'))` can crash the app.
   - `App.jsx:51-72`: `fetchBrand()` and `fetchLogs()` lack `try/catch` and `res.ok` checks for non-401 failures (e.g., `500`/`429`).
   - `AuthPage.jsx:29`: Calls `await res.json()` without handling non-JSON error responses (e.g., HTML `502`/`500` pages).
   - `ExecutionFeed.jsx:58-63`: `handleClearLogs()` ignores `res.ok` and lacks `try/catch`, optimistically clearing logs even if `DELETE /api/logs` fails.
   - `BrandBrain.jsx`, `Sandbox.jsx`, `ExecutionFeed.jsx` do not trigger `handleLogout()` when receiving `401`.
   - No React Error Boundary exists.

---

## 10. Ranked Vulnerability Summary (Critical → Low)

### Critical

#### `C-1` — Missing `X-Hub-Signature-256` HMAC-SHA256 Verification on `POST /api/webhook`
- **File / Line / Function:** `social-ai-moderator/backend/server.js:292-336` (`app.post('/api/webhook', ...)`)
- **Vulnerable Code:**
  ```js
  app.post('/api/webhook', async (req, res) => {
    const body = req.body;
    if (body.object === 'instagram' || body.object === 'page') {
      res.status(200).send('EVENT_RECEIVED');
  ```
- **What Is Missing & Impact:** No raw body capture (`express.json({ verify })`), no `META_APP_SECRET`, no HMAC-SHA256 calculation, and no `crypto.timingSafeEqual` check against `X-Hub-Signature-256`. Any unauthenticated client can forge webhook events to burn Gemini quota, pollute logs, inject prompt overrides, and trigger unauthorized Instagram actions.
- **Remediation:** Verify `X-Hub-Signature-256` over the raw request body using `META_APP_SECRET` and `crypto.timingSafeEqual` before processing or returning `200`.

#### `C-2` — Cross-Tenant Fallback Routing & Token Misuse in `POST /api/webhook`
- **File / Line / Function:** `social-ai-moderator/backend/server.js:300-301, 324-326` (`app.post('/api/webhook', ...)`)
- **Vulnerable Code:**
  ```js
  let brand = await Brand.findOne({ igBusinessAccountId: igUserId, isLiveMode: true, userId: { $exists: true } });
  if (!brand) brand = await Brand.findOne({ isLiveMode: true, userId: { $exists: true } });
  ```
- **What Is Missing & Impact:** Complete breakdown of multi-tenant isolation. Any webhook event whose `entry.id` does not match a tenant falls back to an arbitrary tenant with `isLiveMode: true`, logging foreign comments under that tenant and calling `executeMetaAction()` with **that tenant's `metaAccessToken`**.
- **Remediation:** Remove the fallback query on line 301 completely; require an exact match on a validated, unique `igBusinessAccountId`.

#### `C-3` — Hardcoded Fallback `JWT_SECRET`
- **File / Line / Function:** `social-ai-moderator/backend/server.js:14, 42, 180, 196`
- **Vulnerable Code:**
  ```js
  const JWT_SECRET = process.env.JWT_SECRET || 'fallback_dev_secret_change_in_prod';
  ```
- **What Is Missing & Impact:** Missing fail-fast env enforcement. If `JWT_SECRET` is unset in deployment, any party knowing this publicly committed string can mint valid JWTs for arbitrary `userId`s and impersonate any tenant.
- **Remediation:** Throw/exit at startup if `process.env.JWT_SECRET` is absent or shorter than 32 bytes.

---

### High

#### `H-1` — Plaintext `metaAccessToken` Storage at Rest in MongoDB
- **File / Line / Function:** `social-ai-moderator/backend/models.js:27`, `social-ai-moderator/backend/server.js:225-227`
- **Vulnerable Code:**
  ```js
  metaAccessToken: { type: String, default: "" },
  ```
- **What Is Missing & Impact:** No encryption at rest or KMS envelope encryption. Database read access or backup exposure compromises all tenants' Instagram/Meta Graph API access tokens.
- **Remediation:** Encrypt with AES-256-GCM (random IV + auth tag + key version) using `TOKEN_ENCRYPTION_KEY` / KMS; decrypt only when executing Graph API calls.

#### `H-2` — Hardcoded Default `metaVerifyToken` & Reflected `hub.challenge` XSS
- **File / Line / Function:** `social-ai-moderator/backend/models.js:26`, `social-ai-moderator/backend/server.js:279-290` (`app.get('/api/webhook', ...)`)
- **Vulnerable Code:**
  ```js
  metaVerifyToken: { type: String, default: "comment2cart_secret_2026" },
  // ...
  if (mode === 'subscribe' && (brand || token === 'comment2cart_secret_2026')) {
    res.status(200).send(challenge);
  }
  ```
- **What Is Missing & Impact:** Static public verify token shared across all tenants, non-constant-time comparison, missing string type checks, and raw reflection of `challenge` with Express's default `Content-Type: text/html` (reflected XSS risk).
- **Remediation:** Generate cryptographically random per-tenant/app verify tokens via env/CSPRNG, compare with `crypto.timingSafeEqual`, validate `typeof` and format, and respond with `res.type('text/plain').send(...)`.

#### `H-3` — AI Prompt Injection & Missing Output Guardrails Before Live Meta Actions
- **File / Line / Function:** `social-ai-moderator/backend/server.js:51-122` (`processCommentWithAI`), `125-156` (`executeMetaAction`)
- **Vulnerable Code:**
  ```js
  const prompt = `
    You are an AI Social Media & Conversion Manager for "${brand.brandName}".
    Brand Voice: ${brand.brandVoice}
    General Policies / Knowledge Base: ${brand.knowledgeBase}
    Product Catalog:
    ${catalogText}
    Analyze this incoming comment on ${platform} from user "@${username}":
    "${commentText}"
  ```
- **What Is Missing & Impact:** No `systemInstruction` separation, no untrusted-data framing/delimiters, no input length limits, no `maxOutputTokens`/`safetySettings`, and no post-generation validation (URL allowlist, length cap, safety filter) before autonomously posting public replies, hiding comments, or sending private DMs.
- **Remediation:** Move rules into `systemInstruction`, wrap untrusted data in structured JSON/delimiters, validate all AI-generated URLs against saved product domains, add `maxOutputTokens` and error guards around `JSON.parse(response.text)`.

#### `H-4` — Missing Input Validation & NoSQL Operator Sanitization
- **File / Line / Function:** `social-ai-moderator/backend/server.js:161-165, 189-190, 215-229, 237-244, 280-284, 293-314`
- **Vulnerable Code:**
  ```js
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  // ...
  const igUserId = entry.id;
  let brand = await Brand.findOne({ igBusinessAccountId: igUserId, isLiveMode: true, userId: { $exists: true } });
  ```
- **What Is Missing & Impact:** Zero schema validation (`zod`/`joi`), no `mongoose.set('sanitizeFilter', true)`, no `typeof === 'string'` or `Array.isArray()` checks, no field length caps, and no URL scheme validation on `products[*].link`. Exposes MongoDB query-operator injection risk (especially in JSON bodies like `POST /api/webhook`), `TypeError`/500 crashes, and unbounded prompt-cost abuse.
- **Remediation:** Add strict `zod`/`joi` validation per route, enable `mongoose.set('sanitizeFilter', true)`, cap string/array sizes, and enforce `https://` URLs on product links.

#### `H-5` — Non-Unique `igBusinessAccountId` Enabling Webhook Hijacking
- **File / Line / Function:** `social-ai-moderator/backend/models.js:25`, `social-ai-moderator/backend/server.js:223, 300`
- **Vulnerable Code:**
  ```js
  igBusinessAccountId: { type: String, default: "" },
  ```
- **What Is Missing & Impact:** No unique sparse/partial index and no Meta OAuth ownership verification. One tenant can enter another tenant's Instagram Business Account ID and ambiguously intercept webhook routing.
- **Remediation:** Add a partial unique index for non-empty `igBusinessAccountId` strings and verify account ownership via Meta Graph API OAuth flow before activating Live Mode.

#### `H-6` — Legacy Brand Auto-Claiming / Ownership Hijack on Signup
- **File / Line / Function:** `social-ai-moderator/backend/server.js:172-176` (`app.post('/api/auth/signup', ...)`)
- **Vulnerable Code:**
  ```js
  const legacyBrand = await Brand.findOne({ userId: { $exists: false } });
  if (legacyBrand) {
    legacyBrand.userId = user._id;
    await legacyBrand.save();
  }
  ```
- **What Is Missing & Impact:** Any newly registered user claims an orphaned `Brand` document (potentially containing a real `metaAccessToken`, catalog, and policies). Also vulnerable to race conditions during concurrent signups.
- **Remediation:** Remove runtime migration logic from public signup; migrate legacy data through a one-time offline admin script.

---

### Medium

#### `M-1` — `metaAccessToken` in URL Query Parameters & Unencoded Graph API Path Interpolation
- **File / Line / Function:** `social-ai-moderator/backend/server.js:133, 136, 139, 143` (`executeMetaAction`)
- **Vulnerable Code:**
  ```js
  const res = await fetch(`${baseUrl}/${commentId}?hide=true&access_token=${accessToken}`, { method: 'POST' });
  ```
- **What Is Missing & Impact:** Secrets in query strings leak to proxy/APM/error logs. Missing `encodeURIComponent()` and format validation on `commentId` and `igUserId`/`targetId` risks Graph API path manipulation.
- **Remediation:** Use `Authorization: Bearer ${accessToken}` header and validate + `encodeURIComponent()` path segments.

#### `M-2` — `GET /api/brand` Leaks `metaVerifyToken` in Full and Last 6 Chars of `metaAccessToken`
- **File / Line / Function:** `social-ai-moderator/backend/server.js:208-211` (`app.get('/api/brand', ...)`)
- **Vulnerable Code:**
  ```js
  const safeBrand = brand.toObject();
  safeBrand.hasAccessToken = Boolean(brand.metaAccessToken);
  safeBrand.metaAccessToken = brand.metaAccessToken ? `••••••••${brand.metaAccessToken.slice(-6)}` : '';
  res.json(safeBrand);
  ```
- **What Is Missing & Impact:** Missing response field allowlist. Exposes `metaVerifyToken` verbatim to the client (unused by frontend) and reveals up to 6 trailing characters of `metaAccessToken` (full token if `<= 6` chars).
- **Remediation:** Explicitly pick safe response fields, omit `metaVerifyToken` entirely, and return `metaAccessToken: ''` alongside `hasAccessToken: true`.

#### `M-3` — Overly Permissive Wildcard CORS
- **File / Line / Function:** `social-ai-moderator/backend/server.js:18`
- **Vulnerable Code:**
  ```js
  app.use(cors());
  ```
- **What Is Missing & Impact:** Allows requests from `*` (any browser origin).
- **Remediation:** Configure an explicit origin allowlist from `process.env.ALLOWED_ORIGINS` and restrict allowed methods/headers.

#### `M-4` — JWT Stored in `localStorage` & Weak Token Lifecycle
- **File / Line / Function:** `social-ai-moderator/backend/server.js:42-44, 180, 196`, `social-ai-moderator/frontend/src/pages/AuthPage.jsx:32-33`, `social-ai-moderator/frontend/src/App.jsx:13-17, 43-49`
- **Vulnerable Code:**
  ```js
  const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '7d' });
  // ...
  const decoded = jwt.verify(token, JWT_SECRET);
  // Frontend:
  localStorage.setItem('c2c_token', data.token);
  ```
- **What Is Missing & Impact:** Any XSS or extension read steals a 7-day token. Missing explicit `algorithms`/`issuer`/`audience` options, no server-side revocation/logout endpoint, no refresh rotation, and no check that the user still exists in MongoDB.
- **Remediation:** Use `HttpOnly`, `Secure`, `SameSite=Lax` cookies (or short-lived access + revocable refresh tokens), pin `algorithms: ['HS256']`, verify user existence/token version.

#### `M-5` — Coarse Rate Limiting (Auth Brute-Force, AI Cost Abuse & Webhook Throttling)
- **File / Line / Function:** `social-ai-moderator/backend/server.js:21-26, 251-276, 292`
- **Vulnerable Code:**
  ```js
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: { error: 'Too many requests, please try again later.' }
  });
  app.use('/api/', apiLimiter);
  ```
- **What Is Missing & Impact:** Allows 200 login/signup attempts per 15 min per IP and up to 1,000 Gemini API calls per 15 min via `/api/bulk-simulate` (5 sequential LLM calls each). Also risks throttling legitimate Meta webhook bursts, and uses a non-distributed in-memory store.
- **Remediation:** Add dedicated strict auth limiter (e.g., 10 req/15 min), per-user AI limiter, exclude verified webhooks from tight IP caps (use queue + per-tenant quota instead), and use a shared store (e.g., Redis) when scaling horizontally.

#### `M-6` — Missing Global Error Handler & Unguarded Async Routes
- **File / Line / Function:** `social-ai-moderator/backend/server.js:204-232, 279-347`
- **Vulnerable Code:** Six routes (`GET/POST /api/brand`, `GET/POST /api/webhook`, `GET/DELETE /api/logs`) lack `try/catch`, and no 4-argument Express error middleware is registered.
- **What Is Missing & Impact:** In Express 5, unhandled rejections hit the default error handler, which leaks stack traces/file paths unless `NODE_ENV=production` is guaranteed. Caught routes swallow errors without server-side logging.
- **Remediation:** Add a centralized `(err, req, res, next)` JSON error handler returning safe messages + request IDs while logging structured details server-side.

#### `M-7` — CSV Formula Injection & Incomplete Escaping
- **File / Line / Function:** `social-ai-moderator/frontend/src/pages/ExecutionFeed.jsx:31-56` (`handleExportCSV`)
- **Vulnerable Code:**
  ```js
  const rows = leads.map((l) => [
    `"${l.username}"`,
    `"${l.platform}"`,
    `"${(l.commentText || '').replace(/"/g, '""')}"`,
    `"${l.matchedProduct || ''}"`,
    `"${(l.privateDM || '').replace(/"/g, '""')}"`,
    `"${new Date(l.createdAt).toLocaleString()}"`
  ]);
  ```
- **What Is Missing & Impact:** Untrusted fields starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are not neutralized (spreadsheet formula injection). Double quotes are not escaped in `username`, `platform`, or `matchedProduct`. `encodeURI` fails on `#` characters, and `brandName` is unsanitized in the download filename.
- **Remediation:** Apply a helper that escapes `"` as `""` and prefixes formula-trigger characters with `'`, generate downloads via `Blob` + `URL.createObjectURL`, and sanitize the filename.

#### `M-8` — Weak Password Policy, bcrypt CPU Surface & Email Enumeration
- **File / Line / Function:** `social-ai-moderator/backend/server.js:162-168` (`app.post('/api/auth/signup', ...)`)
- **Vulnerable Code:**
  ```js
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and 6+ char password required' });
  }
  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ error: 'Email already registered' });
  ```
- **What Is Missing & Impact:** Short minimum length (6 chars), no maximum length (up to 1MB sent to bcrypt), explicit signup email enumeration, and login timing difference when email is absent.
- **Remediation:** Enforce 8–128 char passwords (prefer breached-password checks and cost 12), use generic signup responses with email verification, and run dummy bcrypt compare on unknown-user logins.

---

### Low

#### `L-1` — Unbounded `GET /api/logs` Query & Missing LLM Operational Controls
- **File / Line / Function:** `social-ai-moderator/backend/server.js:76-104, 340`
- **Detail:** `CommentLog.find({ userId: req.userId }).sort({ createdAt: -1 })` has no `.limit()` or pagination, risking memory/response bloat as logs grow. Gemini calls lack `maxOutputTokens`, request timeouts, and selective fallback error checks (plus `commentLogSchema` has no `{ userId: 1, createdAt: -1 }` compound index).

#### `L-2` — Verbose Console Logging of External API Bodies & Error Objects
- **File / Line / Function:** `social-ai-moderator/backend/server.js:32, 129-154, 328`
- **Detail:** Logs raw Meta Graph API response bodies (`await res.text()`), IG/comment IDs, and raw `err` objects to stdout without secret redaction or structured logging.

#### `L-3` — Missing Frontend Security Headers & Plaintext HTTP API Fallback
- **File / Line / Function:** `social-ai-moderator/frontend/vercel.json:1-6`, `social-ai-moderator/frontend/src/App.jsx:10`
- **Detail:** `vercel.json` sets no `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, or `HSTS` headers. `App.jsx` falls back to `'http://localhost:5000/api'` if `VITE_API_URL` is omitted during production build.

#### `L-4` — `.gitignore` Placement/Completeness & Missing `.env.example`
- **File / Line / Function:** `social-ai-moderator/.gitignore:1-5`
- **Detail:** `.gitignore` is nested inside `social-ai-moderator/` instead of repo root and omits `.env.*`, `*.pem`, `*.key`, `*.log`, and `.DS_Store`. No `.env.example` documents required env vars.

#### `L-5` — Frontend Resilience & Token-Clearing Gaps
- **File / Line / Function:** `App.jsx:14-17, 51-72`, `AuthPage.jsx:29`, `BrandBrain.jsx:153-164`, `ExecutionFeed.jsx:58-63`, `Sandbox.jsx:26-57`
- **Detail:** Unprotected `JSON.parse(localStorage.getItem('c2c_user'))`; missing `try/catch` and non-401 `res.ok` checks; optimistic log deletion on `DELETE /api/logs` failure; missing `401` auto-logout outside `App.jsx`; no way to revoke/clear `metaAccessToken` in UI; no React Error Boundary.

#### `L-6` — Package, Startup & Operational Hygiene
- **File / Line / Function:** `social-ai-moderator/backend/package.json:5-8`, `social-ai-moderator/frontend/package.json:13`, `social-ai-moderator/backend/server.js:13, 30-32, 349-350`
- **Detail:** Backend `package.json` specifies `"main": "index.js"` (missing file) and no `"start"` script; `lucide-react` is unused; no automated tests or CI workflows; `mongoose.connect()` failure does not exit process; no `SIGTERM`/`SIGINT` graceful shutdown or `/health` endpoint; `app.set('trust proxy', 1)` should match exact proxy topology.

#### `L-7` — Missing Webhook Idempotency / Deduplication
- **File / Line / Function:** `social-ai-moderator/backend/models.js:48-60`, `social-ai-moderator/backend/server.js:308-326`
- **Detail:** Incoming `commentId` is not persisted or indexed in `CommentLog`, allowing duplicate AI runs, replies, and DMs when Meta retries webhook deliveries.

---

## Recommended Remediation Order

1. **Immediate (Blockers Before Live Mode):**
   - Implement `X-Hub-Signature-256` HMAC-SHA256 verification with `rawBody` and `crypto.timingSafeEqual` (`C-1`).
   - Delete the cross-tenant fallback query in `POST /api/webhook` (`C-2`) and add a unique partial index on `igBusinessAccountId` (`H-5`).
   - Remove the hardcoded `JWT_SECRET` fallback and fail fast on startup (`C-3`).
   - Remove the hardcoded `metaVerifyToken` fallback and set `Content-Type: text/plain` on `hub.challenge` (`H-2`).
   - Remove legacy brand auto-claiming from `/api/auth/signup` (`H-6`).
2. **Short-Term (Hardening Sprint):**
   - Encrypt `metaAccessToken` at rest (`H-1`), move it to `Authorization: Bearer` headers (`M-1`), and remove `metaVerifyToken` + last-6 token chars from `GET /api/brand` (`M-2`).
   - Add `zod`/`joi` validation on all routes and enable `mongoose.set('sanitizeFilter', true)` (`H-4`).
   - Separate `systemInstruction` from untrusted comment data and add output URL/length guardrails (`H-3`).
   - Lock down CORS allowlist (`M-3`), split rate limiters (`M-5`), add global JSON error handler (`M-6`), and neutralize CSV formula injection (`M-7`).
3. **Follow-Up (Production Maturity):**
   - Transition JWT storage from `localStorage` to `HttpOnly` cookies with revocation/refresh flow (`M-4`) and tighten password policy/enumeration (`M-8`).
   - Paginate logs, configure Gemini timeouts/`maxOutputTokens`, add structured redacted logging, add webhook deduplication, add Vercel headers, fix `.gitignore`/`.env.example`, and add automated tests (`L-1` through `L-7`).

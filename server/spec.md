# Server module spec

This module is the Bun-based HTTP server for ChessBuddy.

It has three responsibilities:

1. Serve the built React SPA (`react/dist`) and other static assets.
2. Expose backend endpoints under `/srv/*` used by the client for persistence/auth.
3. Provide a small server-side rendered (SSR) area under `/ssr/*` that supports Google Sign-In.

> Unit tests are intentionally out of scope for this document.

---

## Tech stack

- Runtime: **Bun** (`Bun.serve`)
- Language: **TypeScript** (ES modules)
- Persistence: **Google Cloud Firestore** via `@google-cloud/firestore`
- Auth: **Google Identity** (ID token verification) via `google-auth-library`
- Frontend build output served by this server: `../react/dist`

---

## Entry point

- `serve.ts`

`serve.ts` starts the HTTP server, initializes SSR routes via `initSSR()`, and then routes requests by pathname.

### Port

- `PORT` environment variable (string)
- Defaults to `8080`

---

## Request routing

All routing is done in `serve.ts` based on `new URL(req.url).pathname`.

### 1) Health

- `GET /health` → `200 OK` with body `OK`

Used by Cloud Run health checks.

### 2) SSR routes

Paths:

- Any path that starts with `/ssr/` is handled by SSR routing.

Behavior:

1. Static SSR assets are served from `server/src/ssr/*` for requests under `/ssr/` **except** requests ending in `.htm`.
2. `.htm` (and other non-static SSR routes) are handled by `handleSSR(req)`.

SSR is initialized at startup:

- `await initSSR()` scans `server/src/ssr/*.ts` and registers them as pages.

#### SSR module contract (`server/src/ssr/*.ts`)

For each `*.ts` file in `server/src/ssr`:

- If the module exports a **default** function, it is treated as a page generator:
  - Signature (conceptual): `(req: Request, user: GoogleUserInfo) => Promise<{ title: string; body: string }>`
  - The server wraps the result in a minimal HTML template.
  - The page is protected by auth (see below).

- Else if the module exports `handler`, it is registered directly:
  - Signature: `(req: Request) => Promise<Response>`
  - Not wrapped and not automatically authenticated.

#### SSR authentication

Default-export SSR pages are wrapped in `withAuth()`:

- If no authenticated user is present, the server responds with a simple "Sign In" HTML page that renders a Google Sign-In button.
- Upon sign-in, the browser posts the Google ID token to `/srv/login`.
- On success, the server sets an `auth_token` cookie and reloads the page.

---

### 3) Backend endpoints (`/srv/*`)

All backend endpoints are registered in `server/src/endpoints.ts` and are dispatched by `endpoints(req, pathname)`.

Currently implemented:

#### `POST /srv/login`

Purpose:

- Verify a Google ID token.
- Store it in a cookie for subsequent SSR requests.

Request body:

- JSON: `{ "token": "<google_id_token>" }`

Response:

- `200 Logged in`
- Sets cookie:
  - `auth_token=<token>; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600`

Errors:

- `401 Login failed` if token is invalid or request is malformed.

Notes / security considerations:

- This is a minimal implementation. In production you typically exchange the ID token for your own session cookie (server-signed), enforce HTTPS, and set `Secure` on cookies.

#### `POST /srv/connect`

Purpose:

- Accept client payload and persist it to Firestore.

Authentication:

- Requires `Authorization: Bearer <google_id_token>`.
- Verifies the ID token and uses the token’s email as the partition key.
- Optional additional defense:
  - If header `x-forwarded-email` is present, it must match the token email (otherwise `403 Email mismatch`).

Request body:

- JSON payload matching the shared type `REQU` from `core/service/connect.service`.

Response:

- JSON payload matching `RESP` from `core/service/connect.service`.

Errors:

- `401 Missing Bearer token` if no auth header.
- `403 Email mismatch` if `x-forwarded-email` does not match.
- `400 Invalid JSON or token` on JSON parse or token verification errors.

---

### 4) Static SPA (React)

Paths:

- `/` and `/index.html` → serves `../react/dist/index.html`

Static asset directories:

- `/assets/*` → `../assets/*`
- `/png/*` → `../public/png/*`
- `/mp3/*` → `../public/mp3/*`
- `/mp4/*` → `../public/mp4/*`
- `/bots/*` → `../public/bots/*`

Specific files:

- `/manifest.json` → `../public/manifest.json`
- `/openings.js` → `../public/openings.js`
- `/service-worker.js` → `../react/dist/service-worker.js` (served with `Cache-Control: no-cache`)
- `/wc.html` → `../wc/dist/index.html`

SPA fallback:

- Any other path not matched earlier returns `../react/dist/index.html`.

---

## Auth implementation

File: `server/src/googleAuth.ts`

### Environment

- `GOOGLE_CLIENT_ID`
  - Used as the `audience` when verifying Google ID tokens.
  - Defaults to a hard-coded client ID if not provided.

### Verification

- `verifyGoogleIdToken(idToken)`
  - Uses `google-auth-library` `OAuth2Client.verifyIdToken()`.
  - Extracts at least `email` from the token payload.

### SSR cookie auth

- `getAuthenticatedUser(req)`
  - Reads the `Cookie` header.
  - Looks for `auth_token`.
  - Verifies the token and returns `{ email, name?, subject? }`.

---

## Firestore persistence

File: `server/src/datastore.ts`

- Firestore client is created with:
  - `databaseId: 'chessbuddy'`
- Collection used:
  - `chessbuddy`

### Data model

For each user email (document id: `<email>`):

1. General info is stored at:

- `chessbuddy/<email>`
  - `{ device, humans, bots }`

2. Games are stored in a subcollection document:

- `chessbuddy/<email>/data/games`
  - `{ games: [...] }`

### Save behavior (`saveData(email, data)`)

- Writes general info (`device`, `humans`, `bots`) to the user document.
- Reads existing games from `.../data/games` (if any).
- Merges by `game.id` (adds only games with new ids).
- Writes merged array back to `.../data/games`.
- Returns `{ stored, games }`.

### Read behavior (`readData(email)`)

- Reads general info from `chessbuddy/<email>`.
- Reads games from `chessbuddy/<email>/data/games`.
- Returns a `REQU`-shaped object.

---

## Configuration files

- `server/.env`
  - Stores `GOOGLE_CLIENT_ID=...`

---

## Local development

From `server/`:

- Start with inspector:
  - `bun run dev`

The server expects the frontend build output to exist at `../react/dist/index.html` for `/` and SPA fallback.

---

## Deployment notes (Cloud Run)

- The server exposes `GET /health`.
- Ensure the container sets `PORT`.
- Ensure the runtime has Google credentials to access Firestore (typically via Cloud Run service account + application default credentials).

---

## Known limitations / TODOs

- `/srv/login` stores the raw Google ID token in an `HttpOnly` cookie; a production setup should use a server-side session and set `Secure` on cookies.
- CORS behavior is not centrally configured; `/srv/connect` only special-cases one error message.
- SSR static serving under `/ssr/` is intentionally limited and does not serve `.htm` as static.

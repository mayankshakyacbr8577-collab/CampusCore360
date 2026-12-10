# CampusCore360 — Deployment Guide (Render)

Deployment preparation for the MERN stack + Python AI service. This guide
covers MongoDB Atlas, the Express backend, the FastAPI AI service, and the
React static frontend.

> **Secrets:** never commit `.env` files. All example files contain
> placeholders only. Rotate any credential that was ever exposed
> (JWT_SECRET, AI_INTERNAL_SECRET, SMTP app password, Atlas DB password).

---

## Architecture

```
React SPA (Render Static Site)
   │  HTTPS, VITE_API_URL baked in at build time
   ▼
Express Backend (Render Web Service)  ──JWT/RBAC──►  MongoDB Atlas
   │  X-AI-Internal-Key (shared secret)
   ▼
FastAPI AI Service (Render Web Service)  ──►  Gemini API
```

The browser only ever talks to the Backend. The AI service is reachable
only via the backend's shared-secret header — keep it private if possible,
but the `X-AI-Internal-Key` check already rejects all unauthenticated calls.

---

## 1. MongoDB Atlas

1. Create a free/shared cluster and a database user.
2. Network Access → add `0.0.0.0/0` (Render IPs are dynamic) or configure
   IP allowlisting if your plan supports it.
3. Connection string (choose "Connect your application", Node.js driver):

   ```
   mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/campuscore360?retryWrites=true&w=majority
   ```

   - **URL-encode special characters in the password** — `@` → `%40`,
     `:` → `%3A`, `#` → `%23`, `/` → `%2F`, `?` → `%3F`, `%` → `%25`.
   - Include the database name (`/campuscore360`) before the `?`.
4. Create the database user password WITHOUT characters that are painful to
   encode, or generate one in Atlas and copy the encoded form carefully.

The backend connects with `mongoose.connect(process.env.MONGO_URI)` —
replica-set transactions are auto-detected and used where supported
(Atlas supports them).

---

## 2. Backend (Render Web Service)

**Root directory:** `Backend`

| Setting | Value |
|---|---|
| Runtime | Node |
| Build command | `npm install` |
| Start command | `npm start` (runs `node server.js`) |
| Health check path | `/` |

**Environment variables** (Render → Environment):

| Variable | Value |
|---|---|
| `NODE_VERSION` | `22` (any Node ≥ 20 works; 22 LTS recommended) |
| `PORT` | leave unset — Render injects it; `server.js` already uses `process.env.PORT` |
| `MONGO_URI` | Atlas URI from §1 |
| `JWT_SECRET` | **new** long random secret, e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` — do NOT reuse the dev value |
| `CORS_ORIGINS` | deployed frontend URL, e.g. `https://campuscore360-web.onrender.com` (comma-separate multiple) |
| `FRONTEND_URL` | same frontend URL — used for password-reset email links |
| `AI_SERVICE_URL` | deployed AI service URL, e.g. `https://campuscore360-ai.onrender.com` (no trailing slash needed) |
| `AI_INTERNAL_SECRET` | **new** long random secret — must EXACTLY match the AI service's value |
| `AI_TIMEOUT_MS` | `30000` (optional) |
| `UPLOAD_DIR` | `/var/data/uploads` (requires the persistent disk below) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | production SMTP (Gmail app password or other provider). If unset, reset links are printed to logs — fine for a private demo, not for real users |

**Persistent disk (required for avatars + uploaded PDFs):**

- Render → Disks → Add Disk, mount path `/var/data`, pick a size (1 GB free tier minimum is fine to start).
- Then set `UPLOAD_DIR=/var/data/uploads`.
- Avatars are served from `<UPLOAD_DIR>/avatars` and stored PDFs live
  directly in `<UPLOAD_DIR>`; Knowledge Hub artifacts are NOT here — they
  live in the AI service (see §3).

**First admin account (fresh database):**

There is no public admin-registration endpoint. After the backend is up and
`MONGO_URI` points at the new Atlas DB, run locally (or via Render Shell):

```bash
cd Backend
node scripts/create-admin.js
```

It prompts for name, email and password (password entry is hidden), refuses
to run if an admin already exists, stores only a bcrypt hash, and sets
`mustChangePassword=true` so the first login forces a password change via
the existing `PUT /api/auth/change-password` flow.

---

## 3. AI Service (Render Web Service, Python)

**Root directory:** `AI-Service`

| Setting | Value |
|---|---|
| Runtime | Python |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |

Render injects `PORT`; `config.py` also honors it (falls back to
`AI_SERVICE_PORT`/`8000` locally).

**Environment variables:**

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | real Gemini API key (server-side only) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` (or your chosen model) |
| `AI_INTERNAL_SECRET` | **same value** as Backend `AI_INTERNAL_SECRET` |
| `AI_UPLOAD_DIR` | `/var/data/uploads` (with persistent disk below) |
| `CORS_ORIGINS` | optional — browsers never call this service directly; defaults are fine |

**Persistent disk (required for Knowledge Hub RAG artifacts):**

- Add a Render disk mounted at `/var/data`.
- Set `AI_UPLOAD_DIR=/var/data/uploads` — extracted pages, chunks and
  embeddings persist under `/var/data/uploads/docs/`.
- Without a disk, the ephemeral filesystem loses all RAG data on every
  deploy/restart.

**Verify after deploy:**

```bash
curl https://<ai-service>.onrender.com/health
# {"status":"ok","service":"campuscore360-ai","gemini_configured":true}
```

Direct `/api/ai/chat` calls without `X-AI-Internal-Key` return 401 (fail-closed).

---

## 4. Frontend (Render Static Site)

**Root directory:** `Frontend`

| Setting | Value |
|---|---|
| Build command | `npm install && npm run build` |
| Publish directory | `dist` |
| Node version | set `NODE_VERSION=22` env var on the static site if needed |

**Environment variables (build-time — Vite inlines `VITE_*`):**

| Variable | Value |
|---|---|
| `VITE_API_URL` | deployed backend URL, e.g. `https://campuscore360-api.onrender.com` (no trailing slash, no `/api`) |

**SPA rewrite (REQUIRED):** React Router uses BrowserRouter — every client
route (`/login`, `/dashboard`, …) must fall back to `index.html`.

Render Static Site → Settings → Redirects/Rewrites → add:

```
Source: /*
Destination: /index.html
Action: Rewrite
```

**CORS:** add the static site's URL to Backend `CORS_ORIGINS` /
`FRONTEND_URL` (Render auto-assigns `https://<service>.onrender.com`).

---

## 5. Post-deployment checklist

- [ ] `GET https://<backend>/` returns the running message.
- [ ] `GET https://<backend>/api/ai/health` (with a logged-in JWT) reports `aiService: "connected"` and `geminiConfigured: true`.
- [ ] Frontend loads; login page reaches the backend (check browser devtools — API calls go to `VITE_API_URL`, not localhost).
- [ ] Admin login works; first login forces a password change.
- [ ] Avatar upload displays in the topbar (proves `UPLOAD_DIR` disk works).
- [ ] Upload a small PDF in Knowledge Hub → status reaches `ready` (proves backend→AI service + `AI_UPLOAD_DIR` disk).
- [ ] `forgot-password` email arrives (proves SMTP + `FRONTEND_URL`).
- [ ] Direct `curl https://<ai-service>/api/ai/chat` → 401.
- [ ] Unlisted origin browser call → blocked by CORS.

---

## Local development (unchanged)

- Backend: `cd Backend && npm install && npm run dev` → `http://localhost:5000`
- Frontend: `cd Frontend && npm install && npm run dev` → `http://localhost:5173` (API falls back to `localhost:5000` when `VITE_API_URL` is unset)
- AI service: `cd AI-Service && pip install -r requirements.txt` then `uvicorn app.main:app --reload --port 8000`
- Admin bootstrap: `cd Backend && node scripts/create-admin.js`

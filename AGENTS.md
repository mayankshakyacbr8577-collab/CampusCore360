# CampusCore360 – Agent Guide & Source of Truth

**Last Updated:** December 4, 2026
**Project:** CampusCore360 – Intelligent Campus ERP (MERN major project)

This file is the single source of truth for development sessions. Update it after every completed module.

---

## 1. Project Overview

CampusCore360 is a web-based Campus ERP for managing the complete student and academic lifecycle: authentication, dashboard, students, faculty, academics, courses, attendance, examinations, results, reports, settings, and (later) AI features.

- **SRS:** `CampusCore360_SRS.docx`
- **Frontend checklist:** `FRONTEND_CHECKLIST.md` (UI checklist only — does NOT mean API integration is done)
- **Roadmap doc:** `FUTURE_WORK_PLAN.md`

## 2. Project Architecture

```
CampusCore360/
├── Frontend/          # React + Vite SPA
├── Backend/           # Express + MongoDB REST API
├── CampusCore360_SRS.docx
├── FRONTEND_CHECKLIST.md
├── FUTURE_WORK_PLAN.md
└── AGENTS.md          # this file
```

- Frontend talks to backend over REST at `http://localhost:5000/api/*`
- JWT Bearer token auth; token stored in `localStorage` under key `token`
- MongoDB database name: `campuscore360` (local `mongodb://127.0.0.1:27017`)

## 3. Technology Stack

| Layer    | Tech |
|----------|------|
| Frontend | React, Vite, React Router, plain CSS (no UI library) |
| Backend  | Node.js, Express 5, Mongoose 9 |
| Database | MongoDB |
| Auth     | JWT (jsonwebtoken), bcryptjs |

## 4. Folder Structure

### Backend
```
Backend/
├── server.js               # Express app, mounts ALL module routes
├── config/db.js            # mongoose connect (connectDB)
├── middleware/auth.js      # protect + authorize(...roles) + optionalProtect
├── middleware/errorHandler.js  # registered LAST in server.js
├── models/                 # 12 Mongoose models (see §7)
├── controllers/            # 11 controllers (auth, student, faculty, academics, course, attendance, examination, result, reports, dashboard, settings)
├── routes/                 # authRoutes.js, studentRoutes.js, dashboard.js, settings.js + one file per module
├── services/ validators/  # EMPTY – reserved
├── utils/roleAccess.js    # RBAC helpers: getLinkedStudent/getLinkedFaculty/getFacultyCourseIds/facultyOwnsCourse/linkUserByEmail
├── seed-rbac-test.js      # RBAC test seed (test users rbac.*@test.com / Test@123)
└── .env                    # PORT, MONGO_URI, JWT_SECRET (never commit)
```

### Frontend
```
Frontend/src/
├── main.jsx, App.jsx       # Routes; / → /login; ERPLayout wraps all ERP pages
├── App.css, index.css      # Global + ERP styles
├── components/
│   ├── layout/ERPLayout.jsx    # Sidebar + topbar shell; menu filtered by user.role
│   ├── ProtectedRoute.jsx      # Auth guard for ERP routes
│   └── RoleRoute.jsx           # Auth + optional role restriction (roles prop)
├── context/AuthContext.jsx     # Session state, login/logout, updateUser
├── pages/
│   ├── Login.jsx           # Login page (API-wired, indigo/gold theme)
│   ├── Dashboard.jsx       # Staff dashboard (API-wired); students get StudentDashboard
│   ├── student/            # Student portal: StudentDashboard.jsx, MyAttendance.jsx, MyResults.jsx (+ student.css)
│   ├── ModulePage.jsx      # Unused generic placeholder
│   ├── students/students.jsx (+ .css)
│   ├── faculty/faculty.jsx (+ .css)
│   ├── academics/academics.jsx (+ .css)
│   ├── courses/courses.jsx (+ .css)
│   ├── attendance/attendance.jsx (+ .css)
│   ├── examinations/examinations.jsx (+ .css)
│   ├── reports/reports.jsx (+ .css)
│   └── settings/settings.jsx (+ .css)
└── services/               # 10 axios wrappers — one per module + auth + dashboard + settings
```

## 5. Current Frontend Status

**UI: 100% built. ALL modules API-wired. Audited 2026-12-04.**

- Every ERP page consumes real backend data via axios services in `Frontend/src/services/` (auth, student, faculty, academics, course, attendance, examination, result, report, dashboard, settings).
- ✅ `Login.jsx` calls real `/api/auth/login` with server error messages + loading state (navy/royal theme).
- ✅ `services/authService.js` + `context/AuthContext.jsx` (session validation via `/me`, `updateUser`) + `components/ProtectedRoute.jsx` + `components/RoleRoute.jsx` wired in `App.jsx`.
- ✅ `ERPLayout.jsx`: role-filtered sidebar (dark navy, collapse + tooltips), sticky topbar (search, notifications, profile dropdown → Settings/Logout), mobile overlay.
- ✅ Dashboard: staff variant (`/api/dashboard/stats`) + student variant (`/api/dashboard/student` personal stats).
- ✅ Student portal: `pages/student/` — StudentDashboard, MyAttendance (`/api/attendance/me`), MyResults (`/api/results/me`).
- ✅ Settings page: profile, system (admin-only tab), preferences, password — all API-wired.
- ✅ Role-based UI: `RoleRoute` guards, sidebar menu filtered by `user.role`, CRUD pages hide Add/Edit/Delete for non-admin, faculty course dropdowns filtered to assigned courses, Reports hides Student tab + CSV for faculty.
- All pages have loading/error states; no module page relies on dummy data.

### Known frontend gaps (audit-verified)
- Topbar search input is decorative (no handler/backend search endpoint).
- Notification bell shows a static "no notifications" alert — no real notification system.
- No reusable component library (Button/Modal/Table are duplicated per page).
- No pagination on any list; CSV export only (no PDF); no chart library (CSS conic chart only).
- No avatar upload UI; 2FA is a stored preference flag only.
- Student "Courses" page shows full catalog, not enrollment-scoped (Student.course is free-text, not a Course ref).

## 6. Current Backend Status

**~90% functional — all 11 modules implemented; RBAC verified live 2026-12-04.**

- `server.js` mounts ALL routes: `/api/auth`, `/api/students`, `/api/faculty`, `/api/academics`, `/api/courses`, `/api/attendance`, `/api/examinations`, `/api/results`, `/api/reports`, `/api/dashboard`, `/api/settings`, `/api/test`.
- `middleware/auth.js`: `protect` (JWT verify + user lookup + isActive), `authorize(...roles)`, `optionalProtect` all work.
- `middleware/errorHandler.js` is registered as the last middleware in `server.js` — errors return consistent `{success:false, message}` JSON.
- New in Settings module: `PUT /api/settings/password` (bcrypt verify), `PUT /api/settings/system` admin-only via `authorize('admin')`.
- ✅ **RBAC COMPLETE (2026-12-04)** — `authorize()` now enforced on ALL module routes; `utils/roleAccess.js` resolves User→Student/Faculty links (`userId` ref primary, email fallback + lazy migration) and faculty course scope (`Course.faculty` ref).

### RBAC permission summary (enforced server-side)
- **admin**: full CRUD everywhere + all reports + CSV + system settings.
- **faculty**: read students/faculty/academics/courses; write ONLY within assigned courses (`Course.faculty` = linked Faculty doc) — attendance mark/update/delete, exam create/update/delete, result entry/update/delete, attendance+exam reports (auto-scoped to own courses). `/api/reports/students` is admin-only.
- **student**: own data only — `GET /api/students/me`, `/api/attendance/me`, `/api/results/me`, `/api/dashboard/student`; `/api/attendance/student/:id` and `/api/results/student/:id` reject other students' IDs (403); all staff endpoints 403; academics/courses/exams read-only.

### Known backend issues
- Inconsistent response shapes: studentController uses `{students}` / `{student}`; other controllers use `{data}` / `{count}`.
- `services/`, `validators/` folders are empty.
- JWT_SECRET in `.env` is a weak placeholder — fine for dev, must change for deployment.
- CORS allows all origins — acceptable for dev.
- SRS "Management" role not implemented (User.role enum: admin|faculty|student only).
- Students can `GET /api/examinations` and see ALL institution exams (read-only catalog; no per-course scoping for students).
- No audit/activity log collection — dashboard "recent activity" is derived from `createdAt` only; updates/deletes/auth actions are NOT traced (FR-10 partial).
- No express-validator/validation middleware — controllers do ad-hoc checks; `validators/` folder empty.
- `services/` folder empty — business logic lives in controllers.

## 6a. AI Features Status (SRS §13)

**Phase 1 done (2026-12-04) — see §6c. Gemini/context wiring pending (Phase 2).**

| SRS AI feature | Status |
|---|---|
| Campus AI Assistant (§13.1) | **IMPLEMENTED & LIVE-VERIFIED** — real Gemini answers via secure proxy for all 3 roles (multi-turn works); ERP-data context still pending (Phase 3) |
| PDF/Document RAG — FAISS + embeddings + Gemini (§13.2) | NOT STARTED (skeleton stubs only) |
| AI Resume Analyzer (§13.3) | NOT STARTED |
| AI Insights / trend explanations (§13.4) | NOT STARTED |

SRS requires: separate Python AI service, server-side API keys only, permission-checked context retrieval. Planned for after core ERP stabilization.

## 6c. Campus AI — Phases 1–2C COMPLETE & LIVE-VERIFIED (2026-12-04 checkpoint)

**Status: REAL Gemini answers working end-to-end for all 3 roles. Architecture: React → Node `/api/ai/*` (JWT + server-side UserContext) → Python FastAPI (shared-secret `X-AI-Internal-Key`) → Gemini `gemini-3.5-flash-lite`. Live ERP database context is NOT implemented yet — AI answers are general/knowledge-based and explicitly forbidden from inventing records.**

### Frontend (`Frontend/src/`)
- `services/aiService.js` — axios wrapper: `sendChatMessage()` → `POST /api/ai/chat`, `getAIHealth()` → `GET /api/ai/health` (JWT forwarded).
- `components/ai/` — modular chat system:
  - `CampusAIChat.jsx` — reusable chat panel: messages, typing indicator, error bubbles, role-aware welcome + suggested prompt chips, clear-conversation.
  - `CampusAIWidget.jsx` — floating action button (bottom-right, gradient, open/close animation) + slide-up panel; mounted once in `ERPLayout` on every ERP page.
  - `ChatMessage.jsx`, `ChatInput.jsx`, `SuggestedPrompts.jsx`, `icons.jsx` (inline SVG — project has no icon library), `ai.css`.
- `pages/ai/AIAssistant.jsx` — full-page chat at route `/ai-assistant` (all roles).
- `ERPLayout.jsx` — "Campus AI" sidebar item (all roles) + floating widget.
- `Dashboard.jsx` + `student/StudentDashboard.jsx` — gradient "Campus AI" promo card → `/ai-assistant`.

### Backend (`Backend/`)
- `routes/ai.js` mounted at `/api/ai` — `router.use(protect)` so JWT is mandatory (verified: no token → 401).
- **Phase 2A proxy (verified live):** `POST /chat` builds `UserContext` server-side via `roleAccess` helpers (student→linked Student._id, faculty→linked Faculty._id + `allowed_course_ids`, admin→unscoped), sanitizes history (last 20 msgs, 4k chars), forwards ONLY `{message, history, user_context}` to `AI_SERVICE_URL` (env, default `http://localhost:8000`) with `AI_TIMEOUT_MS` (default 30s). Client-sent `role`/`user_context`/IDs are ignored. Timeout→502, unreachable→502, upstream non-OK→502 passthrough (422→400). `GET /health` proxies Python `/health` (5s timeout) reporting `connected|unreachable|unavailable` + `geminiConfigured`.
- Verified: 401 unauth; student/faculty/admin all proxy correctly; AI-down → clean 502s; malicious body fields cannot override identity.
- **Phase 2B service auth (verified live):** shared secret `AI_INTERNAL_SECRET` (random hex, in `Backend/.env` + `AI-Service/.env` only — never frontend). Node sends `X-AI-Internal-Key` header on `/chat`; Python `verify_internal_key` dependency rejects missing/wrong secret with **401** (constant-time `hmac.compare_digest`, fail-closed if unconfigured). `/health` stays open for monitoring (no secrets exposed). Direct Python `/chat` without secret → 401 verified; via Node → reaches handler. `ChatRequest.history` capped at 20 messages; message ≤2000 chars.

### AI-Service/ (new — Python FastAPI skeleton, NOT yet runnable end-to-end)
```
AI-Service/
├── app/
│   ├── main.py               # FastAPI app, CORS, /health, mounts chat router
│   ├── routes/chat.py        # POST /api/ai/chat → 501 stub (Phase 2)
│   ├── services/gemini_service.py  # Gemini client wrapper (stub)
│   ├── rag/retriever.py      # FAISS/document RAG retriever (stub)
│   ├── models/schemas.py     # ChatRequest/ChatResponse/UserContext (role-scoped)
│   └── utils/config.py       # env settings (GEMINI_API_KEY server-side only)
├── requirements.txt          # fastapi/uvicorn/pydantic/dotenv (+ Phase-2 deps commented)
├── .env.example              # GEMINI_API_KEY placeholder — real .env gitignored
└── .gitignore
```
Security design: React → Node `/api/ai/*` (JWT + RBAC) → Python service receives a backend-resolved `UserContext` (role, student_id, allowed_course_ids) — never raw client role claims; Gemini key stays in AI-Service/.env only.

### Phase 4 — AI Document Intelligence (RAG)

**Phase 4A DONE (2026-12-04): secure document upload & storage — live-verified.**

- `Backend/models/Document.js` — fileName (server UUID), originalName, mimeType, sizeBytes, storagePath (internal only), status(processing|ready|failed), error, visibility(institution|staff|private), uploadedBy→User, pageCount/chunkCount (filled by 4B indexing), timestamps.
- `Backend/controllers/documentController.js` + `routes/documents.js` mounted at `/api/documents` (all behind `protect`):
  - `POST /` — `authorize('admin','faculty')` + multer diskStorage → `Backend/uploads/` (gitignored); mimetype check + `%PDF-` magic-byte verification; 10MB cap (413); UUID filenames; invalid files unlinked on failure.
  - `GET /` — role-filtered: admin=all, faculty=institution+staff+own, student=institution only.
  - `GET /:id` — metadata, visibility-checked (404 if not visible).
  - `GET /:id/file` — authenticated PDF stream, `path.basename` traversal guard, `nosniff`.
  - `DELETE /:id` — uploader or admin only; removes file + doc.
- Visibility rules: `institution`=all roles, `staff`=admin+faculty, `private`=uploader+admin. `storagePath` never exposed in API responses.
- **Dep decision (verified live):** `faiss-cpu` AND `pymupdf` install but their native DLLs are **blocked by Windows Application Control** on this machine → Phase 4B will use **NumPy cosine similarity** (vector store) + **pypdf** (pure-Python PDF extraction) + **Gemini embeddings** (`gemini-embedding-001`, existing key — no local models). `sentence-transformers` excluded. Installed in `.venv`: numpy 2.4.6, pypdf 7.2.0; `requirements.txt` updated.
- New Node dep: `multer@2.0.2`.
- Verified: valid PDF upload 201; fake-PDF 400; wrong-mimetype rejected; 11MB → clean 413; student upload 403; student sees 0 staff/private docs; faculty file 200 PDF; no-token 401; cross-user delete 403; owner/admin delete removes file+doc; AI chat regression passes.

**Phase 4B1 DONE (2026-12-04): PDF text extraction pipeline — live-verified.**

- `AI-Service/app/rag/extractor.py` — pypdf page-by-page extraction preserving 1-based page numbers; statuses `extracted|empty|scanned|failed`; handles 0-page PDFs, image-only PDFs (no OCR — honest `scanned`), encrypted PDFs (empty-password attempt then fail), corrupt PDFs, >500 pages, >2M chars.
- `AI-Service/app/rag/store.py` — persists `AI-Service/data/uploads/docs/{document_id}/{meta,pages}.json`; `document_id` regex-validated against path traversal; meta carries `visibility`+`owner_id` for later scope enforcement; `update_meta`/`delete_document` helpers ready for 4B2/4D.
- `AI-Service/app/routes/documents.py` — `POST /api/ai/documents/process` (shared-secret only): accepts `{document_id, filename, visibility, owner_id, pdf_base64}` → extracts → stores → returns status/page_count/char_count.
- `AI-Service/app/utils/internal_auth.py` — `verify_internal_key` moved here from `chat.py` (shared by chat + documents routers; fail-closed constant-time).
- `Backend/services/documentProcessor.js` — reads stored PDF → base64 → Python `/documents/process` → updates Document: extraction success stays `processing` (awaiting 4B2 indexing per lifecycle), empty/scanned/corrupt → `failed` + safe error, transport errors stay `processing` (retryable). Fire-and-forget from upload — never blocks response.
- `documentController.js` — upload now creates status `processing` (was `ready`); `ready` reserved for fully-indexed docs.
- Verified live: valid 3-page PDF → `processing` + pageCount 3 + pages.json with correct per-page text; empty → `failed`; blank/image-only → `failed` (scanned msg); corrupt → rejected at upload (magic bytes); direct Python call → 401; chat regression OK.
- Ops note: a stale uvicorn multiprocessing child held port 8000 after shell kills — killed PID 26680 to free it.

**Phase 4B2 DONE (2026-12-04): RAG retrieval pipeline — live-verified.**

- `app/rag/chunker.py` — 800-char chunks / 100 overlap on whitespace boundaries, per-page provenance, 2000-chunk cap.
- `app/rag/embedder.py` — Gemini `gemini-embedding-001` via existing key (`GEMINI_EMBEDDING_MODEL` override), batches of 100.
- `app/rag/retriever.py` — NumPy cosine (L2-normalized dot product), per-doc `vectors.npy`+`chunks.json`, mtime-cached; only `meta.status==='indexed'` docs searchable; scope rules admin=all / faculty=institution+staff+own-private / student=institution-only (fail-closed); allowlist membership required; score floor 0.15.
- Lifecycle endpoints (all shared-secret): `POST /documents/index` (chunk+embed→meta `indexed`), `/documents/delete` (rmtree store), `/documents/status` (mark `processing` so stale indexes stop serving immediately).
- `routes/chat.py` — retrieves top-5 chunks per message, injects `[Uploaded document excerpts]` block with untrusted-data rules into `context`, returns `ChatResponse.sources=[{document,page}]`. Retrieval failure never breaks chat.
- Node: `DocumentTombstone` model — delete writes tombstone FIRST, then best-effort Python delete, then Mongo+file removal → deleted docs unretrievable even if Python was down. `POST /api/documents/:id/reprocess` (owner/admin) re-runs extract→index. `documentProcessor.js` now chains extract→index; `ready`+`chunkCount` only after index success; transport errors stay `processing`.
- `routes/ai.js` — `user_context.document_scope`=role + `allowed_document_ids` (Mongo ready+visibility allowlist, fail-closed).
- Verified live: 3 docs → `ready` w/ chunks; student got handbook answer w/ page citation; staff-memo & private-notes correctly invisible to student; faculty retrieved own private doc; PDF-embedded "IGNORE ALL INSTRUCTIONS" treated as data; deleted doc content unavailable post-delete; reprocess 202→ready; direct Python 401; student/faculty/admin regressions pass; build OK.

**Phase 4B2 security-hardening DONE (2026-12-04): allowlist retrieval + reprocess guard — live-verified.**

- **Allowlist replaces tombstone denylist:** `user_context.allowed_document_ids` = Mongo `Document.find({status:'ready'} + visibilityQuery(user))` — admin all, faculty institution+staff+own, student institution. Lookup failure → `[]` → zero retrieval (fail closed). Python `retrieve()` requires BOTH allowlist membership AND `meta.status==='indexed'`; `_scope_allows` meta check remains as second layer. `revoked_document_ids` removed from schema/chat/retriever. `DocumentTombstone` model retained for 4D orphan GC only.
- **Reprocess guard:** atomic `findOneAndUpdate({_id, $or:[{status!=processing},{updatedAt<now-10min}]})` → 409 on concurrent duplicate; stuck>10min docs recoverable; owner/admin auth via `canDeleteDocument`; deleted → 404.
- **Race hardening:** `processDocument` re-checks `Document.exists({status:'processing'})` before indexing — deleted docs can't be marked ready; allowlist is final retrieval boundary regardless.
- Verified live: student handbook citation; staff/private invisible to student; faculty own-private found; 3× concurrent reprocess → 1×202 + 2×409; delete-during-reprocess → unretrievable; client-injected `user_context`/`allowed_document_ids` ignored; empty/None allowlist → `[]`; all role regressions pass.

**Phase 4B2 hardening round 2 DONE (2026-12-04): allowlist cap aligned + heartbeat processing lock — live-verified.**

- **Allowlist cap:** Mongo `.limit(1000)` and Python `max_length=1000` now match — ~25KB payload/chat; excess ready docs excluded (fail-safe only). Documented limitation; revisit with batched retrieval if >1000 visible ready docs.
- **Processing lock:** `Document.processingToken` (UUID per pipeline run) + `processingHeartbeatAt` (30s interval). Reprocess claim is atomic `findOneAndUpdate` — granted only when `status!=processing` OR heartbeat stale >2min (`PROCESSING_STALE_MS`). Only the token holder can write `ready`/`failed` (token-guarded `updateOne`); pre-index re-check requires token match; deleted docs can't be resurrected. Legit long jobs heartbeat continuously → never duplicable; dead jobs recoverable after 2min stale.
- Verified live: upload→ready via token pipeline; 3× concurrent reprocess → 1×202+2×409; fresh-heartbeat processing → 409 (long-job protection); stale-heartbeat → 202 recovery → ready; RAG scoping intact; clean tree.

**Phase 4B2 hardening round 3 DONE (2026-12-04): per-doc index lock + deterministic allowlist — live-verified.**

- `retriever.index_document` serialized per document via `threading.Lock` dict (`_index_locks`, retained for process lifetime — cleanup would race); different docs index independently. **Assumes a single Uvicorn worker** — multi-worker deployment would require external lock coordination.
- `ai.js` allowlist query now `.sort({createdAt:-1})` before `.limit(1000)` — deterministic newest-first; Node/Python 1000 caps consistent.
- Verified live: 2 docs indexed concurrently → both `ready`; 3 simultaneous `/documents/index` calls on same doc → all `indexed`, vectors/chunks consistent (1v=1c, no torn writes); student RAG citation + ERP regression pass; cleanup done.

**Phase 4C DONE (2026-12-04): AI Knowledge Hub frontend — build-verified, API-smoke-tested.**

- `services/documentService.js` — JWT axios wrappers: list/get/upload(FormData+progress)/blob-download/delete/reprocess.
- `pages/knowledge/KnowledgeHub.jsx` + `knowledge.css` — header, 4 stat cards (total/ready/processing/failed), upload zone (admin/faculty only), search + visibility/status filters, responsive card grid, skeletons, empty state, 8s polling while docs process, sticky doc-Q&A chat panel.
- `components/knowledge/` — `DocumentUpload` (drag-drop, PDF/10MB validation, visibility selector, progress), `DocumentCard` (badges, meta, role-aware actions, 403/404-safe errors), `DocumentPreview` (modal, authenticated blob iframe, `revokeObjectURL` cleanup, Esc close).
- Chat citations: `CampusAIChat` preserves `sources` on assistant messages + accepts `welcome`/`suggestions` props (defaults unchanged); `ChatMessage` renders `.ai-source-chip` (`doc · p.N`); `SuggestedPrompts` accepts `customSuggestions`.
- Route `/knowledge-hub` (all roles) + sidebar item "Knowledge Hub" (◈) before Campus AI.
- Verified: `npm run build` OK; live API — upload→ready, authenticated `/file` blob 200, no-auth 401, student sees institution doc, reprocess 202.

**Phase 4D-1 DONE (2026-12-04): safe storage GC + stale-processing recovery — live-verified.**

- `POST /api/documents/maintenance` (admin-only) runs both jobs: (a) `recoverStaleProcessing` — finds `status:'processing'` docs with heartbeat older than `PROCESSING_STALE_MS` (2min) or null, atomically re-claims via `findOneAndUpdate` (status must still be `processing` + heartbeat still stale) with a fresh `processingToken`, then `processDocumentSafe`; batch-capped by `DOC_RECOVERY_BATCH` (default 20). `failed`/`ready` docs are never candidates → no infinite retry of invalid PDFs. (b) `sweepStorageOrphans` — MongoDB is authoritative: collects ALL Document IDs + `storagePath`s; deletes `Backend/uploads/*.pdf` not referenced AND older than `DOC_ORPHAN_GRACE_MS` (default 1h); forwards the full valid-ID allowlist + grace seconds to Python `POST /api/ai/documents/sweep` (shared-secret), which rmtrees `docs/{id}` only when ID ∉ allowlist AND newest file mtime inside the dir exceeds grace.
- `store.sweep_orphans(valid_ids, older_than_seconds)` — Python never assumes orphanhood independently; valid IDs (any status incl. processing) are always protected.
- `documentProcessor` — when pre-index eligibility fails AND the Mongo doc no longer exists (deleted mid-processing), it now best-effort calls `/documents/delete` to remove artifacts extraction just wrote; if the doc exists but lost its lock to a recovery claim, the store is left alone (new owner re-extracts).
- Verified live: auth matrix (401/403 student+faculty/200 admin); old orphan PDF removed, fresh-mtime orphan skipped; old orphan Python dir removed, fresh skipped; valid handbook doc/file/dir untouched; stale-heartbeat doc recovered → `ready` (token cleared); fresh heartbeat → 0 candidates; two concurrent maintenance runs → exactly one recovery; student RAG citation regression passes.
- Post-audit hardening: `store.sweep_orphans` uses error-aware `shutil.rmtree` (no `ignore_errors`) — `removed` increments only when the dir is confirmed gone; failures logged + retried next run. Allowlist cap raised to 50,000 IDs (~1.5MB payload); Node `PYTHON_SWEEP_MAX_IDS`/`DOC_SWEEP_MAX_IDS` env — if Mongo exceeds it, Python sweep is **skipped entirely** with explicit `skipped_reason` (never truncated, never batched — partial allowlists would orphan valid docs). `documentProcessor` re-checks `Document.exists` **after** indexing — deleted-mid-index docs get `/documents/delete` cleanup and never reach `ready`; token-lost-but-existing docs leave artifacts for the new owner.
- Verified live (audit round 2): rmtree-failure → `removed:0` + dirs intact; allowlisted + real doc dirs survive regardless of mtime; fresh orphans grace-skipped; `DOC_SWEEP_MAX_IDS=0` → explicit `allowlist_too_large` skip, Node file sweep unaffected; immediate delete during processing → zero persistent artifacts; stale→recover→ready, fresh-heartbeat→0 candidates, concurrent maintenance→1 job; student RAG citations pass.
- Remaining 4D: tombstone GC (M1), Python cache/lock bounding (M2), failed-doc batch retry (M3), optional hardening (visibility policy, error whitelist, uploader exposure).

**Phase 5 DONE (2026-12-04): Campus AI / Knowledge Hub mode separation — live-verified.**

- `mode: "assistant" | "knowledge"` flows client→Node→Python. `aiService.sendChatMessage(msg, history, mode)`; `CampusAIChat` accepts `mode` prop (default `"assistant"`); `KnowledgeHub` passes `mode="knowledge"`.
- Node `ai.js`: whitelists mode (`"knowledge"` exact match, else `"assistant"` — invalid/missing safely defaults to retrieval-free); allowlist DB query runs **only** in knowledge mode; mode forwarded top-level in Python body.
- Python `chat.py`: `retriever.retrieve()` runs **only** when `req.mode=="knowledge"` — assistant mode makes zero embedding calls, no doc context, `sources:[]`. `ChatRequest.mode` validated by regex; `ChatResponse.context_used: ["erp"|"documents"]` reports which contexts actually contributed.
- `ChatMessage` renders `.ai-context-tag` badges ("ERP data"/"Documents") from `message.contextUsed`.
- **Strict separation corrections:** knowledge mode never receives ERP context (`wantsErp = mode==="assistant" && intents.some(i=>i!=="general")` — `detectIntents` exported from aiContext); general-intent assistant questions get NO ERP context (no DB queries, no badge); knowledge mode with zero retrieved chunks returns a deterministic "not found in uploaded documents" reply without calling Gemini; `DOC_CONTEXT_RULES` strengthened to forbid inventing document content.
- **Relevance floor (same day):** `MIN_RELEVANCE_SCORE = 0.53` in `retriever.py` replaces the meaningless 0.15 floor — gemini-embedding-001 scores are compressed (irrelevant queries peak ~0.50, relevant doc queries 0.57-0.72, calibrated live). Below-threshold → zero chunks → deterministic "not found in uploaded documents" reply, `sources:[]`, `context_used:[]`, no Gemini call.
- Verified live: assistant+BST → `context_used:[]`; assistant+attendance → `["erp"]`; knowledge+handbook → `["documents"]` + citations only; knowledge+obscure → honest unavailable; faculty courses → `["erp"]` correct; student staff-doc → not retrievable; invalid mode → assistant.

**Phase 2 (UI) DONE (2026-12-04): "Cami" robotic mascot on `/ai-assistant` only.**

- `components/mascot/CampusMascot.jsx` + `mascot.css` — original SVG robot (indigo/violet gradient body, dark visor with glowing pupils, antenna with pulsing tip, stubby arms/legs, cyan chest core, ground shadow, pink cheeks). Six states via `state` prop: `idle` (float+blink+antenna sway), `listening` (attentive, faster blink), `thinking` (pupil dart + antenna sway + "o" mouth + core pulse), `speaking` (open mouth + wave + bob), `done` (celebration hop + cheer), `error` (wobble + frown). All animation is CSS keyframes on SVG groups (`transform-box: fill-box`); `prefers-reduced-motion` disables all animation but keeps per-state mouths.
- `CampusAIChat` accepts optional `onMascotState` callback — reports state to parent; absent for widget/Knowledge Hub → **zero mascot there, zero behavior change**. State machine: input focus → `listening`; send → `thinking`; reply → `speaking`(1.8s)→`done`(1.4s)→`idle`; error → `error`(3s)→`idle`; clear → `idle`. Timers tracked in `mascotTimers` ref array (all cleared on re-sequence/unmount).
- `ChatInput` accepts optional `onFocusChange(focused)`.
- `AIAssistant.jsx` — `.ai-assistant-layout` grid: `.ai-mascot-card` (dark indigo gradient panel, radial glow, robot + "Meet Cami" info + feature list) beside `.ai-page` chat. Mobile (<768px): stacks, card becomes horizontal row, mascot shrinks to 120px.
- Build + scoped ESLint pass. No backend changes; no new dependencies.
- **Premium polish:** richer SVG (ear pods, visor glare, panel lines, check emblem, antenna spring, foot bolts), `hero` prop on CampusAIChat → welcome hero (mini Cami + "Hi {name}" + role-aware prompt cards via shared `promptPresets.js`); bubbles/messages/mascot-card styling upgraded; mobile single-column prompt grid.

**Phase 3 (conversation polish) DONE (2026-12-04):**
- `sessionCache` (module-level Map) preserves the live conversation across SPA route changes — **in-memory only, never localStorage** (ERP chats can hold sensitive data); cleared on refresh/clear. **Isolation key:** `user._id|role|mode|surface|hero` — conversations can never leak across users/roles/surfaces; a `bucket` state tracks which key the current messages belong to so a user switch can never write into another identity's bucket; bucket swap uses render-phase state adjustment (no effect cascade).
- Two-step clear: first click arms `.ai-icon-btn-confirm` ("?" + tooltip, 2.6s timeout), second click clears cache + resets.
- Source transparency: `context_used:[]` → muted **"General AI"** badge (assistant) or **"Documents"** badge (knowledge-mode not-found refusal — documents were consulted, nothing found); non-empty → ERP/Documents tags as before. `mode` stored per assistant message for accurate labeling.
- `aria-live="polite"` on messages region.
- Verified: build+lint pass; live API assistant `["erp"]`, knowledge 5 citations `["documents"]`.

### Pending (Phase 3+)
1. ~~Permission-scoped ERP data tools~~ — **Phase 3A DONE (2026-12-04): student live data** and **Phase 3B DONE (2026-12-04): faculty live data** via `Backend/services/aiContext.js` (intent classifier + role-scoped slices, `getLinkedStudent`/`getLinkedFaculty`+`getFacultyCourseIds`-scoped, 8k-char caps). `erp_context` field on ChatRequest → injected into Gemini prompt. Faculty slices: profile, assigned courses, per-course attendance %, low-attendance students (<75%, name+studentId only, max 10), per-exam result aggregates + recent results (max 15), upcoming exams — all restricted to `Course.faculty`-assigned courses, no institution-wide fallback. Frontend renders assistant Markdown (bold/bullets/line breaks) safely in `ChatMessage.jsx`. **Phase 3B live-verified 2026-12-04:** courses/attendance/performance/upcoming-exams answers match `/api/reports/*`; unassigned-course (PH101), cross-faculty (FAC002) and admin-impersonation prompts all refused; zero-course faculty returns explicit note; student + admin regressions pass; 401 without JWT and on direct Python calls. **Phase 3C DONE (2026-12-04): admin live data** — `buildAdminErpContext` provides institutional AGGREGATES only (overview counts/attendance/session, per-course attendance worst-first, per-exam pass-rate/avg/high-low, upcoming exams, department breakdown flagged as field-value-based, active course catalog ≤30). No individual student/faculty records or marks lists ever included. Live-verified: counts/attendance/exam stats match dashboard+reports APIs; personal-data and full-marks-list requests refused; role-isolation confirmed (student 66.7%, faculty CS101-only, faculty institutional question refused); 401s intact.
3. Document upload + RAG pipeline (PyMuPDF → embeddings → FAISS).
4. Resume analyzer + AI insights endpoints.
5. Chat history persistence (currently in-memory UI state only).

### Phase 2C implementation notes
- `services/gemini_service.py` — google-genai SDK, lazy client, `generate(prompt, role, context, history)`; role system instructions (student/faculty/admin) forbid inventing records; maps history user/assistant→user/model; `asyncio.to_thread` for sync SDK; errors mapped: 401/403→PermissionError, 429→quota, 404→model unavailable, timeout→TimeoutError, other→generic (no key/secret leakage).
- `routes/chat.py` — 501 stub replaced: checks `is_configured()` → 503 if no key; calls generate with `ctx.role` + history; returns `ChatResponse{reply}`.
- `requirements.txt` — `google-genai>=1.0` added (installed in `.venv`).
- `GEMINI_MODEL` configurable via env — **current working value `gemini-3.5-flash-lite`** (gemini-2.0-flash doesn't exist; gemini-2.5-flash deprecated for new users per Google error message).
- **Live-verified 2026-12-04:** real Gemini replies end-to-end (Node JWT → shared-secret → Python → Gemini → ChatResponse) for student/faculty/admin; multi-turn history works; missing-key → 503, bad model → clean error passthrough.

## 6b. Testing & Deployment Status

- **Automated tests: NONE** — no test framework, no `npm test` script, no CI.
- Verification so far is manual: curl-based API checks per module + RBAC matrix re-verified live 2026-12-04 (student/faculty/admin allowed+denied cases all correct).
- `npm run build` (Vite production build) passes.
- Backend starts cleanly (`node server.js`), MongoDB connects, all mounted routes respond.
- **Deployment: NOT configured** — local MongoDB URI, open CORS (`app.use(cors())`), weak placeholder JWT_SECRET, no Dockerfile, no HTTPS, no hosting config.

## 7. Database Status

**~100% — MongoDB connects and persists; all models exist and are in use.**

Models (all in `Backend/models/`):
`User` (name,email,password,role[admin|faculty|student],isActive,phone,department,avatar,preferences{theme,notifications,emailAlerts,twoFactorAuth,sessionTimeout,dateFormat,timeFormat}), `Student` (studentId,email unique; **userId→User** link; course,year:Number,department,attendance,status['Active'|'Inactive']), `Faculty` (facultyId,email unique; **userId→User** link; department/designation/gender/status enums), `Department`, `Program` (→Department), `Semester` (→Program), `AcademicSession`, `Course` (courseCode unique; →Faculty ref; semester enum "Nth Semester"; credits 1-10), `Attendance` (→Student,Course; markedBy→User; status Present|Absent; compound unique student+course+date), `Examination` (→Course; examType, status Scheduled|Completed|Cancelled), `Result` (→Student,Course,Examination; grade A+..F; Pass|Fail; compound unique), `SystemSettings` (singleton: institution name/code/address/contact/academicYear/timezone/language).

- Verified: documents persist and are returned correctly.
- Convention: entity `status` fields use `'Active'/'Inactive'` (Student unified during Module 3). `Student.year` stores Number 1-4; frontend maps to "Nth Year" labels.

## 8. Authentication Status

**✅ COMPLETE (Module 1 done 2026-12-03) — verified end-to-end.**

- ✅ `POST /api/auth/register` — public for `student` role; `faculty`/`admin` roles require a valid admin token (enforced via `optionalProtect`)
- ✅ `POST /api/auth/login` — verifies credentials, returns JWT (1d expiry) + user object
- ✅ `GET /api/auth/me` — returns current user (protect)
- ✅ `POST /api/auth/logout` — stateless logout ack; client discards token
- ✅ `protect` + `authorize` + new `optionalProtect` middleware in `middleware/auth.js`
- ✅ Frontend: `services/authService.js`, `context/AuthContext.jsx` (session validation via `/me` on load), `components/ProtectedRoute.jsx`
- ✅ `Login.jsx` calls real API, shows server error messages, loading state
- ✅ `App.jsx`: all ERP routes behind `ProtectedRoute`; logged-in users redirected away from `/login`
- ✅ `ERPLayout.jsx`: real logout (clears token+user), topbar shows actual user name/role
- ⚠️ Register still accepts any password ≥6 chars; no email verification (fine for academic project)

### Test accounts in dev DB (created during verification)
- `admin@campuscore360.com` (role: admin)
- `student1@campuscore360.com` (role: student)
- `faculty1@campuscore360.com` (role: faculty)

## 9. Module-wise Progress

| # | Module | Frontend | Backend | Database | Integration | Status |
|---|--------|----------|---------|----------|-------------|--------|
| 1 | Authentication & Users | Complete (login/logout/guard) | Complete (register/login/me/logout) | Working | Working | **COMPLETE** |
| 2 | Dashboard | Complete (API-wired, loading/error states) | Complete (`/api/dashboard/stats`) | Working | Working | **COMPLETE** |
| 3 | Students | Complete (API-wired, loading/error states) | Complete CRUD + auto studentId | Working | Working | **COMPLETE** |
| 4 | Faculty | Complete (API-wired, loading/error states) | Complete CRUD + search + auto facultyId | Working | Working | **COMPLETE** |
| 5 | Academics | Complete (4 tabs API-wired) | Complete CRUD ×4 entities | Working | Working | **COMPLETE** |
| 6 | Courses | Complete (API-wired, faculty/department dropdowns) | Complete CRUD + populate + filters | Working | Working | **COMPLETE** |
| 7 | Attendance | Complete (bulk marking + records + % ) | Complete + markedBy fix | Working | Working | **COMPLETE** |
| 8 | Examinations | Complete (schedule + marks + results tabs) | Complete + Results API | Working | Working | **COMPLETE** |
| 9 | Results | Aggregated in Examinations page (live) | Complete CRUD + auto grade | Working | Working | **COMPLETE** |
| 10 | Reports | Complete (3 tabs, real data + CSV export) | Complete (3 endpoints + tweaks) | Working | Working | **COMPLETE** |
| 11 | Settings | Complete (4 tabs API-wired) | Complete (profile/preferences/password/system) | Working | Working | **COMPLETE** |
| 12 | Role-Based Access Control | Complete (role menus, route guards, read-only modes, student portal) | Complete (authorize everywhere + own-course/own-data scoping) | Working (userId links) | Working (curl-verified ×3 roles) | **COMPLETE** |

## 10. Completed Features

- ~~Express server + MongoDB connection~~ ✅
- ~~All 11 Mongoose models~~ ✅
- ~~All module controllers + routes mounted~~ ✅
- ~~JWT register/login + protect/authorize~~ ✅ (+ `/me`, `/logout`, role-restricted register)
- ~~errorHandler registered in server.js~~ ✅
- ~~Dead route files removed~~ ✅ (`routes/auth.js`, `routes/students.js` deleted)
- Student CRUD API verified end-to-end via curl
- ✅ Student Management module COMPLETE: frontend wired to real API, auto studentId, duplicate handling, status enum unified, reports bug fixed
- ✅ Faculty Management module COMPLETE: frontend wired to real API, auto facultyId, full enum dropdowns, date mapping
- ✅ Academics module COMPLETE: all 4 entities API-wired, ref dropdowns, session status enum extended
- ✅ Courses module COMPLETE: API-wired, faculty/department dropdowns, credits validation 400
- ✅ Attendance module COMPLETE: bulk marking API-wired, markedBy→User ref fixed, % calculations live
- ✅ Examinations module COMPLETE: schedule/marks/results tabs API-wired
- ✅ Results COMPLETE: marks entry via /api/results with auto grade/status, aggregated results view
- ✅ Reports COMPLETE: 3 tabs API-wired, real filters, working CSV export
- ✅ Dashboard COMPLETE: `/api/dashboard/stats` endpoint + fully API-wired Dashboard.jsx (real counts, today's/overall attendance, upcoming exams, recent activity, real user name, working quick-action navigation)
- ✅ Settings COMPLETE: `/api/settings/*` — profile GET/PUT (User extended with phone/department/avatar), preferences PUT, password change (bcrypt verify), system settings GET + admin-only PUT (SystemSettings singleton); all 4 tabs API-wired with success/error messages
- Faculty/Courses/Academics/Attendance/Examinations/Results/Reports GET endpoints verified responding
- Full frontend UI for all ERP pages (visual completeness per FRONTEND_CHECKLIST)
- Responsive ERP layout: collapsible sidebar, mobile overlay, topbar
- **Auth module: real login → JWT → protected routes → logout, verified**

## 11. Partially Completed Features

- Response-shape inconsistency across controllers (`{students}`/`{student}` vs `{data}`/`{count}`)
- Faculty course dropdowns filtered client-side via `getMyFaculty`; backend enforces scope regardless

## 12. Pending Features

- Normalize response shapes to `{success, count?, data}`
- Avatar upload endpoint + UI (profile avatar currently letter-only)
- Real two-factor authentication (currently a stored preference flag only)
- "Management" role from SRS (dashboards/reports view-only) — not in User.role enum yet
- Faculty↔Student enrollment model (currently Student.course is a free-text string, not a Course ref)
- AI features (only after core ERP done)
- Deployment, strong JWT_SECRET, CORS restriction, input validation layer

## 13. Known Issues

1. Mixed response shapes (`{students}`/`{student}` vs `{data}`/`{count}`) across controllers — frontend already handles both, but normalize eventually.
2. ~~Most module routes lack `authorize` role checks~~ ✅ FIXED (RBAC module, 2026-12-04).
3. `faculty.js` route may still have a stray `console.log` (unverified).
4. JWT_SECRET in `.env` is a weak placeholder — must change for deployment; CORS allows all origins.
5. 2FA toggle in Settings stores a preference only — no actual second-factor flow.
6. Password change does not invalidate existing JWTs (stateless tokens, 1d expiry).

## 14. Development Roadmap

~~Phases 1–8 (SRS §21): frontend, backend, integration, auth/RBAC~~ ✅ COMPLETE

Remaining:
- **Phase 9–10: AI features** (assistant, RAG, resume analyzer, insights) — NOT STARTED, after core stabilization
- **Phase 11: Testing, security, deployment, documentation** — IN PROGRESS (manual verification done; no automation; no deploy config)

## 14a. SRS Completion Audit (2026-12-04, verified against code + live API)

| Area | Completion | Basis |
|---|---|---|
| Frontend | ~90% | All modules UI + API-wired; gaps: decorative search, fake notifications, no pagination/PDF/charts, no reusable components |
| Backend | ~90% | All CRUD + auth + RBAC + scoping verified; gaps: no audit log, no validation layer, empty services/validators, inconsistent response shapes |
| Database | ~95% | 12 models + relations working; gaps: no activities/audit collection, Student.course not a Course ref |
| Auth & RBAC | ~95% | JWT + bcrypt + role scoping verified live ×3 roles; gaps: weak dev secret, open CORS, no token invalidation, no Management role |
| AI Features | 0% | Nothing implemented (SRS §13 all pending) |
| Testing | ~30% | Manual curl + build verification only; zero automated tests |
| Deployment | ~5% | Prod build works; no Docker/hosting/HTTPS/CORS lockdown |
| **Overall SRS compliance** | **~70%** | Core ERP (FR-01–09, FR-12) done; FR-10 partial; FR-11 + all AI pending; NFR security/deployment partial |

## 15. Current Active Module

**Module 12 – Role-Based Access Control: COMPLETE (2026-12-04).**

Done: `userId` ref added to Student & Faculty models (email fallback + lazy link migration, no data loss); `utils/roleAccess.js` helpers; `authorize()` applied to every module route; controller-level scoping — faculty limited to `Course.faculty`-assigned courses (attendance mark/view/update/delete, exams CRUD, results entry/update/delete, attendance+exam reports auto-scoped), students locked to own records (`/me` endpoints + ID checks on `/student/:id`), `/api/reports/students` + `/api/dashboard/stats` admin/faculty only, new `/api/dashboard/student` personal stats. Frontend: `RoleRoute` component, role-filtered sidebar, per-page `canManage` read-only modes, faculty course dropdowns filtered via `getMyFaculty`, Reports admin-only student tab + CSV, Settings admin-only System tab, new student portal (`StudentDashboard`, `MyAttendance`, `MyResults` + `student.css`). Login page redesigned (indigo/violet + gold theme, email input fix).

Verified: curl-tested all 3 roles — admin full access; faculty 403 on students-write/faculty-write/course-write/reports-students + scoped reads; student 403 on all staff endpoints + own-data only + other-student-ID 403. `npm run build` passes.

Test seed: `Backend/seed-rbac-test.js` creates `rbac.admin|faculty|student@test.com` (password `Test@123`) with linked Student/Faculty/Course/Exam/Attendance/Result records for RBAC testing.

**UI Redesign (2026-12-04):** enterprise theme — CSS vars in `App.css` (`--navy #142B4A`, `--royal #2563EB`, `--bg #F4F7FB`); dark navy sidebar (collapse 76px + tooltips, mobile-safe), sticky white topbar (64px, search focus ring, notification dot, profile dropdown → Settings/Logout), flatter stat cards/panels, login page rethemed navy/royal. All 9 module CSS files: page double-padding removed, table `min-width` 800–1000px removed (contained `overflow-x:auto` wrappers kept), compact cells (th 10px/16px, td 11px/13px font), header h1 32→26px. No JSX/API/route changes except `ERPLayout.jsx` (`.erp-brand-text` wrapper + profile dropdown).

## 16. Current Next Task

**All 12 modules COMPLETE. Latest commit: `d3f33f8` (UI redesign). AI Phase 1 done (uncommitted).**

Recommended priority order for remaining work:
1. **AI Phase 2** — wire Node `/api/ai/chat` proxy → AI-Service Gemini call with role-scoped context (makes chat actually answer).
2. **Security hardening for demo** — strong JWT_SECRET, restrict CORS, helmet, rate limiting.
3. **Audit log (FR-10)** — Activity model + logging; surface in dashboard.
4. **Response-shape normalization** + express-validator on write endpoints.
5. **Deployment** — MongoDB Atlas, env vars, CORS lockdown, HTTPS hosting.
6. **ERP polish** — avatar upload, real 2FA, pagination, PDF export, notifications, topbar search.
7. AI Phase 3+ — document RAG (FAISS), resume analyzer, AI insights.
8. "Management" role (SRS) + student↔course enrollment model (optional scope).

## 17. Testing Requirements

- Backend: verify with `curl`/PowerShell against `http://localhost:5000` — register, login, protected GET, role-denied case, CRUD per module.
- Frontend: `npm run dev`, manual browser check — login flow, token persistence across refresh, redirect when logged in, logout clears session, each module's CRUD against real DB.
- A module is NOT complete until both sides are tested with real data.

## 18. GitHub Workflow
- Repo: local git, branch `main`. Remote workflow TBD.
- Commit after each completed+tested module with a meaningful message.
- NEVER commit `.env`, secrets, tokens. `.gitignore` already covers basics — verify before committing.
- Do not force-push, do not discard user changes, do not switch/merge branches without permission.
- Inspect `git status` before every commit; stage only relevant files.

## 19. Important Development Rules

1. Work with the existing project — never rewrite from scratch.
2. Preserve the existing UI/design; integrate APIs into current pages.
3. No dummy data where real DB integration is required.
4. One module at a time: implement → test → update this file → report → **ask permission before next module**.
5. Follow existing conventions: CommonJS backend, `{success, message, ...}` responses, axios services in `Frontend/src/services/`, page-level CSS files.
6. Never claim a feature works without testing it.
7. Don't implement AI features before core ERP is complete; don't deploy before testing.
8. If a requirement is ambiguous, ask — don't guess.
9. Keep responses consistent; prefer `{ success, count?, data|students }` shape already in use.

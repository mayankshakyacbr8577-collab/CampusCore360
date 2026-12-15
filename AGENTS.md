# CampusCore360 – Agent Guide & Source of Truth

**Last Updated:** December 10, 2026
**Project:** CampusCore360 – Intelligent Campus ERP (MERN major project)

This file is the single source of truth for development sessions. Update it after every completed module.

---

## 1. Project Overview

CampusCore360 is a web-based Campus ERP for managing the complete student and academic lifecycle: authentication, dashboard, students, faculty, academics, courses, attendance, examinations, results, reports, settings, and (later) AI features.

- **SRS:** `CampusCore360_SRS.docx`
- **Frontend checklist:** `FRONTEND_CHECKLIST.md` (UI checklist only — does NOT mean API integration is done)
- **Roadmap doc:** `FUTURE_WORK_PLAN.md`
- **Deployment:** `DEPLOYMENT_GUIDE.md` (Render + Atlas; DB now on MongoDB Atlas)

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
├── models/                 # 18 Mongoose models (see §7) — incl. PasswordResetToken
├── controllers/            # 14 controllers (auth, student, faculty, academics, course, attendance, examination, result, reports, dashboard, settings, avatar, document + helpers)
├── routes/                 # one file per module + authRoutes, users, activities, notifications, documents, ai, testRoutes
├── services/               # business services: notifications, academicAlerts, activityLog, adminAccountOps, aiContext, documentProcessor, documentMaintenance, emailSync, erpContextCache, userProvisioning, mailer
├── validators/             # EMPTY – reserved
├── utils/roleAccess.js    # RBAC helpers: getLinkedStudent/getLinkedFaculty/getFacultyCourseIds/facultyOwnsCourse/linkUserByEmail
├── seed-rbac-test.js      # RBAC test seed (test users rbac.*@test.com / Test@123)
├── scripts/create-admin.js # one-time interactive FIRST-admin bootstrap (bcrypt hash, mustChangePassword, refuses if admin exists)
├── scripts/release-admin-lock.js # admin status-lock recovery CLI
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
│   ├── Login.jsx           # Login page (API-wired; "Forgot Password?" → /forgot-password)
│   ├── ForgotPassword.jsx  # Public forgot-password form → POST /api/auth/forgot-password
│   ├── ResetPassword.jsx   # Public reset form, reads ?token= → POST /api/auth/reset-password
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
- ✅ `Login.jsx` calls real `/api/auth/login` with server error messages + loading state; forgot-password link navigates to `/forgot-password`; reset success shows a notice on `/login` via `location.state`.
- ✅ `services/authService.js` + `context/AuthContext.jsx` (session validation via `/me`, `updateUser`) + `components/ProtectedRoute.jsx` + `components/RoleRoute.jsx` wired in `App.jsx`.
- ✅ `ERPLayout.jsx`: role-filtered sidebar (dark navy, collapse + tooltips), sticky topbar (search, notifications, profile dropdown → Settings/Logout), mobile overlay.
- ✅ Dashboard: staff variant (`/api/dashboard/stats`) + student variant (`/api/dashboard/student` personal stats).
- ✅ Student portal: `pages/student/` — StudentDashboard, MyAttendance (`/api/attendance/me`), MyResults (`/api/results/me`).
- ✅ Settings page: profile, system (admin-only tab), preferences, password — all API-wired.
- ✅ Role-based UI: `RoleRoute` guards, sidebar menu filtered by `user.role`, CRUD pages hide Add/Edit/Delete for non-admin, faculty course dropdowns filtered to assigned courses, Reports hides Student tab + CSV for faculty.
- ✅ Students page (2026-12-15): "Assigned Courses" checkbox picker in Add/Edit forms + dedicated per-student assignment modal (BookOpen action); courses fetched from `/api/courses`, active only; "Assigned Courses" column in Student Records + detail row in view modal; student Courses page is enrollment-scoped via backend; StudentDashboard profile strip shows assigned course codes.
- All pages have loading/error states; no module page relies on dummy data.

### Known frontend gaps (audit-verified)
- Topbar search input is decorative (no handler/backend search endpoint).
- No reusable component library (Button/Modal/Table are duplicated per page).
- No pagination on any list; CSV export only (no PDF); no chart library (CSS conic chart only).
- 2FA is a stored preference flag only (no second-factor flow).
- Student "Courses" page is now enrollment-scoped for students (backend filters `GET /api/courses` by `enrolledCourses`); legacy free-text `Student.course` remains for backward compatibility only.

**Implemented since the 2026-12-04 audit:** real notification system (bell, unread badge, dropdown, mark-read/all) with retention policy; avatar upload/remove UI in Settings; attendance % color coding; premium glassmorphism theme across all roles.

## 6. Current Backend Status

**Feature-complete for current scope — all 11 modules + notifications, audit log, avatar, alerts, rate limiting; RBAC verified live.**

- `server.js` mounts ALL routes: `/api/auth`, `/api/students`, `/api/faculty`, `/api/academics`, `/api/courses`, `/api/attendance`, `/api/examinations`, `/api/results`, `/api/reports`, `/api/dashboard`, `/api/settings`, `/api/users`, `/api/activities`, `/api/notifications`, `/api/documents`, `/api/ai`, `/api/test`.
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
- `validators/` folder is empty — controllers do ad-hoc checks; no schema-validation middleware.
- JWT_SECRET in `.env` is a weak placeholder — fine for dev, must change for deployment.
- CORS allows all origins — acceptable for dev.
- SRS "Management" role not implemented (User.role enum: admin|faculty|student only).
- Students can `GET /api/examinations` and see ALL institution exams (read-only catalog; no per-course scoping for students).
- No express-validator/validation middleware — controllers do ad-hoc checks.

**Implemented since the 2026-12-04 audit:** FR-10 audit log (`Activity` model + `/api/activities` admin-only + `services/activityLog.js`); notification system + retention policy (`Notification`, `services/notifications.js`); avatar upload (`controllers/avatarController.js`, `/api/settings/avatar`); academic alerts (`StudentAlert`, `services/academicAlerts.js`); login/register rate limiting; `tokenVersion` JWT revocation on password change/reset/status change.

### Student Course Assignment (COMPLETE — 2026-12-15, tests in `tests/courseAssignment.test.js`)

- `Student.enrolledCourses`: array of ObjectId refs to `Course` (default `[]`); legacy free-text `Student.course` preserved for backward compatibility. Duplicates are collapsed server-side (`Set` dedupe in `normalizeEnrolledCourses`).
- `studentController` create/update accept `enrolledCourses` and validate via `normalizeEnrolledCourses()`: must be an array of valid ObjectIds referencing **existing Active** courses — otherwise 400 `invalid_enrolled_courses`. Omitting the field leaves assignments unchanged; `[]` clears them. `getStudents`/`getStudentById`/`getMyStudent` and create/update responses populate `enrolledCourses` (`courseCode name`).
- **Student-scoped course reads (2026-12-15):** `GET /api/courses` returns only the student's `enrolledCourses` for `role=student` (empty list → empty result); `GET /api/courses/:id` returns 403 for non-enrolled courses. Admin/faculty unchanged (full catalog).
- **Assignment UI:** Students page has a dedicated "Manage Assigned Courses" modal (BookOpen action per row) plus the picker inside Add/Edit forms; "Assigned Courses" column in Student Records and view modal. Student Courses page header shows "MY COURSES" for students; `GET /api/dashboard/student` now includes populated `enrolledCourses`, shown as "Assigned:" in the StudentDashboard profile strip.
- Attendance `markAttendance` adds a **non-blocking** `enrollmentWarning` flag per result item when a student with a non-empty `enrolledCourses` list is marked for a course they aren't enrolled in — records are still created so existing marking workflows never break; students with no assignments are unaffected. Results/exams have no enrollment gate (same advisory could be added later).

## 6a. AI Features Status (SRS §13) — updated 2026-12-04 master audit

| SRS AI feature | Status |
|---|---|
| Campus AI Assistant (§13.1) | **COMPLETE** — mode-separated assistant (general + role-scoped live ERP context, no RAG), Cami mascot UI, per-user conversation cache, source badges |
| PDF/Document RAG (§13.2) | **COMPLETE** — secure upload→extract→embed→index pipeline, permission-scoped retrieval, page citations, relevance floor 0.53, Knowledge Hub UI |
| AI Resume Analyzer (§13.3) | DEFERRED — future scope, not implemented, not in current priorities |
| AI Insights / trend explanations (§13.4) | NOT STARTED |

## 6c. Campus AI — Assistant + Knowledge Hub + Companion UI COMPLETE (updated 2026-12-04 master audit)

**Status: full assistant/knowledge separation live-verified. Architecture: React → Node `/api/ai/*` (JWT + server-side UserContext + mode whitelist) → Python FastAPI (shared-secret `X-AI-Internal-Key`) → Gemini `gemini-3.5-flash-lite`. Assistant mode injects role-scoped live ERP context (Phase 3A–3C) with NO document retrieval; knowledge mode runs permission-scoped RAG with page citations and deterministic not-found refusals; assistant mode never retrieves documents. Sections below are chronological phase notes — later phases (4A–4D, mode separation, mascot UI, conversation polish, branding) are documented in §6c Phase 4 block and Phase 2/3 notes above.**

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

### AI-Service/ — implemented Python FastAPI service (live-verified end-to-end)
```
AI-Service/
├── app/
│   ├── main.py               # FastAPI app, CORS, /health, mounts chat + documents routers
│   ├── routes/chat.py        # POST /api/ai/chat — assistant (role-scoped ERP context) + knowledge (RAG) modes
│   ├── routes/documents.py   # POST /api/ai/documents/process — shared-secret PDF processing pipeline
│   ├── services/gemini_service.py  # Gemini client — chat generation + gemini-embedding-001 embeddings
│   ├── rag/extractor.py      # pypdf page-level text extraction (page numbers preserved)
│   ├── rag/chunker.py        # text chunking for embedding
│   ├── rag/embedder.py       # Gemini embedding client
│   ├── rag/store.py          # per-document JSON store under data/uploads/docs/{id}/
│   ├── rag/retriever.py      # NumPy cosine-similarity retrieval over stored embeddings
│   ├── models/schemas.py     # ChatRequest/ChatResponse/UserContext (role-scoped)
│   └── utils/config.py       # env settings (GEMINI_API_KEY server-side only)
│   └── utils/internal_auth.py # X-AI-Internal-Key shared-secret verification (fail-closed)
├── tests/                    # pytest suite for extraction/retrieval/auth
├── data/uploads/docs/        # extracted pages + embeddings (gitignored)
├── requirements.txt / requirements-dev.txt
└── .env / .gitignore         # GEMINI_API_KEY + secrets server-side only, never committed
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

**Mascot redesign DONE (2026-12-04): premium Cami visual + personality overhaul.**

- `CampusMascot.jsx` rewritten: face now lives **inside the visor panel** (eyes cx 90/130 cy≈79, mouths all centered cx=110) so expressions can never misalign; refined head shell, torso breathing group, neck, angled arms, antenna inside the tilting head group. Eye variants: `open` (sclera+iris gradient+pupil+highlights), `arc` (happy closed), `half` (sleepy), `wide` (surprised); 9 mouth variants. `variant="mark"` renders a head-only crop (`viewBox 36 -10 148 152`) used by `CamiIcon` everywhere (FAB, sidebar, chat header, dashboard promos).
- **14 states** via `mascot-<state>` class: idle, greeting, listening, curious, thinking, deepThinking, speaking, happy, done, surprised, confused, encouraging, sleepy, error. Eye/mouth swaps use **opacity transitions** (smooth crossfade); head tilt via `.mascot-head` transform transition.
- `CampusAIChat` wiring: mount → `greeting`(2.8s)→idle; input focus → `listening`; send → `listening`(0.65s)→`thinking`, escalates to `deepThinking` after 4.2s; reply → `speaking`→`done`→idle, or `speaking`→`confused`→idle when `mode==="knowledge"` && `sources.length===0`; error → `error`→idle; clear → `happy`→idle. `mascotPeek(state)` helper fires brief `curious`/`encouraging`/`surprised` reactions on mascot hover/click and prompt-chip hover — guarded to calm states only (idle/listening/greeting) so it never stomps real states. `SuggestedPrompts` gained optional `onHover`.

**Phase 3 (conversation polish) DONE (2026-12-04):**
- `sessionCache` (module-level Map) preserves the live conversation across SPA route changes — **in-memory only, never localStorage** (ERP chats can hold sensitive data); cleared on refresh/clear. **Isolation key:** `user._id|role|mode|surface|hero` — conversations can never leak across users/roles/surfaces; a `bucket` state tracks which key the current messages belong to so a user switch can never write into another identity's bucket; bucket swap uses render-phase state adjustment (no effect cascade).
- Two-step clear: first click arms `.ai-icon-btn-confirm` ("?" + tooltip, 2.6s timeout), second click clears cache + resets.
- Source transparency: `context_used:[]` → muted **"General AI"** badge (assistant) or **"Documents"** badge (knowledge-mode not-found refusal — documents were consulted, nothing found); non-empty → ERP/Documents tags as before. `mode` stored per assistant message for accurate labeling.
- `aria-live="polite"` on messages region.
- Verified: build+lint pass; live API assistant `["erp"]`, knowledge 5 citations `["documents"]`.

### Pending (Phase 3+)
1. ~~Permission-scoped ERP data tools~~ — **Phase 3A DONE (2026-12-04): student live data** and **Phase 3B DONE (2026-12-04): faculty live data** via `Backend/services/aiContext.js` (intent classifier + role-scoped slices, `getLinkedStudent`/`getLinkedFaculty`+`getFacultyCourseIds`-scoped, 8k-char caps). `erp_context` field on ChatRequest → injected into Gemini prompt. Faculty slices: profile, assigned courses, per-course attendance %, low-attendance students (<75%, name+studentId only, max 10), per-exam result aggregates + recent results (max 15), upcoming exams — all restricted to `Course.faculty`-assigned courses, no institution-wide fallback. Frontend renders assistant Markdown (bold/bullets/line breaks) safely in `ChatMessage.jsx`. **Phase 3B live-verified 2026-12-04:** courses/attendance/performance/upcoming-exams answers match `/api/reports/*`; unassigned-course (PH101), cross-faculty (FAC002) and admin-impersonation prompts all refused; zero-course faculty returns explicit note; student + admin regressions pass; 401 without JWT and on direct Python calls. **Phase 3C DONE (2026-12-04): admin live data** — `buildAdminErpContext` provides institutional AGGREGATES only (overview counts/attendance/session, per-course attendance worst-first, per-exam pass-rate/avg/high-low, upcoming exams, department breakdown flagged as field-value-based, active course catalog ≤30). No individual student/faculty records or marks lists ever included. Live-verified: counts/attendance/exam stats match dashboard+reports APIs; personal-data and full-marks-list requests refused; role-isolation confirmed (student 66.7%, faculty CS101-only, faculty institutional question refused); 401s intact.
3. ~~Document upload + RAG pipeline (PyMuPDF → embeddings → FAISS)~~ — **DONE (Phase 4A–4D)**: secure upload, extraction, embeddings, cosine retrieval, page citations, visibility allowlist, relevance floor, maintenance sweep.
4. AI insights endpoints (§13.4) — still pending, subject to the approved SRS.
5. Chat history persistence — in-memory per-user session cache only (survives SPA navigation, cleared on refresh/logout); durable DB persistence still pending a security design.
6. **M5 — AI Read-only Action Proposals & Deep Links: DEFERRED / FUTURE SCOPE** — not designed, implemented, tested, or approved. If ever built: assistant may suggest role-authorized ERP navigation actions only (e.g. View My Attendance, View My Results, Open Student Management); no arbitrary URLs; destination pages must independently enforce auth/RBAC; AI stays read-only — no DB mutations or admin operations.
7. **AI Resume Analyzer (SRS §13.3): DEFERRED / FUTURE SCOPE** — not implemented and removed from current development priorities by scope decision; may be revisited only if explicitly re-approved.

### Phase 3D — AI Assistant Hardening & Depth (M1–M4) DONE (commits `8b277c2`, `6e15e58`)

**M1 – Automated Testing DONE:** `Backend/tests/aiContext.test.js` (role-isolation, scoping, aggregate-only admin, size caps) + `AI-Service/tests/test_chat.py` (pytest: schema validation, assistant/knowledge mode separation, deterministic no-document refusal, Gemini error mapping, internal-secret auth). Backend suites enforce the `campuscore360_test` guard; Python tests are fully mocked (no DB).

**M2 – Intent Expansion DONE:** new intents `enrollment` and `profile`. For students, either intent adds `ctx.enrollment` — a course list derived ONLY from the student's own Attendance/Result records (`Attendance.distinct`/`Result.distinct` on course, joined to Course catalog; ≤20 entries) — because CampusCore360 has **no authoritative Student-Course enrollment relationship** (Student.course is free-text; the slice carries an explicit limitation note). The profile block itself is always included for linked students; `profile` intent additionally triggers the enrollment slice. `student_alerts` gives faculty low-attendance students (<75%, name+studentId only, max 10) strictly within assigned courses. `course_performance` gives admin per-course pass/fail-rate/average aggregates only. Student exam slice now triggers only on exams/general intents; course-performance-only admin asks skip the per-exam results slice unless an explicit results ask is present.

**M3 – Rate Limiting & ERP Context Caching DONE:** `Backend/middleware/aiRateLimit.js` — per-user **per-mode** fixed-window limiter on `POST /api/ai/chat` (composite `userId:mode` keys, fail-closed identity, 429 + `Retry-After`, runs before any DB/Gemini work). Defaults: assistant **20 req/min**, knowledge **10 req/min**, 60s window. `Backend/services/erpContextCache.js` — 30s TTL cache (`AI_ERP_CONTEXT_TTL_MS`) for serialized ERP context only; keys are authoritative scope fingerprints from `resolveContextSignature()` (user id + role + intents + faculty course-ID set / student record `_id`+`updatedAt` / admin aggregate marker) resolved fresh per request — scope changes can never serve stale entries; null signature bypasses cache. `invalidateUser()` implemented (no production callers yet; TTL is the boundary). All tunables documented in `Backend/.env.example`. In-memory only — per-instance limits (documented multi-instance limitation).

**M4 – Adversarial Prompt-Injection Testing DONE:** backend X1–X9 (impersonation, cross-student/course extraction, fake auth claims, signature stability under injection) + Python injection/boundary tests (malicious document chunks stay untrusted data, history/message injection cannot escalate role, forged auth fields rejected, malformed payloads rejected). **Caveat: deterministic structural protections were tested; live Gemini model-behavior resistance was NOT comprehensively verified** (no real API calls in tests).

**Verified test totals:** Backend `node tests/run.js` — **9/9 suites, 208/208 checks**; Python `pytest tests/test_chat.py` — **22/22**.

**Result/Marks Access Policy (2026-12-07):** individual student results/marks are now deterministically restricted to the student's OWN account. `Backend/services/aiChatPolicy.js` (`checkAiChatPolicy`) runs in `routes/ai.js` BEFORE rate limiting, ERP context building, caching and the AI proxy — blocked requests return a polite refusal (`blocked:true`, no Gemini/DB work) in BOTH assistant and knowledge modes. Faculty/admin contexts are aggregate-only: `buildFacultyResultsSlice` no longer returns the `recent` per-student marks list (per-exam aggregates only); admin was already aggregate-only. Cache signatures bumped (`ctxv2`) so pre-fix cached faculty contexts can't be served. Mirrored guard in `AI-Service/app/utils/chat_policy.py` re-checked in `routes/chat.py` before retrieval/Gemini (defense in depth); faculty/admin/student system instructions updated. Tests: `Backend/tests/aiResultPolicy.test.js` (route-level, mocked proxy, 33 checks) + `aiContext.test.js` F5b + Python `test_chat.py` policy parametrized cases. Keep the Node/Python regex sets in sync.

### Phase 2C implementation notes
- `services/gemini_service.py` — google-genai SDK, lazy client, `generate(prompt, role, context, history)`; role system instructions (student/faculty/admin) forbid inventing records; maps history user/assistant→user/model; `asyncio.to_thread` for sync SDK; errors mapped: 401/403→PermissionError, 429→quota, 404→model unavailable, timeout→TimeoutError, other→generic (no key/secret leakage).
- `routes/chat.py` — 501 stub replaced: checks `is_configured()` → 503 if no key; calls generate with `ctx.role` + history; returns `ChatResponse{reply}`.
- `requirements.txt` — `google-genai>=1.0` added (installed in `.venv`).
- `GEMINI_MODEL` configurable via env — **current working value `gemini-3.5-flash-lite`** (gemini-2.0-flash doesn't exist; gemini-2.5-flash deprecated for new users per Google error message).
- **Live-verified 2026-12-04:** real Gemini replies end-to-end (Node JWT → shared-secret → Python → Gemini → ChatResponse) for student/faculty/admin; multi-turn history works; missing-key → 503, bad model → clean error passthrough.

## 6b. Testing & Deployment Status

- **Automated tests: Phase 3D suites exist** — `Backend/tests/` (9 suites, 208 checks: auth middleware, lifecycle/provisioning, email sync, admin ops, last-admin concurrency, recovery CLI, tx detection, AI context isolation + adversarial) run against the isolated `campuscore360_test` database — `helpers.assertTestUri` refuses any other DB. `AI-Service/tests/test_chat.py` (22 pytest checks) uses FastAPI `TestClient` + monkeypatched Gemini/retriever — **no MongoDB connection**. `node tests/run.js` is the Backend entry point. Coverage is AI/auth/account-lifecycle focused — module CRUD endpoints still lack tests.
- Verification so far is manual: curl-based API checks per module + RBAC matrix re-verified live 2026-12-04 (student/faculty/admin allowed+denied cases all correct).
- `npm run build` (Vite production build) passes.
- Backend starts cleanly (`node server.js`), MongoDB connects, all mounted routes respond.
- **Deployment: NOT configured** — local MongoDB URI, open CORS (`app.use(cors())`), weak placeholder JWT_SECRET, no Dockerfile, no HTTPS, no hosting config.

## 7. Database Status

**~100% — MongoDB connects and persists; all models exist and are in use.**

Models (all in `Backend/models/`):
`User` (name,email,password,role[admin|faculty|student],isActive,phone,department,avatar,preferences{theme,notifications,emailAlerts,twoFactorAuth,sessionTimeout,dateFormat,timeFormat}), `Student` (studentId,email unique; **userId→User** link; course [legacy free-text], **enrolledCourses→[Course]**,year:Number,department,attendance,status['Active'|'Inactive']), `Faculty` (facultyId,email unique; **userId→User** link; department/designation/gender/status enums), `Department`, `Program` (→Department), `Semester` (→Program), `AcademicSession`, `Course` (courseCode unique; →Faculty ref; semester enum "Nth Semester"; credits 1-10), `Attendance` (→Student,Course; markedBy→User; status Present|Absent; compound unique student+course+date), `Examination` (→Course; examType, status Scheduled|Completed|Cancelled), `Result` (→Student,Course,Examination; grade A+..F; Pass|Fail; compound unique), `SystemSettings` (singleton: institution name/code/address/contact/academicYear/timezone/language).

- Verified: documents persist and are returned correctly.
- Convention: entity `status` fields use `'Active'/'Inactive'` (Student unified during Module 3). `Student.year` stores Number 1-4; frontend maps to "Nth Year" labels.

## 8. Authentication Status

**✅ COMPLETE (Module 1 done 2026-12-03; password reset added 2026-12-09) — verified end-to-end.**

- ✅ `POST /api/auth/register` — admin-only (`protect` + `authorize("admin")`); self-registration is disabled
- ✅ `POST /api/auth/login` — verifies bcrypt password, returns JWT (1d expiry, payload `{id, role, tv}`) + user object
- ✅ `GET /api/auth/me` — returns current user (protect)
- ✅ `POST /api/auth/logout` — stateless logout ack; client discards token
- ✅ `PUT /api/auth/change-password` — forced/first-login change; bumps `tokenVersion` and returns a fresh JWT
- ✅ `protect` + `authorize` + `optionalProtect` middleware in `middleware/auth.js`
- ✅ Session revocation: `User.tokenVersion` is embedded in every JWT as `tv` and bumped on password change/reset and admin status changes — stale tokens are rejected by `protect`
- ✅ RBAC roles: `admin` (full), `faculty` (own-course scope), `student` (own-data only)
- ✅ Frontend: `services/authService.js`, `context/AuthContext.jsx` (session validation via `/me` on load), `components/ProtectedRoute.jsx`, `components/RoleRoute.jsx`
- ✅ `Login.jsx` calls real API, shows server error messages, loading state
- ✅ `App.jsx`: all ERP routes behind `RoleRoute`; `/login`, `/forgot-password`, `/reset-password` are public
- ✅ `ERPLayout.jsx`: real logout (clears token+user), topbar shows actual user name/role
- ⚠️ Register still accepts any password ≥6 chars; no email verification (fine for academic project)
- ℹ️ CORS: `app.use(cors())` in `server.js` currently allows all origins (dev). Vite dev servers run on `localhost:5173` and `localhost:5174`; restrict origins before deployment.

### Forgot / Reset Password (COMPLETE — live-verified 2026-12-09)

- **Frontend routes:** `/forgot-password` (`ForgotPassword.jsx`) and `/reset-password?token=...` (`ResetPassword.jsx`); both public, outside `ERPLayout`. Login's "Forgot Password?" navigates to `/forgot-password`; successful reset redirects to `/login` with a notice via `location.state`.
- **Backend endpoints:** `POST /api/auth/forgot-password` and `POST /api/auth/reset-password` (`controllers/authController.js`, mounted in `routes/authRoutes.js`).
- **Security design:**
  - Raw token = `crypto.randomBytes(32).toString("hex")`; only its **SHA-256 hash** is stored in the `PasswordResetToken` model (`password_reset_tokens` collection).
  - 30-minute expiry; single use (`usedAt` set on consume); requesting a new link invalidates all older unused tokens for that user.
  - Password reset bumps `tokenVersion` → **all existing sessions/JWTs are revoked**.
  - Generic response ("If this email exists, a reset link has been sent.") for every outcome — prevents user enumeration; mail failures are logged server-side only.
  - Rate limiting (`middleware/authRateLimit.js`, fixed-window per IP): forgot-password 5 req / 5 min, reset-password 10 req / 5 min — overridable via `AUTH_RATE_LIMIT_FORGOT_PASSWORD` / `AUTH_RATE_LIMIT_RESET_PASSWORD` (window via `AUTH_RATE_LIMIT_WINDOW_MS`).
- **Mailer:** `Backend/services/mailer.js` (nodemailer). HTML + plain-text email, `transporter.verify()` runs once at startup (`[mailer] SMTP ready ...` in logs). When `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are unset, the reset link is printed to the backend console instead (dev fallback).

### Environment variables (Backend/.env — never commit real values)

| Variable | Purpose |
|---|---|
| `SMTP_HOST` | SMTP server, e.g. `smtp.gmail.com` |
| `SMTP_PORT` | `587` = STARTTLS (`secure:false`), `465` = implicit TLS (`secure:true`) — mailer picks `secure` automatically from the port |
| `SMTP_USER` | Sender/login address (for Gmail, the account address) |
| `SMTP_PASS` | Gmail **App Password** (16 chars, no spaces) — NOT the account password |
| `MAIL_FROM` | `From:` header, e.g. `"CampusCore360 <you@gmail.com>"` |
| `FRONTEND_URL` | Public frontend URL used to build the `/reset-password?token=...` link (default `http://localhost:5173`) |
| `AUTH_RATE_LIMIT_FORGOT_PASSWORD` / `AUTH_RATE_LIMIT_RESET_PASSWORD` / `AUTH_RATE_LIMIT_WINDOW_MS` | Optional rate-limit overrides (requests per window per IP) |

**Gmail App Password setup:** enable 2-Step Verification on the Google account → https://myaccount.google.com/apppasswords → create an app password (shown as `xxxx xxxx xxxx xxxx`; paste without spaces) → use it as `SMTP_PASS`.

### Setup & troubleshooting

- **Restart the backend after ANY `.env` change** — a stale process keeps the old env. This exact issue caused "reset email not sending": the server was started before SMTP vars were added, so it ran with the console-fallback path. Kill the old `node` process on port 5000 first.
- `dotenv.config()` is the FIRST require in `server.js` — keep it that way so env is loaded before any module reads `process.env`.
- `FRONTEND_URL` must be reachable from the **device opening the email**: `localhost` only works on the same machine — use the laptop's LAN IP (e.g. `http://192.168.x.x:5173`) for phone testing, or the real domain in production.
- Port `587` uses STARTTLS (`secure:false`); port `465` uses implicit TLS (`secure:true`) — `mailer.js` sets `secure: port === 465` automatically.
- Check `Backend/server.log` / console for `[mailer]` lines: `SMTP ready` = good; `SMTP verification FAILED` = bad credentials/host; `Dev reset link` = SMTP not configured.

### Recent changes (2026-12-09)

- **Login fix + forgot/reset password flow:** new public pages `/forgot-password` + `/reset-password`, `forgotPassword`/`resetPassword` in `authService.js`, `forgotPassword`/`resetPassword` controllers, `PasswordResetToken` model, forgot/reset rate limiters, Login.jsx notice + navigation.
- **SMTP mailer:** `services/mailer.js` (nodemailer, HTML+text, startup `verify()`, console fallback), `nodemailer` dependency added.
- **dotenv ordering:** `require("dotenv").config()` moved to line 1 of `server.js` (was after route imports).
- **`.env.example` sanitized:** SMTP/MAIL placeholders only — real credentials must never be committed.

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
- ✅ Forgot/reset password module COMPLETE (2026-12-09): hashed single-use tokens, SMTP mailer, session revocation, rate-limited, live-verified email delivery

## 11. Partially Completed Features

- Response-shape inconsistency across controllers (`{students}`/`{student}` vs `{data}`/`{count}`)
- Faculty course dropdowns filtered client-side via `getMyFaculty`; backend enforces scope regardless

## 12. Pending Features

- Normalize response shapes to `{success, count?, data}`
- Real two-factor authentication (currently a stored preference flag only)
- "Management" role from SRS (dashboards/reports view-only) — not in User.role enum yet
- Faculty↔Student enrollment model (currently Student.course is a free-text string, not a Course ref)
- Remaining AI features: AI insights (§13.4 — pending per SRS); durable server-side chat history (current history is client-sent and sanitized to max 20 messages — no server-side conversation persistence yet); resume analyzer (§13.3) DEFERRED to future scope
- PDF report export (CSV export exists), email notifications, pagination, deployment, strong JWT_SECRET, CORS restriction, input validation layer

## 13. Known Issues

1. Mixed response shapes (`{students}`/`{student}` vs `{data}`/`{count}`) across controllers — frontend already handles both, but normalize eventually.
2. ~~Most module routes lack `authorize` role checks~~ ✅ FIXED (RBAC module, 2026-12-04).
3. `faculty.js` route may still have a stray `console.log` (unverified).
4. JWT_SECRET in `.env` is a weak placeholder — must change for deployment; CORS allows all origins.
5. 2FA toggle in Settings stores a preference only — no actual second-factor flow.
6. ~~Password change does not invalidate existing JWTs~~ ✅ FIXED — `tokenVersion` is bumped on password change/reset/status change and verified in `protect`.

## 14. Development Roadmap

~~Phases 1–8 (SRS §21): frontend, backend, integration, auth/RBAC~~ ✅ COMPLETE

Remaining:
- **Phase 9–10: AI features** — assistant + RAG + companion UI COMPLETE; AI insights (§13.4) NOT STARTED (pending per SRS); resume analyzer (§13.3) DEFERRED to future scope
- **Phase 11: Testing, security, deployment, documentation** — IN PROGRESS (manual verification done; no automation; no deploy config)

## 14a. Master Completion Audit (2026-12-04, fresh code-verified — supersedes earlier ~70–80% estimates)

**Method:** 21 audited areas; COMPLETE=100, PARTIAL=evidence-based %, NOT STARTED≈0. Verified against actual code (routes/models/services/components), SRS docx, git history through `a643ff2`, and prior live API verification. No automated tests exist — "verified" means manual live checks + build/lint.

| Area | % | Basis |
|---|---|---|
| Auth & JWT | 100 | JWT+bcrypt, protect/authorize everywhere, live-verified |
| RBAC (3 roles) | 100 | Server-side scoping verified ×3 roles |
| Dashboard & UI | 100 | Staff+student dashboards, enterprise theme |
| Student Mgmt | 100 | CRUD + auto-ID + RBAC |
| Faculty Mgmt | 100 | CRUD + course-assignment scoping |
| Academics & Courses | 100 | 4 entities + catalog |
| Attendance | 100 | Bulk mark, scoped writes, student self-view |
| Exams & Results | 100 | CRUD + grading + scoping |
| Reports & Settings | 100 | Scoped reports + CSV; profile/system/password |
| Student/Faculty portals | 100 | Portal pages + scoped data |
| Campus AI Assistant | 100 | Phases 1–3 + branding: mode separation, ERP context, Cami mascot, conversation cache, provenance badges — live-verified |
| Knowledge Hub & RAG | 100 | Upload→RAG→citations, visibility allowlist, 0.53 relevance floor, honest refusals |
| Doc lifecycle & maintenance | 85 | Full pipeline + heartbeat locks + orphan sweep + stale recovery; remaining: tombstone GC, Python cache bounding, failed-batch retry |
| Backend API & MongoDB | 90 | All modules mounted; gaps: no pagination, inconsistent response shapes, empty services/validators |
| AI-Service & Gemini | 100 | FastAPI + Gemini + RAG, internal-secret auth, deterministic refusals |
| Frontend responsiveness/consistency | 95 | Responsive + unified Cami branding; minor: no reusable component lib |
| Security & authorization | 70 | Strong authz/RAG boundaries; gaps: open CORS, weak dev JWT_SECRET, no rate limiting, client-selectable doc visibility, no audit log |
| Error handling & performance | 65 | Good UX states; gaps: no pagination/caching, embedding call per message, 50k allowlist cap |
| Automated testing | 0 | Zero test framework — all verification manual |
| Documentation & SRS | 75 | AGENTS.md current/excellent; SRS gaps: resume analyzer, insights, chat persistence, audit log, notifications, PDF export |
| Deployment readiness | 5 | Prod build works; no Docker/HTTPS/CORS lockdown/env validation/CI |

**Weighted overall: (13×100 + 85+90+95+70+65+75 + 0+5) / 21 = 1785/21 ≈ 85%**

| Dimension | Completion |
|---|---|
| College-project feature completion | ~88% (all SRS core + assistant/RAG done; resume analyzer, insights, audit log, notifications, PDF export remain) |
| SRS compliance | ~80% (FR-01–09,11,12 done; FR-10 partial; §13.1–13.2 done; §13.3–13.4 missing; NFR security/deployment partial) |
| Production readiness | ~10% (works locally; hardening + deploy config + tests absent) |
| Frontend / Backend / AI / Security / Testing / Docs / Deploy | 95 / 90 / ~97* / 70 / 0 / 75 / 5 |

\* AI dimension is a qualitative estimate, not a computed mean: all three AI-scoped table rows (Campus AI Assistant, Knowledge Hub & RAG, AI-Service & Gemini) are at 100, but the dimension is discounted slightly for known non-blocking limitations — one embedding API call per knowledge-mode message and the 50k allowlist sweep cap.

## 15. Current Active Module

**Module 12 – Role-Based Access Control: COMPLETE (2026-12-04).**

Done: `userId` ref added to Student & Faculty models (email fallback + lazy link migration, no data loss); `utils/roleAccess.js` helpers; `authorize()` applied to every module route; controller-level scoping — faculty limited to `Course.faculty`-assigned courses (attendance mark/view/update/delete, exams CRUD, results entry/update/delete, attendance+exam reports auto-scoped), students locked to own records (`/me` endpoints + ID checks on `/student/:id`), `/api/reports/students` + `/api/dashboard/stats` admin/faculty only, new `/api/dashboard/student` personal stats. Frontend: `RoleRoute` component, role-filtered sidebar, per-page `canManage` read-only modes, faculty course dropdowns filtered via `getMyFaculty`, Reports admin-only student tab + CSV, Settings admin-only System tab, new student portal (`StudentDashboard`, `MyAttendance`, `MyResults` + `student.css`). Login page redesigned (indigo/violet + gold theme, email input fix).

Verified: curl-tested all 3 roles — admin full access; faculty 403 on students-write/faculty-write/course-write/reports-students + scoped reads; student 403 on all staff endpoints + own-data only + other-student-ID 403. `npm run build` passes.

Test seed: `Backend/seed-rbac-test.js` creates `rbac.admin|faculty|student@test.com` (password `Test@123`) with linked Student/Faculty/Course/Exam/Attendance/Result records for RBAC testing.

**UI Redesign (2026-12-04):** enterprise theme — CSS vars in `App.css` (`--navy #142B4A`, `--royal #2563EB`, `--bg #F4F7FB`); dark navy sidebar (collapse 76px + tooltips, mobile-safe), sticky white topbar (64px, search focus ring, notification dot, profile dropdown → Settings/Logout), flatter stat cards/panels, login page rethemed navy/royal. All 9 module CSS files: page double-padding removed, table `min-width` 800–1000px removed (contained `overflow-x:auto` wrappers kept), compact cells (th 10px/16px, td 11px/13px font), header h1 32→26px. No JSX/API/route changes except `ERPLayout.jsx` (`.erp-brand-text` wrapper + profile dropdown).

## 16. Current Next Task

**Campus AI companion feature merged to `main`. Phase 3D (M1–M4) complete — automated AI/auth/account-lifecycle suites now exist (Backend 9 suites/208 checks, Python 22). Recommended next milestone: extend tests to module CRUD/RBAC endpoints, then §13.4 AI Insights (per approved SRS) → deployment hardening. §13.3 Resume Analyzer is DEFERRED to future scope.**

Priority order after that: module-level API/RBAC test coverage → §13.4 AI Insights → chat persistence design → deployment hardening (JWT secret, CORS, env validation) → 4D remainder (tombstone GC, cache bounding, batch retry).

Recommended priority order for remaining work (updated post-Phase-3D):
1. **Module CRUD + RBAC API tests** — AI/auth/lifecycle covered; students/faculty/attendance/results endpoints still manual-only.
2. **SRS §13.4 AI Insights** — pending per approved SRS. (§13.3 Resume Analyzer deferred to future scope.)
3. **Security hardening for demo/deploy** — strong JWT_SECRET, restrict CORS, helmet (AI rate limiting now done in M3).
4. **Audit log (FR-10)** — Activity model + logging; surface in dashboard.
5. **Deployment** — MongoDB Atlas/auth, env validation, CORS lockdown, HTTPS hosting, CI.
6. **4D remainder** — tombstone GC, Python cache/index-lock bounding, failed-doc batch retry.
7. **ERP polish** — avatar upload, real 2FA, pagination, PDF export, notifications, topbar search, response-shape normalization, express-validator.
8. Chat history persistence (proper security design) — currently in-memory per-user session only.
9. "Management" role (SRS) + student↔course enrollment model (optional scope).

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

## 18a. UI Design System — "Warm Academic Premium" (branch `ui/premium-redesign`)

The frontend was visually redesigned (presentation only — zero functional/API changes). All pages use the token system; hard-coded colors, gradients, glassmorphism, emoji/unicode icons are banned outside the exceptions below.

### Files
- `Frontend/src/styles/tokens.css` — ALL design tokens (imported first in `main.jsx`). Only file allowed to contain raw hex colors.
- `Frontend/src/styles/erp-premium.css` — shared module helpers (`.inline-alert`, `.temp-password-box`, `.table-empty-cell`, `.panel-loading`, spinner, focus rings) scoped under `.erp-content`.
- `Frontend/src/components/ui/` — primitives: `Button`, `Modal`, `Badge`, `StatCard`, `PageHeader`, `Field`, `EmptyState`, `Skeleton` (+ `ui.css`, imported globally in `main.jsx`).
- `Frontend/src/utils/theme.js` — `resolveTheme`/`applyTheme`/`initTheme`; maps stored `preferences.theme` (`light|dark|system`) to `<html data-theme>`, respects `prefers-color-scheme`.
- `Frontend/src/components/ai/icons.jsx` — thin-stroke Lucide wrappers (project standard: `lucide-react`, strokeWidth 1.75).

### Tokens (essentials)
- Light: `--bg #F6F3EC` (warm cream), `--surface #FFF`, `--surface-2 #FBF9F4`, `--border #E4DFD3`, `--ink #14213D`, `--accent #1F4D3A` (forest green), `--accent-soft #E6EFEA`, `--gold #B8893B` (≤3% of UI).
- Dark (`[data-theme="dark"]`): `--bg #0E1210`, `--surface #151A17`, `--accent #5FB38A`, matching neutrals.
- Status colors (`--success/--warning/--danger/--info` + `-soft` variants) are for data meaning only.
- Scale: `--space-1..8` (4–64px), `--r-sm/md/lg/pill`, `--shadow-sm/md` (restrained), `--dur-fast/med`, `--z-*`, type scale `--text-*`, fonts `--font-serif` (Fraunces), `--font-sans` (DM Sans), `--font-mono` (JetBrains Mono, tabular-nums).

### Rules
- Typography: serif for page/section titles + hero numbers; mono+tabular for IDs/timestamps/stats; 11px uppercase muted labels.
- Buttons/inputs: 40px height, 1px `--border`, `--r-md`; focus = 2px accent ring @35%; primary = solid `--accent` + `--on-accent`.
- Cards/panels: 1px `--border`, `--r-lg`, `--shadow-sm` max; tables = hairline row dividers, `--surface-2` sticky headers, no zebra.
- Badges: soft-tinted pill (`-soft` bg + status/accent text) with optional dot.
- Modals: `--surface`, 1px border, `--shadow-md`, overlay `rgba(14,18,16,.5)` no blur; Esc closes.
- Motion: page fade-up 220ms/40ms stagger, stat count-up 600–800ms, hover ≤2px — all disabled under `prefers-reduced-motion`.
- Icons: Lucide only (`lucide-react`); no emoji/unicode glyphs as icons.
- Cami mascot: ONLY chat header/FAB icon (`CamiIcon`) + `/ai-assistant` hero; recolored to forest/ink/cream/gold flat fills in `CampusMascot.jsx`.
- Allowed deps added: `lucide-react`, `framer-motion`, `recharts`. No Tailwind/MUI.
- Exceptions to "no hex": `tokens.css`, `CampusMascot.jsx` SVG fills (on-palette illustration colors), Recharts palette in `Dashboard.jsx`.

### Polish round 2 additions
- `components/ui/ThemeToggle.jsx` — cycles Light → Dark → System (Sun/Moon/Monitor); placed in topbar (persists via `updatePreferences({theme})`, backend merges per-key) and top-right of Login (localStorage only). `utils/theme.js` now caches the *preference* (`cc360-theme-pref`) separately from the resolved theme and dispatches a `cc360:theme` window event on every `applyTheme()` — listen to it to re-read theme-dependent values (e.g. chart colors via `getComputedStyle`). `index.html` has a pre-paint script applying `data-theme`.
- `document.startViewTransition` circular reveal on toggle (origin = button center via `--vt-x/--vt-y`); falls back to the 220ms body color transition; disabled under `prefers-reduced-motion`.
- Nav config lives in `components/layout/navConfig.js` (`NAV_SECTIONS`, `navItemPath`, `filterNavByRole`) — shared by `ERPLayout` sidebar and `components/ui/CommandPalette.jsx` (Ctrl/Cmd+K or the topbar search pill; fuzzy filter, arrows+Enter, Esc, role-filtered pages only).
- Selected-state rule (ONE style everywhere): `--accent-soft` bg + `--accent` text + `inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent)`. Applies to nav active, page tabs, segmented controls, command-palette selection. Semantic status colors (present/absent, pass/fail) unchanged.
- Dark layering: `--bg` (page) < `--chrome` (sidebar+topbar) < `--surface` (cards) < `--raised` (popovers/modals/chat panel). `--shadow-sm/md` include an `inset 0 1px 0 rgba(255,255,255,.04)` top highlight in dark only.
- Atmosphere (restrained): `--glow` = accent @8%, `--grain` = SVG noise data-URI @3% on `body::after` (pointer-events:none). Dark-only radial light at top of page via `body` background-image. Pointer spotlight (`--mx/--my` set by a passive `pointermove` listener in `ERPLayout`, gated on `hover:hover && pointer:fine` + no reduced-motion) on `.dash-hero`, `.dash-snapshot`, `.ai-promo`, `.kh-card`. Login brand panel: line-grid via `currentColor` 5% + oversized "360" outline watermark. HARD LIMITS: single hue, ≤10% alpha, no backdrop-filter, no neon.
- Dashboard hero: today's attendance % when records exist, else overall % with "No attendance marked today"; Recharts `RadialBarChart` gauge colored from CSS vars read on mount + `cc360:theme` events.
- `/ai-assistant`: Cami appears max twice (chat-header live bust (50px mark) + "Cami's mood" card at the TOP of the scope panel (220px stage, live pill below; collapses to a compact row + "What Campus AI can see" disclosure on mobile)); welcome area is text greeting + prompt chips only. Chat is viewport-height (`100dvh`) with internally scrolling messages; assistant bubbles get a tiny Cami avatar on the first message of each reply group.

### Polish round 3 additions (Cami v2 + live reactions)
- **Cami palette v3** (`CampusMascot.jsx`, flat fills only, original pre-recolor shape): head `#3F8F6B`/shade `#2E7656`/highlight `#6FBF98`@60%, torso `#3A8260`/shade `#2A6A4C`, ear pods+arm joints `#2E7656`, hands/feet `#7FCBA4`, visor `#10201A` + rim `#5FB38A`@50%, BIG round WHITE sclera eyes + `#14213D` pupils + white highlights, blush `#E8B98A`@55% (pulses on happy states), mouths `#F6F3EC`, chest emblem gold ring `#D4A85A`/cream/forest check, antenna stem `#2E7656` + gold tip `#D4A85A` + `#F1E3C2` dot, 1px `#1F4D3A`@40% outline on head/torso. Dual-contrast on cream AND dark — no theme overrides.
- **States (18):** idle, greeting, listening, curious, thinking, deepThinking, speaking, happy, done, surprised, confused, encouraging, sleepy, error + wave, heartEyes, celebrate, worried. Eye variants: open/arc/half/wide/heart/star/droopy. Emote particles (SVG heart/sparkle/?/!/z/sweat — no emoji) float up + fade once per state via `.mascot-emote`. Idle: 4.2s blink, 9s head-tilt cycle, eyes follow cursor via `--ex/--ey` (pointer:fine, reduced-motion safe).
- **`components/mascot/reactionEngine.js`** — pure function `{userText, replyText, mode, sources, error, idleMs} → {state, emote, pill}`. Rules: greeting→wave "Hi!", thanks→heartEyes "Happy to help!", send→curious "Hmm…", good-news cues→celebrate, concern cues→encouraging "You've got this", knowledge-mode zero sources/"not found"→confused "Hmm, not found", error→error, idle>60s→sleepy. English + Hinglish keywords. Wired in `CampusAIChat`: send-time state prepended to the listening→thinking→deepThinking(4.2s) sequence; reply maps through engine; 60s idle timer rearms on any interaction (send/focus/clear).
- **Chat header** shows a live `variant="mark"` mascot bust (50px) bound to `mascotState` + `.ai-mascot-pill` speech text (keyed remount = fade). `onMascotState(state, pill)` reports upward — the mood card shows the same live pill text. Pill + mascot are `aria-hidden`; `aria-live` stays on messages only.
- **FAB** (`CampusAIWidget`): 52px `--surface` circle, 1px `--border-strong`, cute mark mascot (62px svg, blinking + cursor-tracking eyes), 12s wiggle+sparkle cycle (reduced-motion off), mascot↔X crossfade via stacked `.ai-fab-icon`s, `data-tooltip` "Ask Campus AI"/"Close Campus AI". No badge (no unread state exists).
- **Dark elevation tokens:** `--bg #0B0F0D` < `--chrome/--sidebar-bg #101512` < `--surface #151B17` < `--surface-2 #1A211C` < `--raised #1B221D`; borders `#232B25`/`#34403A`; ink `#ECEFEA`, ink-2 `#C3C9C1`, muted `#8A958D` (AA on all surfaces). Ambient top radial = accent @7%, spotlight @8% (`--glow`), grain 3%. Zero hex outside `tokens.css` + mascot SVG fills; only gradients are the login line-grid (single-hue 5%) and the radial atmosphere.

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

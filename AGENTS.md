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

**0% — nothing implemented. AI-Service folder does not exist.**

| SRS AI feature | Status |
|---|---|
| Campus AI Assistant (§13.1) | NOT STARTED |
| PDF/Document RAG — FAISS + embeddings + Gemini (§13.2) | NOT STARTED |
| AI Resume Analyzer (§13.3) | NOT STARTED |
| AI Insights / trend explanations (§13.4) | NOT STARTED |

SRS requires: separate Python AI service, server-side API keys only, permission-checked context retrieval. Planned for after core ERP stabilization.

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

**All 12 modules COMPLETE. Latest commit: `d3f33f8` (UI redesign).**

Recommended priority order for remaining work:
1. **Security hardening for demo** — strong JWT_SECRET, restrict CORS to frontend origin, helmet, rate limiting.
2. **Audit log (FR-10)** — Activity model + logging on create/update/delete/auth; surface in dashboard.
3. **Response-shape normalization** — `{success, count?, data}` everywhere.
4. **Validation layer** — express-validator on write endpoints.
5. **Deployment** — MongoDB Atlas, env vars, CORS lockdown, HTTPS hosting.
6. **Nice-to-have ERP polish** — avatar upload, real 2FA, pagination, PDF export, notifications, topbar search, reusable components.
7. **AI features (SRS Phase 9–10)** — only after 1–6 stable.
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

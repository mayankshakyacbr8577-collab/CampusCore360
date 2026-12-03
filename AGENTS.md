# CampusCore360 – Agent Guide & Source of Truth

**Last Updated:** December 3, 2026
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
├── middleware/auth.js      # protect + authorize(...roles)
├── middleware/errorHandler.js  # exists but NOT yet registered in server.js
├── models/                 # 11 Mongoose models (see §7)
├── controllers/            # 9 controllers (auth, student, faculty, academics, course, attendance, examination, result, reports)
├── routes/                 # authRoutes.js (mounted), studentRoutes.js (mounted), + one file per module
├── services/ utils/ validators/  # EMPTY – reserved for future use
└── .env                    # PORT, MONGO_URI, JWT_SECRET (never commit)
```

### Frontend
```
Frontend/src/
├── main.jsx, App.jsx       # Routes; / → /login; ERPLayout wraps all ERP pages
├── App.css, index.css      # Global + ERP styles
├── components/layout/ERPLayout.jsx  # Sidebar + topbar shell
├── pages/
│   ├── Login.jsx           # Login page (UI complete)
│   ├── Dashboard.jsx       # Static dashboard (dummy stats)
│   ├── ModulePage.jsx      # Unused generic placeholder
│   ├── students/students.jsx (+ .css)
│   ├── faculty/faculty.jsx (+ .css)
│   ├── academics/academics.jsx (+ .css)
│   ├── courses/courses.jsx (+ .css)
│   ├── attendance/attendance.jsx (+ .css)
│   ├── examinations/examinations.jsx (+ .css)
│   ├── reports/reports.jsx (+ .css)
│   └── settings/settings.jsx (+ .css)
└── services/studentService.js  # Axios wrapper for /api/students (currently UNUSED by pages)
```

## 5. Current Frontend Status

**UI: ~95% built. Auth integration: DONE. Module APIs: ~5%.**

- All module pages render with professional styling, search/filters, modals, forms — but **every module page still uses local `useState` dummy data only**.
- ✅ `Login.jsx` calls real `/api/auth/login` (done in Module 1).
- ✅ `services/authService.js` + `context/AuthContext.jsx` + `components/ProtectedRoute.jsx` exist and are wired in `App.jsx`.
- ✅ `ERPLayout.jsx` logout clears session; topbar shows real user name/role.
- ❌ `studentService.js` exists but is still never imported by `students.jsx`.
- ❌ No service files for faculty/academics/courses/attendance/exams/results/reports.
- ❌ Dashboard stats are still hardcoded dummy numbers.

## 6. Current Backend Status

**~80% functional — verified live on 2026-12-03.**

- `server.js` mounts ALL routes: `/api/auth`, `/api/students`, `/api/faculty`, `/api/academics`, `/api/courses`, `/api/attendance`, `/api/examinations`, `/api/results`, `/api/reports`, `/api/test`. ✅ (The old audit claim "routes not mounted" is now FIXED.)
- Verified working via curl: register, login (JWT issued), `GET /api/students` CRUD, `GET /api/faculty`, `GET /api/academics/departments`, `GET /api/courses`, `GET /api/reports/students`, `GET /api/test/profile`.
- `middleware/auth.js`: `protect` (JWT verify + user lookup + isActive) and `authorize(...roles)` both work.
- `middleware/errorHandler.js` is registered as the last middleware in `server.js` — errors return consistent `{success:false, message}` JSON.

### Known backend issues
- ~~`reportsController` status bug~~ ✅ FIXED — `Student.status` now uses `'Active'/'Inactive'` like all other models; verified reports return students
- ~~`Student.year` Number vs "Nth Year" strings~~ ✅ resolved — DB stores 1-4, frontend maps labels
- Inconsistent response shapes: studentController uses `{students}` / `{student}`; other controllers use `{data}` / `{count}`.
- Role `authorize` is only on student routes; other modules still allow any authenticated role to mutate data.
- `services/`, `utils/`, `validators/` folders are empty.
- JWT_SECRET in `.env` is a weak placeholder — fine for dev, must change for deployment.
- CORS allows all origins — acceptable for dev.

## 7. Database Status

**~85% — MongoDB connects and persists; all models exist.**

Models (all in `Backend/models/`):
`User` (name,email,password,role[admin|faculty|student],isActive), `Student` (studentId,email unique; course,year:Number,department,attendance,status[active|inactive]), `Faculty` (facultyId,email unique; department/designation/gender/status enums), `Department`, `Program` (→Department), `Semester` (→Program), `AcademicSession`, `Course` (courseCode unique; →Faculty ref; semester enum "Nth Semester"; credits 1-10), `Attendance` (→Student,Course,Faculty; status Present|Absent; compound unique student+course+date), `Examination` (→Course; examType, status enums), `Result` (→Student,Course,Examination; grade A+..F; Pass|Fail; compound unique).

- Verified: documents persist and are returned correctly.
- Inconsistency: `Student.status` is lowercase enum while most other models use `'Active'/'Inactive'` — pick one convention when wiring the frontend.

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
| 11 | Settings | UI shell only | None | N/A | None | NOT STARTED |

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
- Faculty/Courses/Academics/Attendance/Examinations/Results/Reports GET endpoints verified responding
- Full frontend UI for all ERP pages (visual completeness per FRONTEND_CHECKLIST)
- Responsive ERP layout: collapsible sidebar, mobile overlay, topbar
- **Auth module: real login → JWT → protected routes → logout, verified**

## 11. Partially Completed Features

- Authentication (backend done minus /me; frontend not wired)
- Student Management (backend done; frontend local state; service file unused)
- All other ERP modules (backend APIs exist; frontend not connected)
- Error handling (middleware written, not registered)
- Role-based authorization (implemented, only applied to students)

## 12. Pending Features

- Frontend↔backend integration for EVERY module (services + wiring)
- Auth context, protected routes, real logout, user profile in topbar
- `GET /api/auth/me`, secure registration (role restriction)
- Register errorHandler in server.js; consistent `{success,data}` response shape
- Delete dead route files `routes/auth.js`, `routes/students.js`
- Add `authorize` roles to all module routes
- Fix reportsController `'Active'` vs `'active'` bug
- Dashboard real stats API
- Settings module (backend + frontend)
- Results dedicated UI page (if SRS requires)
- AI features (only after core ERP done)
- Deployment, strong JWT_SECRET, CORS restriction, input validation layer

## 13. Known Issues

1. **CRITICAL:** Frontend has zero API integration — app currently runs entirely on dummy data.
2. `reportsController` status-case bug → student reports always empty.
3. `errorHandler` not registered in `server.js`.
4. Dead/broken route files `auth.js`, `students.js` (unmounted).
5. Register allows self-assigning `admin` role.
6. Only student routes enforce roles; all other modules open to any authenticated user.
7. `Student.year` Number vs frontend "Nth Year" strings mismatch.
8. Mixed response shapes (`{students}` vs `{data}`) across controllers.
9. `faculty.js` route has stray `console.log`.
10. Git: `Backend/server.js` has a trivial uncommitted whitespace change (safe to include in next commit).

## 14. Development Roadmap

Order (adjust only for real dependencies):

1. **Authentication & User Management** ← CURRENT
2. Student Management (frontend ↔ `/api/students`)
3. Faculty Management
4. Academics
5. Courses
6. Attendance
7. Examinations
8. Results
9. Reports (+ fix status bug)
10. Dashboard integration (real stats)
11. Settings
12. Final integration & testing pass
13. AI features (per SRS, separate service)
14. Deployment hardening

## 15. Current Active Module

**Module 10 – Dashboard: COMPLETE (2026-12-03).**

Done: created `controllers/dashboardController.js` + `routes/dashboard.js` mounted at `/api/dashboard` (`GET /stats`, protect). Returns `counts` (active students/faculty/courses + departments), `attendance.today` + `attendance.overall` (present/absent/%), `upcomingExams` (next 5 scheduled, course populated), `recentActivity` (latest students/faculty/courses/exams merged, top 8). Created `services/dashboardService.js`; rewrote `Dashboard.jsx` — real stat cards, today's attendance panel with live progress bar, upcoming exams panel, real recent-activity feed with time-ago, quick actions navigate to real routes, welcome uses `useAuth` user name, loading/error states. Added `.erp-panel-stack` to App.css.

Verified: seeded student+course+exam+attendance+result → all 3 endpoints return populated data; cleanup done.

## 16. Current Next Task

**Awaiting user approval → Module 11: Settings** — `settings.jsx` is a UI shell only; no backend exists. Needs decision on scope (profile/password change, system preferences, user management?). Also still pending: role `authorize` cleanup on module routes, response-shape normalization.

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

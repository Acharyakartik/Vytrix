# VyaparOS

**VyaparOS** is a multi-tenant SaaS business operations platform for **General SMBs** (inventory, GST invoicing, sales/purchases, CRM, role-based access control, analytics, and AI-assisted workflows).

This project is built in vertical slices so every feature pairs production engineering patterns with real-world system design principles.

---

## Tech Stack

- **Backend:** Python 3.12, Django 5.2, Django REST Framework, SimpleJWT, `django-cors-headers`, `psycopg`, `redis`
- **Frontend:** React 18, TypeScript, Vite 6, React Router v6, Tailwind CSS 3
- **Database & Cache:** PostgreSQL 16, Redis 7 (via Docker Compose)
- **Testing:** `pytest`, `pytest-django`, DRF `APIClient`, TypeScript compiler (`tsc -b`)

---

## Progress & What Has Been Built

### Step 0 — Project Foundation & Containerized Infrastructure
- **Docker Services (`docker-compose.yml`):** PostgreSQL 16 (`postgres:16-alpine`) and Redis 7 (`redis:7-alpine`) with healthchecks and named persistent volumes.
- **12-Factor Configuration:** Root `.env.example` template and `.env` (git-ignored) loaded by both Django (`python-dotenv`) and Vite (`envDir: ".."`).
- **Dependency Health Check (`apps.core`):** `GET /api/v1/health/` actively checks PostgreSQL (`SELECT 1`) and Redis (`PING`), returning `200 OK` when healthy or `503 Service Unavailable` when degraded.

### Step 1 — Identity, Multi-Tenancy & RBAC (`apps.accounts` + `apps.tenants`)
- **Custom UUID `User` Model:** Email-based authentication (`USERNAME_FIELD = "email"`) with UUID primary keys instead of sequential integer IDs.
- **JWT Auth & Refresh Rotation:** Register, Login, Token Refresh (with `ROTATE_REFRESH_TOKENS = True`), and `/auth/me/` returning the user profile and active business memberships.
- **Multi-Tenant Isolation:**
  - `Business` and `BusinessMember` models with a unique `(business, user)` constraint.
  - `TenantOwnedModel` abstract base class and `TenantManager.for_business(...)` for downstream domain modules.
  - `resolve_business_membership` and `IsBusinessMember` verify the `X-Business-ID` header against the user's `ACTIVE` membership on every tenant-scoped request (preventing IDOR / cross-tenant data leaks).
- **Role-Based Access Control (RBAC):** Supports `OWNER`, `ADMIN`, `MANAGER`, `ACCOUNTANT`, `SALES`, and `INVENTORY` roles; team invites and business profile updates are restricted to `OWNER` / `ADMIN`.
- **React + TypeScript Workspace UI:**
  - API client (`frontend/src/api/client.ts`) that injects `Authorization: Bearer ...` and `X-Business-ID`, and deduplicates `401` token refreshes.
  - Pages for Login & Registration, Business Creation (`/setup`), Workspace Dashboard (`/dashboard`), Team & Roles (`/team`), and Business Settings (`/settings`), plus a live **Active Business Switcher** in the header.

---

## Implemented API Endpoints (`/api/v1/`)

| Endpoint | Method(s) | Auth / Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `/health/` | `GET` | Public | Verify PostgreSQL & Redis connectivity |
| `/auth/register/` | `POST` | Public | Register a new user and issue JWT tokens |
| `/auth/login/` | `POST` | Public | Authenticate by email/password and issue JWT tokens |
| `/auth/refresh/` | `POST` | Refresh token | Rotate and issue a new access token |
| `/auth/me/` | `GET` | Bearer JWT | Get user profile and active business memberships |
| `/businesses/` | `GET`, `POST` | Bearer JWT | List user's businesses or create a new workspace (`OWNER`) |
| `/businesses/current/` | `GET` | Bearer JWT + `X-Business-ID` | Resolve active tenant context and RBAC capabilities |
| `/businesses/{id}/` | `GET`, `PATCH` | Member (`OWNER`/`ADMIN` to edit) | View or update a specific business |
| `/businesses/{id}/members/` | `GET` | Business Member | List members of the business |
| `/businesses/{id}/members/invite/` | `POST` | `OWNER` or `ADMIN` | Add a registered user to the business with a role |

---

## Project Structure

```text
VyaparOS/
├── backend/
│   ├── apps/
│   │   ├── accounts/        # Custom User model, JWT auth endpoints, tests
│   │   ├── core/            # Health check endpoint & smoke tests
│   │   └── tenants/         # Business, BusinessMember, RBAC, tenant isolation
│   ├── config/              # Django 12-factor settings, root URLs, WSGI/ASGI
│   ├── manage.py
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/             # Fetch wrapper with JWT refresh & X-Business-ID
│   │   ├── contexts/        # AuthContext & active business state
│   │   ├── layouts/         # Sidebar + Topbar with business switcher
│   │   ├── pages/           # Auth, SetupBusiness, Dashboard, Team, Settings
│   │   └── types/           # TypeScript API contracts
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml       # PostgreSQL 16 & Redis 7
├── .env.example
└── .gitignore
```

---

## Local Setup & Running (Windows PowerShell)

### 1. Environment & Docker Services
Copy `.env.example` to `.env` if you haven't already, start **Docker Desktop**, and launch PostgreSQL + Redis:
```powershell
Copy-Item .env.example .env
docker compose up -d
docker compose ps
```

### 2. Backend Setup & Run
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```
The API will be available at `http://localhost:8000/api/v1/`.

### 3. Frontend Setup & Run
In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Running Tests & Checks

### Backend (`pytest`)
Run the test suite (uses in-memory SQLite when `USE_SQLITE_FOR_TESTS=1` is set):
```powershell
cd backend
$env:USE_SQLITE_FOR_TESTS="1"
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\pytest.exe -v
```

### Frontend (`tsc` + `vite build`)
```powershell
cd frontend
npm run build
```

---

## Roadmap

- [x] **Step 0:** Project skeleton, Docker Compose (PostgreSQL + Redis), `/api/v1/health/`, React + TypeScript shell
- [x] **Step 1:** Custom UUID `User`, JWT auth + refresh rotation, multi-tenant `Business` isolation, RBAC & Team UI
- [ ] **Step 2:** Product catalog, warehouses, and immutable stock ledger (`select_for_update` concurrency safety)
- [ ] **Step 3:** Customers, suppliers, GST invoicing (line-item snapshots), partial payments, and `Idempotency-Key`
- [ ] **Step 4:** Async workers (`Celery` + `Redis`), dashboard KPI caching, and PDF/alert pipelines
- [ ] **Step 5:** Tenant-scoped AI business assistant and supplier invoice OCR (draft review flow)
- [ ] **Step 6:** Composite indexing, cursor pagination, structured logging, and scaling drills

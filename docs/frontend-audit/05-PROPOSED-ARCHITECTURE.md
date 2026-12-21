# 05 — Proposed Architecture

## 1. Design Philosophy

The proposed architecture is **incremental, not a rewrite**. It preserves the existing working patterns (Axios + React Query + domain API modules) while addressing the HIGH and MEDIUM findings from the audit. The frontend should remain a **Layered Frontend Architecture with domain-scoped API modules** — this pattern is appropriate for VISTRA's scale and should not be replaced with a fashionable alternative.

## 2. Target Folder Structure

```
frontend/src/
│
├── main.jsx                      # Entry: providers + App (unchanged)
├── App.tsx                       # ErrorBoundary + AppRoutes (add route-level ErrorBoundary)
├── index.css
├── vite-env.d.ts
│
├── app/                          # App shell
│   ├── AppRoutes.tsx             # Route definitions (moved from routes/)
│   ├── router.tsx                # Route guard composition
│   └── providers.tsx             # QueryClient, AuthProvider, NotificationProvider, CrossTabSync
│
├── features/                     # Feature-based modules (new primary organization)
│   ├── auth/
│   │   ├── api.ts                # login, logout
│   │   ├── hooks.ts              # useLogin, useLogout, useAuth (shared)
│   │   ├── types.ts              # LoginRequest, LoginStaffResponse, SessionUser
│   │   ├── components/           # LoginForm, PatientLoginForm
│   │   ├── pages/                # StaffLoginPage, PatientLoginPage, PendingRegistration
│   │   └── guards.ts             # ProtectedRoute, ProtectedPatientRoute, GuestRoute, RequireModule
│   │
│   ├── patients/
│   │   ├── api.ts                # patient CRUD, profiles, records, history
│   │   ├── hooks.ts              # usePatientQuery, usePatientRecord, useUpdatePatientProfile
│   │   ├── types.ts              # PatientSchema interfaces
│   │   ├── components/           # PatientForm, PatientList, PatientRecordView
│   │   ├── pages/                # PatientsPage, ViewPatientRecord, PatientProfilePage
│   │   └── guards.ts             # Patient-specific route guards
│   │
│   ├── appointments/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   ├── components/
│   │   └── pages/
│   │
│   ├── medical-records/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   ├── components/
│   │   └── pages/
│   │
│   ├── dental-records/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   ├── components/
│   │   └── pages/
│   │
│   ├── staff/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   ├── components/
│   │   └── pages/
│   │
│   ├── attachments/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   ├── components/
│   │   └── pages/
│   │
│   ├── overview/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   ├── components/
│   │   └── pages/
│   │
│   ├── screening/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   └── pages/
│   │
│   ├── email/
│   │   ├── api.ts
│   │   ├── hooks.ts
│   │   ├── types.ts
│   │   └── pages/
│   │
│   └── audit/
│       ├── api.ts
│       ├── hooks.ts
│       ├── types.ts
│       └── pages/
│
├── components/                   # Shared UI (reorganized)
│   ├── ui/                       # Primitives: Button, Input, Modal, Card, Badge, etc.
│   ├── shared/                   # Cross-domain: StaffPageHeader, PatientPageHeader, VisitTab, Filters
│   └── layout/                   # AdminLayout, PatientLayout, PublicLayout, Sidebar
│
├── lib/                          # Libraries and singletons
│   ├── api/                      # Data access layer
│   │   ├── client.ts             # Axios instance + interceptors (was axios_client.ts)
│   │   ├── resource.ts           # listResource/getResource/sendResource (unchanged)
│   │   ├── errors.ts             # FastAPIValidationError, FastAPIConflictError (unchanged)
│   │   └── config.ts             # API_ENDPOINTS (was ApiConfig.ts)
│   │
│   ├── auth/
│   │   ├── session.ts            # SessionManager (was utils/SessionManager.ts)
│   │   └── syncBus.ts            # Cross-tab sync (was utils/syncBus.ts)
│   │
│   ├── utils/                    # Pure utilities: DateUtils, Formatters, getInitials, joinName
│   │   ├── dateUtils.ts
│   │   ├── formatters.ts
│   │   └── validators.ts         # Zod schemas for forms
│   │
│   └── config.ts                 # Environment variable access (getApiUrl, etc.)
│
├── stores/                       # Global client state (if needed beyond Context)
│   └── authStore.ts              # Optional: Zustand or Context-based auth state
│
├── hooks/                        # Shared custom hooks (not feature-specific)
│   ├── useDebounce.ts
│   ├── useTable.ts               # Extracted from TableContext
│   └── usePaginated.ts           # Extracted from PaginatedContext
│
├── types/                        # Shared TypeScript types (not feature-specific)
│   ├── index.ts
│   └── table.ts
│
├── contexts/                     # React Context providers (renamed from context/)
│   ├── AuthContext.tsx
│   ├── PaginatedContext.ts
│   └── TableContext.tsx
│
└── assets/                       # Images, fonts (unchanged)
```

## 3. Key Architectural Changes

### 3.1 Feature-based organization (features/)

Move from the current mixed structure (pages/ + components/ + hooks/ at root) to a feature-based structure where each domain (patients, appointments, medical-records, etc.) owns its API, hooks, types, components, and pages. This improves:

- **Cohesion**: All code for a feature lives together
- **Findability**: Developers know where to look for patient-related code
- **Extractability**: Features can be extracted into separate packages if needed

**What stays at root:** `components/ui/` (shared primitives), `lib/` (shared libraries), `contexts/` (global providers), `hooks/` (shared hooks), `types/` (shared types).

### 3.2 Consolidated authentication

**Problem (FINDING-M1; FINDING-H2 now fixed):** Duplicate login logic in `UseLogin.ts` and `UsePatientLogin.ts`. Tokens in localStorage. **(FINDING-H2 is FIXED — tokens now live in httpOnly cookies set by the backend; only the non-secret `user` profile is stored client-side. The cookie bullet below is already implemented.)**

**Proposed:**
- Single `useAuthLogin()` hook in `features/auth/hooks.ts` that handles mutation + session storage
- Parameterized by credential transformation (staff ID vs patient ID)
- ~~Evaluate migrating token storage to `httpOnly` cookies~~ Done: `httpOnly` cookies (backend sets/refreshes/clears them; frontend reads nothing), plus a CSRF `Origin` check and cookie-only refresh. A strict CSP is still recommended as defense in depth

### 3.3 Standardized data access layer

**Problem (FINDING-M3, FINDING-L1):** Inconsistent use of `apiClient` vs `resource.ts` helpers. Hardcoded download paths.

**Proposed:**
- All API calls go through `lib/api/resource.ts` helpers OR `lib/api/client.ts` directly — pick one convention and document it
- Add `download` endpoint to `API_ENDPOINTS` in `lib/api/config.ts`
- Remove hardcoded paths from `attachments.api.ts`

### 3.4 Stronger TypeScript typing

**Problem (FINDING-M4, FINDING-L2, FINDING-L11):** `any` usage, `Record<string, unknown>`, manual frontend-backend type sync.

**Proposed:**
- Replace `any` in `TableContext` with proper generics
- Define proper interfaces for medical history, family history, registrations responses
- Investigate auto-generating frontend types from backend OpenAPI spec (backend `/docs` provides OpenAPI JSON)

### 3.5 Route-level error boundaries

**Problem (FINDING-L27):** Single app-level ErrorBoundary means one component error crashes entire app.

**Proposed:**
- Add `RouteErrorBoundary` wrapper in `app/router.tsx` for staff and patient route groups
- Each feature page can optionally have its own error boundary

### 3.6 Overview query optimization

**Problem (FINDING-M6):** Three independent API calls combined in one `useQuery`.

**Proposed:**
- Three separate `useQuery` calls in `features/overview/hooks.ts`
- Component combines results, showing partial data as it arrives

### 3.7 Testing infrastructure

**Problem (FINDING-H1):** No tests.

**Proposed:**
- Add Vitest + React Testing Library for unit/component tests
- Add Playwright for E2E tests on critical paths (login, patient registration, appointment booking)
- Configure test scripts in `package.json`

## 4. Module Dependency Relationships

```
Browser
  │
├── main.jsx
│   ├── QueryClientProvider (TanStack Query)
│   ├── AuthProvider (contexts/AuthContext)
│   │   └── reads session from lib/auth/session.ts
│   ├── NotificationProvider
│   └── CrossTabSync (lib/auth/syncBus.ts)
│
├── App.tsx
│   └── ErrorBoundary → app/AppRoutes
│
├── app/AppRoutes (React Router)
│   ├── Public routes → features/auth/pages + public pages
│   ├── Staff routes (ProtectedRoute) → features/*/pages
│   │   └── RequireModule guard checks STAFF_PERMISSIONS
│   └── Patient routes (ProtectedPatientRoute) → features/patient/pages
│
├── lib/api/client.ts (axios)
│   ├── Requests: browser sends httpOnly auth cookies (withCredentials)
│   └── Response interceptor: 401→refresh, 422→validation, 409→conflict
│
├── lib/api/config.ts (API_ENDPOINTS)
│   └── All /api/v1 endpoint definitions
│
└── features/*/api.ts
    └── imports from lib/api/client.ts, lib/api/resource.ts, lib/api/config.ts
```

## 5. State Ownership

| State Type | Owner | Location |
|------------|-------|----------|
| Server state (patients, appointments, etc.) | TanStack Query | `features/*/hooks.ts` |
| Auth state (user, role; tokens in httpOnly cookies) | Context + localStorage (user profile only) | `contexts/AuthContext.tsx` + `lib/auth/session.ts` |
| UI state (modals, form state, toggles) | Local `useState` | Components |
| Table state (search, filters, pagination) | TableContext | `contexts/TableContext.tsx` |
| Paginated list state | PaginatedContext (6 typed) | `contexts/PaginatedContext.ts` |

## 6. Frontend-Backend Communication

The frontend should **never duplicate backend responsibilities**:

- **Authorization:** Backend enforces via Supabase RLS + JWT `app_metadata.role`. Frontend guards are UX-only.
- **Validation:** Backend validates via Pydantic schemas. Frontend validation (zod) is UX-only.
- **Business logic:** Backend services handle business rules. Frontend only presents and collects data.
- **Data ownership:** Backend is the source of truth. Frontend caches via React Query with appropriate `staleTime`.

Communication flow:
```
Frontend Feature Hook → lib/api/resource.ts → lib/api/client.ts (axios) → Backend /api/v1
                                                      │
                                                      └─ Cookies: httpOnly access/refresh cookies sent by browser
                                                      └─ Interceptor: 401→refresh, 422→validation error, 409→conflict
```

## 7. What Stays Unchanged

The following patterns are working well and should be preserved:

- Axios client with interceptors (well-implemented token refresh deduplication)
- React Query v5 with `refetchOnWindowFocus: false`
- `resource.ts` generic helpers (good abstraction)
- Role-based route guards (ProtectedRoute, ProtectedPatientRoute, RequireModule)
- `SupabaseQueryBuilder` pattern on backend (not frontend concern)
- `ok()` / `or_404()` response helpers on backend (not frontend concern)

# 02 — Current Architecture

## 1. High-Level Architecture Pattern

The VISTRA frontend uses a **layered, domain-oriented architecture** with React 19, React Router, TanStack Query v5, and Axios. It is not a strict Feature-Based Architecture, nor Clean Architecture. It is best described as a **Layered Frontend Architecture with domain-scoped API modules and React Query for server state**.

```
Browser
  │
├─ main.jsx                      # Entry: Providers (Auth, Notification, Query, CrossTabSync)
│
├─ App.tsx                       # ErrorBoundary wrapper
│
├─ AppRoutes.tsx                 # Route definitions (staff / patient / public)
│   ├── ProtectedRoute           # Staff auth + role guard
│   ├── ProtectedPatientRoute    # Patient auth + registration-status guard
│   ├── GuestRoute               # Redirect authenticated away from login
│   ├── PublicRoute              # Redirect unauthenticated away from public
│   └── RequireModule            # Staff module-permission gate
│
├─ layouts/                      # AdminLayout, PatientLayout, PublicLayout
│
├─ pages/                        # Page components (admin/, patient/, public/)
│
├─ components/                   # Shared UI components
│
├─ hooks/                        # Custom React hooks (auth, forms, debounce, etc.)
│   └── query/                   # React Query hooks per domain
│
├─ api/                          # Data access layer
│   ├── axios_client.ts          # Axios instance + interceptors (auth, refresh, error mapping)
│   ├── resource.ts              # Generic listResource/getResource/sendResource
│   ├── *.api.ts                 # Domain API functions (patient, staff, dental, medical, etc.)
│   └── schema/                  # TypeScript interfaces for API contracts
│
├─ repository/                   # View models (map API response → UI model)
│
├─ context/                      # React Context providers (Auth, Paginated, Table)
│
├─ config/                       # API endpoints, route paths, navigation configs
│
├─ types/                        # Shared TypeScript types
│
├─ utils/                        # SessionManager, syncBus, formatters, validators
│
└── types/                       # Domain-specific types
```

## 2. Data Access Layer

### Axios Client (`src/api/axios_client.ts`)

Single Axios instance created with `baseURL` from `getApiUrl()` and `withCredentials: true`, plus default headers `Content-Type: application/json` and `X-Auth-Transport: cookie` (tells the backend to keep tokens out of response bodies). No request interceptor is needed — the browser attaches the `HttpOnly` auth cookies.

**Response interceptor**:
- `401` → attempts silent token refresh by calling `POST /auth/refresh/` with no body (the refresh token comes from its cookie; the response sets new cookies). Deduplicated with `refreshPromise`. On refresh failure, logs the user out and throws.
- `422` → throws `FastAPIValidationError` (with validation detail array).
- `409` → throws `FastAPIConflictError`.

### Generic Resource Helpers (`src/api/resource.ts`)

Three thin wrappers over `apiClient`:
- `listResource<T>(url, filters?, signal?)` — GET collection
- `getResource<T>(url, signal?)` — GET single
- `sendResource<T>(method, url, payload?, signal?)` — POST/PATCH/PUT/DELETE

### Domain API Modules (`src/api/*.api.ts`)

Each domain has a dedicated API file that imports from `resource.ts` and `ApiConfig.ts`:

| File | Domains |
|------|---------|
| `auth.api.ts` | login, logout |
| `patient.api.ts` | patient CRUD, profiles, medical/dental tabs, records, history, family history, vitals, summary, registrations, OCR, profile picture |
| `staff.api.ts` | staff CRUD, access control |
| `appointments.api.ts` | appointment CRUD |
| `dental.api.ts` | dental visit CRUD |
| `medical.api.ts` | medical visit CRUD |
| `overview.api.ts` | overview stats |
| `screening.api.ts` | ML prediction |
| `email.api.ts` | email send |
| `attachments.api.ts` | file upload/download |
| `audit.api.ts` | audit logs |

### API Configuration (`src/config/ApiConfig.ts`)

All endpoints use the `/api/v1` prefix (`API_V1` constant). Endpoints are defined as string templates, some as functions that accept path parameters. Health check is unversioned (`/api/health`) by design.

## 3. Server State Management

### TanStack Query v5

All data fetching uses `@tanstack/react-query`. The `QueryClient` is configured in `main.jsx` with:
- `QueryCache.onError` → shows toast notification
- `MutationCache.onError` → shows toast notification
- `refetchOnWindowFocus: false` on most queries
- `staleTime: 30_000` to `60_000` ms on various queries

### Hook Factories (`src/hooks/query/visitQuery.ts`)

Four factory functions reduce boilerplate:
- `createListQueryHook<F, D>` — paginated list queries
- `createDetailQueryHook<D>` — single record queries by patient+record ID
- `createMutationHook<C, R>` — create mutations
- `createUpdateMutationHook<A, R>` — update mutations

### Domain Query Hooks (`src/hooks/query/*.ts`)

| File | Hooks |
|------|-------|
| `PatientQuery.ts` | `usePatientQuery`, `usePatientDebouncedQuery`, `usePatientRecordSummaryQuery`, `useUpdatePatientProfile`, `usePatientMedicalTabQuery`, `usePatientDentalTabQuery`, `usePatientMedicalDentalSummaryQuery`, `usePatientMedicalRecordQuery`, `usePatientDentalRecordQuery`, `usePatientMedicalHistoryQuery`, `usePatientFamilyHistoryQuery`, `useMyProfileQuery`, `usePatientLatestVitalSignsQuery`, `usePatientRegistrationsQuery`, `useReviewPatientRegistration` |
| `StaffQuery.ts` | `useStaffList`, `useDeleteStaff`, `useCreateStaff`, `useUpdateStaffAccess` |
| `AppointmentQuery.ts` | `useCreateAppointment`, `useAppointmentQuery`, `useAppointmentByIdQuery`, `useUpdateAppointment` |
| `DentalQuery.ts` | `useCreateDentalVisit`, `useDentalQuery`, `useDentalVisitDetail`, `useUpdateDentalVisit` |
| `MedicalQuery.ts` | `useCreateMedicalVisit`, `useMedicalQuery`, `useMedicalVisitDetail`, `useUpdateMedicalVisit` |
| `OverviewQuery.ts` | `useOverviewData` (combined appointments + medical + dental), `useOverviewStats` |
| `ScreeningQuery.ts` | `useScreeningPredictionQuery` |

## 4. View Models / Repository Layer (`src/repository/*.ts`)

Each domain has a model class that maps raw API response data to a typed UI model with helper methods:

| File | Model |
|------|-------|
| `StaffModel.ts` | `StaffModel` — `getDisplayName()`, `getFullName()`, `getInitials()` |
| `PatientModel.ts` | Patient view model |
| `AppointmentModel.ts` | Appointment view model |
| `DentalModel.ts` | Dental view model |
| `MedicalModel.ts` | Medical view model |
| `PatientDentalModel.ts` | Patient dental view model |
| `PatientMedicalModel.ts` | Patient medical view model |
| `PatientMedicalDentalModel.ts` | Combined view model |
| `ScreeningModel.ts` | Screening view model |
| `OverviewModel.ts` | Overview view model |

## 5. Authentication & Session Management

### Cookie auth design (FINDING-H2 fix)

Access and refresh tokens are stored in **httpOnly cookies** set by the backend. Page JavaScript never reads or writes them.

- **Login** (`POST /auth/login/`): web requests (`X-Auth-Transport: cookie` or `Origin`) receive `success` and `user` in the body; tokens go only into `Set-Cookie`. Bearer clients (Postman, scripts, mobile) still get tokens in the body.
- **Cookies**: `access_token` and `refresh_token`, both `HttpOnly`, `Path=/`, `Secure` in prod, `SameSite` from `AUTH_COOKIE_SAMESITE` — `lax` in prod, `none` + `Secure` in local dev (the dev web app on `localhost:5173` and API on `127.0.0.1:8000` are different sites).
- **Refresh** (`POST /auth/refresh/`): reads `refresh_token` from the body if present, otherwise from the cookie. Body tokens are returned only to callers that supplied the body token; a cookie-sourced refresh returns `{"success": true}` and sets new cookies.
- **Logout** (`POST /auth/logout/`): revokes the session, then clears both cookies.
- **Backend read order**: `get_access_token` (`backend/app/config/auth_cookies.py`) checks `Authorization: Bearer` first, then the `access_token` cookie. `get_current_user` and `get_supabase_for_user` both depend on it.
- **CSRF guard**: `backend/app/main.py` rejects unsafe methods (POST/PUT/PATCH/DELETE) with an `Origin` header that is not the configured frontend (403). Requests without `Origin` pass. In dev, `localhost` and `127.0.0.1` on the frontend port are both allowed.

### SessionManager (`src/utils/SessionManager.ts`)

Stores one key in **localStorage** (shared across tabs):
- `user` (SessionUser: id, user_id, email, role) — non-secret profile used for UI state and route guards

Exposes: `setLogin(user)`, `getUser()`, `isAuthenticated()`, `getRole()`, `isStaff()`, `isPatientLike()`, `logout()`.

`setLogin` and `logout` broadcast an `auth-changed` message via `syncBus`. No token is stored client-side.

### AuthContext (`src/context/AuthContext.tsx`)

Provides: `user`, `isAuthenticated`, `isStaff`, `logout()`. Listens to `syncBus` for cross-tab auth changes. Initial state read from `sessionManager.getUser()`.

### Token Refresh

Handled in `axios_client.ts` response interceptor:
- `401` on non-login endpoint → silent `POST /auth/refresh/` with `withCredentials: true` and no body; the backend rotates the cookies
- Concurrent 401s are deduplicated via `refreshPromise`
- Refresh failure → `sessionManager.logout()` → redirects to login

### Route Guards

| Guard | Purpose | Behavior |
|-------|---------|----------|
| `ProtectedRoute` | Staff routes | Requires authentication + staff role; redirects non-staff to patient dashboard |
| `ProtectedPatientRoute` | Patient routes | Requires authentication + patient-like role + checks `registration-status` (must be "approved"); redirects to `/patient/pending` if not approved |
| `GuestRoute` | Login/register | Redirects authenticated users to their dashboard |
| `PublicRoute` | Public pages | Redirects authenticated users to staff overview |
| `RequireModule` | Staff module gates | Checks `STAFF_PERMISSIONS.<module>_module` flag; renders `PageNotFound` if missing |

## 6. Routing Architecture

React Router `BrowserRouter` with `Routes`/`Route`. Three top-level groupings:

1. **Public** (`PublicLayout`): `/` (landing), `*` (404)
2. **Staff** (`ProtectedRoute` → `AdminLayout`): `/staff/*` with module-gated sub-routes
3. **Patient** (`ProtectedPatientRoute` → `PatientLayout`): `/patient/*`

Route path constants are defined in `src/config/RoutePaths.ts` as a nested `ROUTES` object. Navigation configs for sidebars are in `src/config/Routes.js` (admin) and `src/config/PatientRoutes.ts` (patient).

### Staff Routes
- `/staff` — landing
- `/staff/login` — login
- `/staff/dashboard/overview` — overview
- `/staff/dashboard/medical` — medical records (module-gated)
- `/staff/medical/new` — create medical record (module-gated)
- `/staff/medical/view/:patientId/:medicalId` — view medical record (module-gated)
- `/staff/dashboard/dental` — dental records (module-gated)
- `/staff/dental/new` — create dental record (module-gated)
- `/staff/dental/view/:patientId/:dentalId` — view dental record (module-gated)
- `/staff/dashboard/appointments` — appointments (module-gated)
- `/staff/appointments/view/:patientId/:appointmentId` — view appointment (module-gated)
- `/staff/dashboard/patients` — patient management (module-gated)
- `/staff/dashboard/registrations` — pending patient registrations (module-gated)
- `/staff/dashboard/account-requests` — account requests (module-gated)
- `/staff/dashboard/Access-Control-Management/roles` — role management (module-gated)
- `/staff/dashboard/Access-Control-Management/activity-logs` — activity logs (module-gated)
- `/staff/patients/new` — new patient record (module-gated)
- `/staff/patients/record/:id` — view patient record (module-gated)

### Patient Routes
- `/patient/login` — login
- `/patient/register` — self-registration
- `/patient/pending` — pending registration status
- `/patient/dashboard/overview` — overview
- `/patient/dashboard/appointments` — appointments
- `/patient/appointments/book` — book appointment
- `/patient/appointments/view/:appointmentId` — view appointment
- `/patient/dashboard/medical` — medical records
- `/patient/dashboard/medical/view/:medicalId` — view medical record
- `/patient/dashboard/dental` — dental records
- `/patient/dashboard/dental/view/:dentalId` — view dental record
- `/patient/profile` — profile

## 7. Layouts

| Layout | Used By | Contents |
|--------|---------|----------|
| `PublicLayout.jsx` | Public pages | Navbar + Outlet |
| `AdminLayout.tsx` | Staff pages | Sidebar + StaffPageHeader + Outlet + Footer + ToastContainer |
| `PatientLayout.tsx` | Patient pages | PatientSidebar + PatientPageHeader + Outlet |

Both Admin and Patient layouts conditionally hide the header on certain record-view paths (`HIDDEN_HEADER_PATHS`).

## 8. Cross-Tab Sync (`src/utils/syncBus.ts`)

Uses three mechanisms for cross-tab communication:
1. `BroadcastChannel` ("vistra-sync")
2. `window.dispatchEvent(new CustomEvent("vistra:sync", ...))` for same-tab
3. `localStorage` set/remove trick for storage event fallback

Used by `SessionManager` to broadcast `auth-changed` messages, and by `AuthProvider` to re-sync user state.

## 9. Form Handling

- `react-hook-form` + `zod` for form management and validation (per AGENTS.md)
- `useLoginForm()` and `usePatientLoginForm()` provide form state + validation
- Custom components: `InputCollection.jsx`, `TextField.jsx`, `CheckboxRow.jsx`, `EditableRowsTable.jsx`, `NewPatientValidation.jsx`

## 10. Diagrams

### Data Flow — API Request

```mermaid
sequenceDiagram
    participant C as Component
    participant H as React Query Hook
    participant A as Domain API (*.api.ts)
    participant R as resource.ts
    participant X as axios_client.ts
    participant B as Backend /api/v1

    C->>H: useQuery / useMutation
    H->>A: getAllPatientProfiles(filters)
    A->>R: listResource(url, filters)
    R->>X: apiClient(url, {method, params, signal})
    X->>X: Browser attaches httpOnly auth cookies (withCredentials)
    X->>B: HTTP request
    B-->>X: HTTP response (200 / 401 / 422 / 409)
    X->>X: Response interceptor: handle 401 refresh, 422→validation error, 409→conflict
    X-->>R: {response, data}
    R-->>A: {response, data}
    A-->>H: data
    H-->>C: query result
```

### Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant L as Login Page
    participant H as useLogin hook
    participant A as auth.api.ts
    participant X as axios_client.ts
    participant S as SessionManager
    participant B as Backend

    U->>L: Enter credentials
    L->>H: login(credentials)
    H->>A: login(request)
    A->>X: sendResource("POST", /auth/login/, request)
    X->>B: POST /auth/login/ (X-Auth-Transport: cookie)
    B-->>X: Set-Cookie: access_token, refresh_token (httpOnly) + {success, user}
    X-->>A: data
    A-->>H: data
    H->>S: setLogin(user)
    S->>S: localStorage user + broadcast auth-changed
    H-->>L: success
    L->>Router: Navigate to dashboard
```

### Token Refresh on 401

```mermaid
sequenceDiagram
    participant C as Component/Hook
    participant X as axios_client.ts
    participant B as Backend
    participant S as SessionManager

    C->>X: API request (cookie sent by browser)
    X->>B: HTTP request
    B-->>X: 401 Unauthorized
    X->>X: Check _retry flag, check refreshPromise
    X->>B: POST /auth/refresh/ (no body; refresh_token cookie)
    B-->>X: {success: true} + Set-Cookie: new access/refresh tokens
    X->>X: Retry original request (new cookies attached by browser)
    X-->>C: Successful response
```

## 11. Architecture Assessment

| Aspect | Assessment |
|--------|------------|
| Pattern | Layered Frontend Architecture with domain API modules |
| Separation of concerns | Partially followed — API layer separated, but some business logic leaks into components/hooks |
| Server state | TanStack Query v5 — well-implemented with factories |
| Auth | httpOnly cookie-based (FINDING-H2 fixed) with cookie-only auto-refresh; `user` profile in localStorage; cross-tab sync |
| Routing | React Router with role-based guards and module gates |
| Forms | react-hook-form + zod |
| Styling | Tailwind CSS |
| TypeScript | Partial (mixed .ts/.tsx/.js/.jsx; ESLint only covers JS) |
| Testing | None configured |

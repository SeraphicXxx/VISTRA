# 03 — Detailed Findings

This document presents the detailed code audit findings, organized by the audit categories from Section 4. Every finding is supported by actual source code with file paths and line references.

## 4.1 Project Structure and Organization

### FINDING-01: Hybrid language mix (.ts/.tsx/.js/.jsx) with inconsistent lint coverage

**Severity:** MEDIUM  
**Category:** Project organization  
**Affected Files:** `../../frontend/src` (entire tree)

**Observed Implementation:** The frontend contains a mix of TypeScript (`.ts`, `.tsx`) and JavaScript (`.js`, `.jsx`) files. ESLint configuration (`eslint.config.js`) only lints `**/*.{js,jsx}` files. TypeScript files are type-checked via `tsc --noEmit` but not linted by ESLint.

**Problem:** Inconsistent linting means JavaScript files get ESLint rules while TypeScript files only get type checking. This creates a gap in code quality enforcement for the TypeScript portion of the codebase.

**Potential Consequence:** Style inconsistencies, missed lint errors in TypeScript files, and difficulty enforcing coding standards uniformly.

**Evidence:** 
- `eslint.config.js` line 10: `files: ['**/*.{js,jsx}']`
- `../../frontend/src/components/VisitTab.tsx` (TypeScript) vs `../../frontend/src/components/editModal.jsx` (JavaScript) coexist in the same directory
- `../../frontend/src/utils/NewPatientUtils.jsx` and `../../frontend/src/utils/patientHelpers.tsx` are both utility files with different extensions

**Recommended Improvement:** Either convert all `.jsx`/`.js` files to `.tsx`/`.ts`, or extend ESLint to cover TypeScript files with `@typescript-eslint/parser` and `@typescript-eslint/eslint-plugin`.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

### FINDING-02: No dedicated testing framework configured

**Severity:** HIGH  
**Category:** Testing  
**Affected Files:** `../../frontend/package.json`

**Observed Implementation:** `package.json` `devDependencies` contains no testing library (no Jest, Vitest, Playwright, Cypress, or React Testing Library). The only test-related script is `lint` (ESLint) and `typecheck` (tsc).

**Problem:** There is no automated test infrastructure for unit, component, or integration testing.

**Potential Consequence:** Regressions can only be caught manually. Refactoring is higher risk. No test-driven development is possible.

**Evidence:** `../../frontend/package.json` lines 35-50 — `devDependencies` lists only eslint, typescript, vite, tailwind, postcss, autoprefixer, globals, and type definitions.

**Recommended Improvement:** Add a testing framework (Vitest or Jest + React Testing Library) and configure test scripts. Add E2E testing (Playwright or Cypress) for critical workflows.

**Implementation Priority:** HIGH  
**Estimated Complexity:** MEDIUM

---

### FINDING-03: Feature separation is partial — components directory is a flat bucket

**Severity:** MEDIUM  
**Category:** Feature separation  
**Affected Files:** `../../frontend/src/components` (48 entries)

**Observed Implementation:** The `components/` directory contains a mix of domain-specific subdirectories (`appointments/`, `dental/`, `legal/`, `login/`, `medical/`, `notifications/`, `patients/`, `register/`, `table/`) and flat shared components (`Button.tsx`, `Card.tsx`, `Modal.jsx`, `Filters.tsx`, etc.) at the root level.

**Problem:** Domain-specific components are scattered between subdirectories and the flat root. There is no clear boundary between "shared UI primitives" and "domain-specific components."

**Potential Consequence:** Difficulty finding components, risk of duplicating UI implementations, unclear import boundaries.

**Evidence:** `../../frontend/src/components` listing shows 40+ files at root level alongside 9 subdirectories.

**Recommended Improvement:** Reorganize into `components/ui/` (shared primitives), `components/shared/` (cross-domain composites), and keep domain components in their feature subdirectories. Move flat domain-specific components into appropriate subdirectories.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

## 4.2 Component Architecture

### FINDING-04: Some components handle API requests directly instead of through hooks — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Component architecture  
**Affected Files:** `../../frontend/src/pages/admin/patients/patientsTab.tsx`, `../../frontend/src/hooks/query/OverviewQuery.ts`

**Observed Implementation:** The only case this finding describes is `OverviewQuery.ts`. It called three APIs (`getAllAppointments`, `getMedicalVisit`, `getDentalVisit`) in a single `useQuery` and combined the results. The other listed file, `patientsTab.tsx`, was not described here.

**Problem:** Combining multiple independent API calls into a single query meant all three failed or succeeded together. Partial failures were not handled.

**Potential Consequence:** If the medical endpoint was slow or failed, the whole overview query showed a loading or error state even when appointments and dental data could have been shown.

**Evidence:** `../../frontend/src/hooks/query/OverviewQuery.ts` lines 13-43 at audit time — `Promise.all([getAllAppointments, getMedicalVisit, getDentalVisit])` in a single queryFn.

**Recommended Improvement:** Use separate React Query queries for each domain and combine results in the component.

**Resolution (2026-12-09):** `useOverviewData` was split into three queries — `useOverviewAppointments`, `useOverviewMedical` and `useOverviewDental` (see FINDING-25). Each panel now loads and retries on its own. `frontend` build passes. `patientsTab.tsx` was not reviewed again. Matches FINDING-M12 in `04-RISK-ASSESSMENT.md`.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

### FINDING-05: TableContext is a monolithic context with 300+ lines — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Component architecture  
**Affected Files:** `../../frontend/src/context/TableContext.tsx` (330 lines)

**Observed Implementation:** `TableContext.tsx` is a single 330-line file that manages search, filters, pagination, page navigation, and query execution for tables. It uses refs to avoid stale closures.

**Problem:** While well-structured internally, this is a large context that combines multiple concerns (search, filter, pagination, execution). It is generic but complex.

**Potential Consequence:** Hard to extend with new table features (sorting, column visibility, export). The context value type uses `any` for the generic parameter in some places.

**Evidence:** `../../frontend/src/context/TableContext.tsx` — `createContext<TableContextValue<any> | undefined>` at line 38.

**Recommended Improvement:** Consider splitting into smaller contexts or hooks (useTableSearch, useTablePagination, useTableFilters). Replace `any` with proper generics.

**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM  
**Resolution (2026-12-23):** Split into focused hooks in `src/context/table/`: `useTableFilters` (search and filters), `useTablePagination` (page state and navigation), `useTableQueryRunner` (stable `runQuery` over one state ref) and shared `types.ts`. `TableContext.tsx` is now 118 lines and only composes the hooks. `TableProvider`, `useTableContext` and the `Filters` type keep the same API, so `Filters.tsx` and `TableDesignPreset.tsx` needed no edits. The context is created as `TableContextValue<unknown> | undefined`; `TableProvider<T>` and `useTableContext<T>()` carry the row type, so no `any` remains.  
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser. Matches FINDING-M11 in `04-RISK-ASSESSMENT.md`.

---

## 4.3 Hooks and Application Logic

### FINDING-06: Duplicate login logic across useLogin and usePatientLogin — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Hooks  
**Affected Files:** `../../frontend/src/hooks/UseLogin.ts`, `../../frontend/src/hooks/UsePatientLogin.ts`

**Observed Implementation:** Both `useLogin()` and `usePatientLogin()` implement nearly identical mutation logic:
- Call `login()` from `auth.api.ts`
- On success: `sessionManager.setLogin(data.user)` (tokens arrive as httpOnly cookies)
- Error handling: `axios.isAxiosError(mutation.error) ? ...`

The only difference is the form state interface (`LoginRequest` vs `PatientLoginFormState`) and field names.

**Problem:** Duplicated authentication logic. Changes to login behavior must be made in two places.

**Potential Consequence:** Inconsistent login behavior between staff and patient portals. Bug fixes in one may not propagate to the other.

**Evidence:** 
- `UseLogin.ts` lines 21-53: mutation with `sessionManager.setLogin`
- `UsePatientLogin.ts` lines 17-42: identical mutation pattern

**Recommended Improvement:** Extract a shared `useAuthLogin()` hook that handles the mutation and session storage, parameterized by the credential transformation function.

**Resolution:** Added `useAuthLogin` in `frontend/src/hooks/UseAuthLogin.ts`. It owns the mutation, `sessionManager.setLogin(data.user)`, and the error message. `useLogin` passes the staff mapping (`email` → `identifier`, `on_duty` default `false`); `usePatientLogin` passes the request as-is. Both hooks keep their original return shape, and `PATIENT_ID_PATTERN` stays exported for ID validation.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW

---

### FINDING-07: visitQuery.ts hook factories are under-documented and have type weaknesses

**Severity:** LOW  
**Category:** Hooks  
**Affected Files:** `../../frontend/src/hooks/query/visitQuery.ts`

**Observed Implementation:** `createListQueryHook`, `createDetailQueryHook`, `createMutationHook`, `createUpdateMutationHook` are factory functions that generate React Query hooks. The `ClientResult<T>` interface uses `response: unknown` (line 6), losing type information.

**Problem:** `response: unknown` in `ClientResult` means the raw Axios response is untyped. Type safety is partially lost at the factory boundary.

**Potential Consequence:** Type errors may slip through when using factory-generated hooks with new API endpoints.

**Evidence:** `visitQuery.ts` line 6: `response: unknown;`

**Recommended Improvement:** Type the `response` field properly or remove it if not needed. Add JSDoc documentation for each factory.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

## 4.4 API Integration and Data Access

### FINDING-08: Centralized axios client with token refresh — well implemented

**Severity:** N/A (Strength)  
**Category:** API integration  
**Affected Files:** `../../frontend/src/api/axios_client.ts`

**Observed Implementation:** Single Axios instance with:
- `withCredentials: true` — the browser sends the httpOnly auth cookies on every request; no request interceptor injects a `Bearer` header
- Response interceptor: handles 401 (silent cookie refresh with deduplication), 422 (validation error), 409 (conflict error)
- `apiClient<T>()` wrapper returns `{response, data}`

**Assessment:** This is a well-implemented data access layer. The token refresh deduplication (`refreshPromise`) prevents concurrent refresh races. (Updated after FINDING-14 fix: tokens moved from `localStorage` to httpOnly cookies, so the former Bearer request interceptor was removed.)

**Evidence:** `axios_client.ts` lines 54-142.

---

### FINDING-09: Inconsistent use of apiClient vs resource helpers across API files — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** API integration  
**Affected Files:** `../../frontend/src/api/patient.api.ts`, `../../frontend/src/api/attachments.api.ts`, `../../frontend/src/api/overview.api.ts`

**Observed Implementation:** Some API files use `resource.ts` helpers (`getResource`, `listResource`, `sendResource`), while others use `apiClient` directly:
- `patient.api.ts`: Uses `apiClient` directly for profile picture (lines 22, 61, 86) and registration review (line 264); uses `resource.ts` for all others, including registrations (lines 250-261)
- `attachments.api.ts`: Uses `apiClient` directly for all calls (lines 36, 65, 78, 90)
- `overview.api.ts`: Uses `apiClient` directly (line 7)

**Problem:** Inconsistent abstraction layer. Some endpoints use the generic resource helpers, others bypass them.

**Potential Consequence:** Inconsistent error handling, request configuration, and response parsing across endpoints.

**Evidence:** 
- `patient.api.ts` line 22: `apiClient<...>(...)` directly
- `patient.api.ts` line 120: `listResource<...>(...)` via resource
- `attachments.api.ts` line 36: `apiClient<UploadAttachmentResponse>(...)` directly
- `overview.api.ts` line 7: `apiClient<ApiResponse<OverviewStatsSchema>>(...)` directly

**Recommended Improvement:** Standardize on either `resource.ts` helpers or `apiClient` for all API calls. Document when direct `apiClient` usage is justified (e.g., multipart/form-data, blob responses).

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM  
**Resolution (2026-12-23):** Moved the avoidable bypasses onto the `resource.ts` helpers: `getOverviewStats` (`overview.api.ts`) now uses `getResource`; `getAttachmentsByAppointment` and `getMyAttachments` (`attachments.api.ts`) now use `listResource` with `{ appointment_id }` query params; `reviewPatientRegistration` (`patient.api.ts`) now uses `sendResource("PATCH", ...)`. Direct `apiClient` calls remain only for multipart uploads (`patient.api.ts` profile picture upload, `attachments.api.ts` attachment upload) and blob downloads (`patient.api.ts` profile picture fetches, `attachments.api.ts` download). Those cases need request or response options that the helpers do not take. Both paths call the same `apiClient`, so error handling and interceptors were already the same; the issue was convention only.
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser. Matches FINDING-M3 in `04-RISK-ASSESSMENT.md`.

---

### FINDING-10: Some API responses typed as `Record<string, unknown>` or `any` — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Type safety  
**Affected Files:** `../../frontend/src/api/patient.api.ts`, `../../frontend/src/hooks/query/PatientQuery.ts`

**Observed Implementation:** 
- `getPatientMedicalHistory` returns `ApiResponse<Record<string, unknown>>` (line 195)
- `getPatientFamilyHistory` returns `ApiResponse<Record<string, unknown>>` (line 213)
- `usePatientRegistrationsQuery` uses `(data as any)?.data ?? data ?? []` (line 192)

**Problem:** Weak typing on medical history, family history, and registrations endpoints. `any` usage bypasses type checking.

**Potential Consequence:** Runtime errors when accessing properties on these objects. No IntelliSense support. Refactoring is riskier.

**Evidence:** 
- `patient.api.ts` line 195: `getResource<ApiResponse<Record<string, unknown>>>`
- `PatientQuery.ts` line 192: `return (data as any)?.data ?? data ?? [];`

**Recommended Improvement:** Define proper TypeScript interfaces for medical history, family history, and registration responses. Replace `any` with typed access.

**Resolution:** Added `MedicalHistory` and `FamilyHistory` interfaces to `frontend/src/api/schema/PatientSchema.ts`. `MedicalHistory` uses the `MEDICAL_HISTORY` columns; `FamilyHistory` mirrors the live `FAMILY_MEDICAL_HISTORY` row, which has one jsonb column, `conditions`, that holds the list of conditions. `getPatientMedicalHistory` and `getPatientFamilyHistory` in `patient.api.ts` use them. `patient.sample.ts` re-exports the same types, `profile.tsx` maps the response directly, and `FamilyHistoryTab` shows the conditions list. The `as any` in `usePatientRegistrationsQuery` was already removed before this fix.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW

---

### FINDING-11: Hardcoded API path in attachments.api.ts download function

**Severity:** MEDIUM  
**Category:** API integration  
**Affected Files:** `../../frontend/src/api/attachments.api.ts`

**Observed Implementation:** `getAttachmentDownloadUrl` constructs URL using `getApiUrl()` + hardcoded path `/api/v1/attachments/patient/download/${attachmentId}`. `downloadAttachment` uses hardcoded `/api/v1/attachments/patient/download/${attachmentId}` without `getApiUrl()`.

**Problem:** The download endpoint path is not defined in `API_ENDPOINTS` in `ApiConfig.ts`. One function uses `getApiUrl()`, the other uses a relative path.

**Potential Consequence:** If the API version prefix changes, download functions break. Inconsistent URL construction.

**Evidence:** `attachments.api.ts` lines 84-86 and 88-93.

**Recommended Improvement:** Add `download: (attachmentId: string) => ...` to `API_ENDPOINTS.attachment` in `ApiConfig.ts` and use it consistently.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

## 4.5 State Management

### FINDING-12: Three distinct state categories are appropriately separated

**Severity:** N/A (Strength)  
**Category:** State management  
**Affected Files:** Multiple

**Observed Implementation:**
- **Local UI state:** `useState` in components (modals, form state, toggles)
- **Global client state:** `AuthContext` (auth), `TableContext` (table pagination), `PaginatedContext` (6 typed paginated contexts)
- **Server state:** TanStack Query v5 with domain-specific hooks

**Assessment:** State is appropriately categorized. Server state is in React Query, UI state is local/context, and auth state is in AuthContext (tokens are httpOnly cookies; only the non-secret user profile is kept in localStorage).

**Evidence:** `AuthContext.tsx`, `TableContext.tsx`, `PaginatedContext.ts`, `hooks/query/*.ts`.

---

### FINDING-13: PaginatedContext creates 6 nearly identical contexts via factory

**Severity:** LOW  
**Category:** State management  
**Affected Files:** `../../frontend/src/context/PaginatedContext.ts`

**Observed Implementation:** `PaginatedContext.ts` uses `createPaginatedContext<T>()` factory to create 6 typed contexts: PatientProvider, AppointmentProvider, DentalProvider, MedicalProvider, PatientMedicalTabProvider, PatientDentalTabProvider.

**Problem:** While the factory reduces code duplication, having 6 separate context providers means 6 separate context values that consumers must wrap themselves. This could lead to provider nesting complexity.

**Potential Consequence:** Wrapper hell when multiple paginated contexts are needed on the same page.

**Evidence:** `PaginatedContext.ts` lines 9-37 — 6 separate `export const { Provider: ..., usePaginatedContext: ... }` declarations.

**Recommended Improvement:** Consider a single `PaginatedProvider` with a key-based context, or a hook that accepts a query key parameter. However, current approach is acceptable for the number of domains.

**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM

---

## 4.6 Authentication and Authorization (HIGH PRIORITY)

### FINDING-14: Tokens stored in localStorage — XSS vulnerability

**Severity:** HIGH (original) — **Status: FIXED**  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/utils/SessionManager.ts`, `../../frontend/src/api/axios_client.ts`, `../../backend/app/routes/auth.py`, `../../backend/app/config/auth_cookies.py`

**Observed Implementation (before fix):** `sessionManager.set()` used `localStorage.setItem()` for `access_token`, `refresh_token`, and `user`. `getAccessToken()` read from `localStorage`.

**Problem:** localStorage is accessible by any JavaScript running on the page, making it vulnerable to XSS attacks. If an attacker can execute JavaScript (via a compromised dependency or XSS vulnerability), they can steal both access and refresh tokens.

**Potential Consequence:** Complete account compromise. An attacker with the refresh token can obtain new access tokens indefinitely.

**Evidence (before fix):** `SessionManager.ts` lines 26, 79, 85 — `localStorage.setItem` / `localStorage.getItem` for all token keys.

**Recommended Improvement:** Consider `httpOnly` cookies for token storage (handled by backend) or `sessionStorage` with shorter token lifetimes. At minimum, ensure Content Security Policy (CSP) is strictly configured to mitigate XSS. Note: backend sets tokens via API response, frontend chooses storage mechanism.

**Implementation Priority:** HIGH  
**Estimated Complexity:** HIGH (requires backend coordination for httpOnly cookies)

**Resolution (FIXED):** Tokens were moved to httpOnly cookies set by the backend; page JavaScript never reads or stores them.

- **Cookie transport (`backend/app/config/auth_cookies.py`)**: `/auth/login/` and `/auth/refresh/` set `access_token` and `refresh_token` cookies with `HttpOnly`, `Path=/`, `SameSite` from `AUTH_COOKIE_SAMESITE` (`lax` in prod, `none` + `Secure` in local dev because `localhost:5173` and `127.0.0.1:8000` are different sites), and `Secure` in prod. `/auth/logout/` clears both cookies. `get_access_token` reads `Authorization: Bearer` first (Postman, scripts, mobile), then the `access_token` cookie; `get_current_user` and `get_supabase_for_user` both depend on it.
- **Web vs Bearer split (`backend/app/routes/auth.py`)**: web callers (`X-Auth-Transport: cookie` header or any `Origin` header) get login tokens only in cookies — the JSON body has `success` and `user` only. Refresh returns body tokens only when the caller supplied `refresh_token` in the body; a cookie-sourced refresh always returns `{"success": true}` and new cookies, so XSS cannot read tokens from a refresh response.
- **CSRF guard (`backend/app/main.py`)**: unsafe methods (POST/PUT/PATCH/DELETE) with an `Origin` header that is not the configured frontend get `403`. Requests without `Origin` (Postman, scripts) pass. In dev, `localhost` and `127.0.0.1` on the frontend port are both allowed for CORS and the Origin check.
- **Frontend (`frontend/src/utils/SessionManager.ts`, `api/axios_client.ts`)**: `SessionManager` keeps only the non-secret `user` profile (`getUser`, `setLogin(user)`, `isAuthenticated`, `getRole`, `isStaff`, `isPatientLike`, `logout`). The Axios client uses `withCredentials: true` and sends `X-Auth-Transport: cookie`; on 401 it calls `/auth/refresh/` with no body and retries. No token is written to or read from `localStorage`.
- **Verified**: real login page in Chrome (login, forced 401 refresh through `/auth/refresh/`, sidebar logout, post-logout redirect) showed `document.cookie` empty, `localStorage` containing only `user`, and `HttpOnly; Secure; SameSite=None` cookies cleared on logout. Both Postman collections keep Bearer auth and add a cookie-only refresh check (`Auth/Cookie Session Check`).

---

### FINDING-15: Auth context reads token from localStorage on every render

**Severity:** LOW  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/context/AuthContext.tsx`

**Observed Implementation (before FINDING-14 fix):** `isAuthenticated` was computed as `!!user || sessionManager.isAuthenticated()`, which read `localStorage.getItem('access_token')` on every render. `isStaff` called `sessionManager.getRole()`, which read `localStorage` and parsed JSON.

**Update after FINDING-14 fix:** `access_token` is no longer in `localStorage`. `AuthContext` now uses `isAuthenticated: !!user` and derives `isStaff` from `user.role`; the remaining localStorage reads are the non-secret `user` profile.

**Problem:** LocalStorage reads are synchronous but still I/O operations. Doing them on every render is wasteful. More importantly, the auth state is derived from localStorage rather than being a single source of truth in React state.

**Potential Consequence:** Unnecessary localStorage reads. Potential inconsistency between React state and localStorage if they diverge.

**Evidence:** `AuthContext.tsx` line 41: `isAuthenticated: !!user || sessionManager.isAuthenticated()`

**Recommended Improvement:** Derive `isAuthenticated` from the React `user` state only, and use `sessionManager.isAuthenticated()` only for initialization. Or use a derived state with `useMemo`.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-16: ProtectedPatientRoute checks registration status via API during render

**Severity:** MEDIUM  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/routes/ProtectedPatientRoute.tsx`

**Observed Implementation:** `ProtectedPatientRoute` calls `apiClient(API_ENDPOINTS.patient.registration_status)` via React Query to check if the patient's registration is "approved". If not approved, redirects to `/patient/pending`.

**Problem:** This check happens client-side during route rendering. While the backend also enforces this, the frontend check is a UX control, not security. The route briefly shows "Loading…" while checking.

**Potential Consequence:** Flash of loading state. If the API is slow, the patient sees a loading screen before being redirected.

**Evidence:** `ProtectedPatientRoute.tsx` lines 14-41.

**Recommended Improvement:** Acceptable as a UX pattern. Could optimize by checking registration status during login and storing it in the session/user object to avoid an extra API call on route guard.

**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM

---

### FINDING-17: Frontend route guards are usability controls, not security boundaries

**Severity:** N/A (Architectural note)  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/routes/ProtectedRoute.tsx`, `ProtectedPatientRoute.tsx`, `RequireModule.tsx`

**Observed Implementation:** All route guards check `sessionManager.isAuthenticated()` and role/permissions from localStorage-derived data.

**Assessment:** This is correct behavior — frontend guards are for UX. The backend (FastAPI + Supabase RLS) is the authoritative security boundary. The frontend should not be treated as a security boundary.

**Evidence:** `ProtectedRoute.tsx` lines 6-20, `RequireModule.tsx` lines 20-32.

**Recommended Improvement:** No change needed — this is correct. Document that backend authorization remains essential.

**Implementation Priority:** N/A  
**Estimated Complexity:** N/A

---

### FINDING-18: No automatic token expiration handling before API call

**Severity:** LOW  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/api/axios_client.ts`

**Observed Implementation:** Token refresh only happens reactively when a `401` is received. There is no proactive check of token expiration time before making requests.

**Problem:** The first request with an expired token will always fail with 401, then retry after refresh. This adds latency to the first request after token expiry.

**Potential Consequence:** Slightly degraded UX (one failed request before refresh). Not a bug, but suboptimal.

**Evidence:** `axios_client.ts` lines 85-106 — reactive 401 handling only.

**Recommended Improvement:** Store token expiration time and proactively refresh before expiry (e.g., 60 seconds before). Requires backend to return token expiry in login response.

**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM

---

## 4.7 Routing Architecture

### FINDING-19: Route constants and navigation config are split across three files

**Severity:** LOW  
**Category:** Routing  
**Affected Files:** `../../frontend/src/config/RoutePaths.ts`, `../../frontend/src/config/Routes.js`, `../../frontend/src/config/PatientRoutes.ts`

**Observed Implementation:** Route paths are defined in `RoutePaths.ts` (as `ROUTES` object). Navigation labels/icons are defined separately in `Routes.js` (admin) and `PatientRoutes.ts` (patient). A hardcoded path `/staff/dashboard/account-requests` appears in `AppRoutes.tsx` line 93 instead of using `ROUTES` constant.

**Problem:** Route definitions are fragmented. One route uses a hardcoded string instead of the centralized constant.

**Potential Consequence:** Inconsistency if a route path changes — must update multiple files. Hardcoded path may diverge from `ROUTES.staff.dashboard.registrations`.

**Evidence:** `AppRoutes.tsx` line 93: `path="/staff/dashboard/account-requests"` vs `ROUTES.staff.dashboard.registrations` at `RoutePaths.ts` line 15.

**Recommended Improvement:** Use `ROUTES.staff.dashboard.registrations` instead of hardcoded string. Consider unifying route paths and navigation config into a single module.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-20: ProtectedPatientRoute uses `isPatientLike()` which infers role from ID pattern — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/utils/SessionManager.ts`, `../../frontend/src/routes/ProtectedPatientRoute.tsx`

**Observed Implementation:** `SessionManager.isPatientLike()` (lines 114-124) infers patient role from user ID pattern (`/^\d{8}-[SFA]$/i`) when no role is stored. `ProtectedPatientRoute` uses this to determine if the user is a patient.

**Problem:** Role inference from ID pattern is fragile. If ID formats change, patient detection breaks. More importantly, this is client-side role determination which can be spoofed by modifying localStorage.

**Potential Consequence:** A staff user could modify localStorage to appear as a patient and access patient routes. However, backend APIs enforce actual authorization, so data exposure is limited.

**Evidence:** `SessionManager.ts` line 121: `return /^\d{8}-[SFA]$/i.test(userId.trim());` (inside `isPatientLike()`, lines 114-124)

**Recommended Improvement:** Rely on the `role` field from the JWT/user object stored in session, not on ID pattern inference. Use ID pattern only as a fallback for legacy sessions.

**Resolution:** `SessionManager.isPatientLike()` now checks the explicit backend patient roles `student`, `faculty`, and `professor`. The ID-pattern fallback is removed. The guards handle sessions with a missing or unknown role: `ProtectedRoute` and `ProtectedPatientRoute` send them to login, and `GuestRoute` keeps the login page mounted so the user can sign in again. A session without a role no longer reaches staff routes or bounces between portals. The role is still client-side UI state; the backend JWT and RLS remain the security boundary.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW

---

## 4.8 Forms and Validation

### FINDING-21: Login forms use simple useState validation, not zod/react-hook-form

**Severity:** LOW  
**Category:** Forms  
**Affected Files:** `../../frontend/src/hooks/UseLogin.ts`, `../../frontend/src/hooks/UsePatientLogin.ts`

**Observed Implementation:** `useLoginForm()` and `usePatientLoginForm()` use `useState` for credentials and validation errors, with a manual `validate()` function. AGENTS.md states forms should use `react-hook-form + zod` (`api/schema/*`).

**Problem:** Login forms do not follow the stated convention of `react-hook-form + zod`. Other forms in the codebase may follow the convention, but login forms do not.

**Potential Consequence:** Inconsistent form handling. Manual validation is more error-prone than zod schema validation.

**Evidence:** `UseLogin.ts` lines 59-109 — manual `useState` + `validate()` function. `UsePatientLogin.ts` lines 44-64 — similar manual pattern.

**Recommended Improvement:** Refactor login forms to use `react-hook-form` with `zod` resolvers, consistent with the rest of the codebase convention.

**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM

---

## 4.9 TypeScript and Type Safety

### FINDING-22: `any` type used in TableContext — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Type safety  
**Affected Files:** `../../frontend/src/context/TableContext.tsx`

**Observed Implementation:** `TableContext` was created with `TableContextValue<any>` (line 38).

**Problem:** `any` bypasses TypeScript type checking, defeating the purpose of using TypeScript.

**Potential Consequence:** Type-related bugs may not be caught at compile time. Refactoring is riskier.

**Evidence:** `TableContext.tsx` line 38: `createContext<TableContextValue<any> | undefined>`

**Recommended Improvement:** Replace `any` with proper generics so `T` flows through properly.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW  
**Resolution (2026-12-23):** `TableContext.tsx` now creates the context as `TableContextValue<unknown> | undefined`. `TableProvider<T>` stores the typed value and `useTableContext<T>()` returns it with the caller's row type, so filter keys and values stay checked and no `any` remains. Local copies of the table logic moved to `src/context/table/` hooks (see FINDING-05).  
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser. Matches FINDING-M10 in `04-RISK-ASSESSMENT.md`.

---

### FINDING-23: No shared type definitions between frontend and backend

**Severity:** MEDIUM  
**Category:** Type safety  
**Affected Files:** `frontend/src/api/schema/*.ts`, `frontend/src/types/*.ts`

**Observed Implementation:** Frontend TypeScript interfaces (`AuthSchema.ts`, `PatientSchema.ts`, `StaffSchema.ts`, etc.) are manually defined and must be kept in sync with backend Pydantic schemas (`backend/app/schemas/*.py`). There is no code generation or shared type package.

**Problem:** Manual type synchronization is error-prone. If the backend changes a field name or type, the frontend won't know until runtime errors occur.

**Potential Consequence:** Runtime type mismatches, silent failures, difficult debugging.

**Evidence:** Frontend `PatientSchema.ts` defines `CreatePatientSchema` with fields like `patient_id`, `email`, `password`, etc. Backend `schemas/patient.py` defines `CreatePatientRequest` — must be manually kept in sync.

**Recommended Improvement:** Consider generating TypeScript types from backend Pydantic models (e.g., using `pydantic-to-openapi` + `openapi-typescript`, or sharing a type definition package).

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** HIGH

---

## 4.10 Performance and Rendering

### FINDING-24: No React.memo, useMemo, or useCallback optimization observed in reviewed components — WITHDRAWN

**Severity:** WITHDRAWN (not a risk item)  
**Category:** Performance  
**Affected Files:** `../../frontend/src/components` (general)

**Status: WITHDRAWN (2026-12-09).** The original observation is not correct. A search of `frontend/src` finds `React.memo`, `useMemo`, or `useCallback` in **19 files**. Memoization is used where the code needs it.

**What remains:** Add memoization only where profiling shows a real render cost. This is not a risk item, so it is not counted in the severity totals in `04-RISK-ASSESSMENT.md`.

---

### FINDING-25: OverviewQuery combines three independent API calls in one query — FIXED

**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Performance  
**Affected Files:** `../../frontend/src/hooks/query/OverviewQuery.ts`, `../../frontend/src/pages/admin/overview/Overview.tsx`

**Observed Implementation:** `useOverviewData` used `Promise.all([getAllAppointments, getMedicalVisit, getDentalVisit])` in a single `useQuery`.

**Problem:** All three endpoints had to succeed for the query to succeed. If one was slow, all three showed loading state. Partial data could not be displayed.

**Potential Consequence:** Poor user experience — the overview page showed loading even when two of three data sources were ready.

**Evidence:** `OverviewQuery.ts` lines 18-22 at audit time.

**Recommended Improvement:** Use three separate `useQuery` calls and combine results in the component, showing partial data as it arrives.

**Resolution (2026-12-09):** `useOverviewData` was replaced by three independent hooks in `OverviewQuery.ts` — `useOverviewAppointments`, `useOverviewMedical` and `useOverviewDental`. `Overview.tsx` gives each panel its own loading, error and retry state. The Appointments panel uses only the appointments query, so a failed medical or dental call no longer blanks it. The consultations panel merges whichever of medical or dental loaded. It shows the error panel only when both fail; otherwise it shows the loaded records with a "Some records could not load." line and Retry.  
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser. Matches FINDING-M6 in `04-RISK-ASSESSMENT.md`.

**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

## 4.11 Error Handling and Reliability

### FINDING-26: Error handling is consistent via axios interceptor + React Query

**Severity:** N/A (Strength)  
**Category:** Error handling  
**Affected Files:** `../../frontend/src/api/axios_client.ts`, `../../frontend/src/main.jsx`

**Observed Implementation:** 
- Axios response interceptor maps 422 → `FastAPIValidationError`, 409 → `FastAPIConflictError`, 401 → token refresh
- `main.jsx` QueryCache and MutationCache both have `onError` handlers that show toast notifications
- Error message extraction: `error?.message || "Something went wrong. Please try again."`

**Assessment:** This is a well-implemented error handling pattern. Errors are consistently mapped, logged, and displayed to the user.

**Evidence:** `axios_client.ts` lines 108-123, `main.jsx` lines 23-32.

---

### FINDING-27: No ErrorBoundary on individual routes — only App-level

**Severity:** LOW  
**Category:** Error handling  
**Affected Files:** `../../frontend/src/App.tsx`

**Observed Implementation:** `App.tsx` wraps `AppRoutes` in a single `ErrorBoundary`. There are no route-level or component-level error boundaries.

**Problem:** If a route component throws, the entire app falls back to the ErrorBoundary, potentially losing all state.

**Potential Consequence:** A single component error can crash the entire application UI.

**Evidence:** `App.tsx` lines 1-10 — single `ErrorBoundary` wrapping `AppRoutes`.

**Recommended Improvement:** Add error boundaries at the route level (e.g., in `AdminLayout` and `PatientLayout`) so that errors in one route don't destroy the entire app state.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-28: downloadAttachment swallows errors silently

**Severity:** LOW  
**Category:** Error handling  
**Affected Files:** `../../frontend/src/api/attachments.api.ts`

**Observed Implementation:** `downloadAttachment` (lines 88-105) has a `catch` block with comment `// error reported by caller` but does not actually report or rethrow the error.

**Problem:** Download failures are silently ignored. The user gets no feedback if a download fails.

**Potential Consequence:** Users may think a download succeeded when it didn't. No way to debug failed downloads.

**Evidence:** `attachments.api.ts` lines 103-105: `catch (error) { // error reported by caller }`

**Recommended Improvement:** Either rethrow the error, return a boolean indicating success/failure, or show a toast notification.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

## 4.12 Testing and Maintainability

### FINDING-29: No tests exist anywhere in the frontend

**Severity:** HIGH  
**Category:** Testing  
**Affected Files:** `../../frontend` (entire tree — no `*.test.*` or `*.spec.*` files)

**Observed Implementation:** No test files exist. `package.json` has no test script. No testing framework is installed.

**Problem:** Zero automated test coverage. Every change requires manual verification.

**Potential Consequence:** High risk of regressions. Refactoring is dangerous. Onboarding new developers is harder without tests as documentation.

**Evidence:** `../../frontend/package.json` — no test script, no testing dependencies. No `*.test.ts`, `*.test.tsx`, `*.spec.ts`, or `*.spec.tsx` files in `src/`.

**Recommended Improvement:** Add Vitest + React Testing Library for unit/component tests. Add Playwright for E2E tests on critical paths (login, patient registration, appointment booking).

**Implementation Priority:** HIGH  
**Estimated Complexity:** MEDIUM

---

### FINDING-30: Unused dependency `VITE_USE_DUMMY_MEDICAL` in .env

**Severity:** LOW  
**Category:** Maintainability  
**Affected Files:** `../../frontend/.env`

**Observed Implementation:** `.env` contains `VITE_USE_DUMMY_MEDICAL=false` but this variable is not referenced anywhere in the source code (verified via search).

**Problem:** Dead configuration creates confusion about whether dummy medical data mode is supported.

**Potential Consequence:** Developers may wonder if this feature exists or is planned.

**Evidence:** `.env` line 3: `VITE_USE_DUMMY_MEDICAL=false`. No references to `VITE_USE_DUMMY_MEDICAL` or `use_dummy_medical` in `src/`.

**Recommended Improvement:** Remove the unused variable or implement the dummy medical data feature.

**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

## Scoring Summary

| Category | Score | Evidence |
|----------|-------|----------|
| Project organization | 3 | Layered structure is clear, but hybrid .ts/.js mix and flat components bucket reduce consistency |
| Component architecture | 3 | Components are reasonably sized, but some handle API logic directly |
| Feature separation | 3 | Domain-specific subdirectories exist, but flat root components blur boundaries |
| API integration | 4 | Centralized axios client with interceptors, resource helpers, domain API modules — well-structured |
| State management | 4 | React Query v5 for server state, Context for UI state, appropriate separation |
| Authentication and authorization | 2 (FINDING-H2 fixed; rescore on re-audit) | localStorage token storage (XSS risk) — FIXED via httpOnly cookies; remaining: role inference from ID pattern, no proactive token refresh |
| Routing | 4 | React Router with role-based guards, centralized path constants, module gates |
| Type safety | 3 | TypeScript with strict mode, but `any` usage, `Record<string, unknown>`, and manual type sync with backend |
| Error handling | 4 | Consistent axios interceptor mapping, React Query error toasts, ErrorBoundary |
| Performance | 3 | OverviewQuery combined 3 calls (FINDING-25, FIXED: split into three queries), but React Query caching is configured; FINDING-24 withdrawn |
| Testing | 1 | No testing framework, no tests, no test script |
| Maintainability | 3 | Clear structure, but hybrid languages, dead config, and duplicated login logic reduce maintainability |

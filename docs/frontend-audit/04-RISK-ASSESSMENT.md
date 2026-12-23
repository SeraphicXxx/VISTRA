# 04 — Risk Assessment

This document classifies findings from the detailed audit (03-DETAILED-FINDINGS.md) using the severity levels defined in Section 4.2 of the audit specification.

## Severity Definitions

| Severity | Definition |
|----------|------------|
| **CRITICAL** | Security vulnerabilities, sensitive data exposure, or major failures affecting system integrity |
| **HIGH** | Significant architectural problems affecting reliability, maintainability, or important application workflows |
| **MEDIUM** | Code organization, duplication, type safety, performance, and testing improvements |
| **LOW** | Minor consistency, readability, and optional optimization opportunities |

---

## CRITICAL Findings

None identified. No CRITICAL severity issues were found in the frontend codebase.

**Note:** The backend remains the authoritative security boundary and enforces authorization via Supabase RLS and JWT validation. The former frontend localStorage token storage (FINDING-14 / FINDING-H2) was classified HIGH and is now **FIXED**: tokens live in httpOnly cookies set by the backend and are never readable by page JavaScript.

---

## HIGH Findings

### FINDING-H1: No automated testing framework

**Finding ID:** FINDING-29  
**Title:** No tests exist anywhere in the frontend  
**Severity:** HIGH  
**Category:** Testing  
**Affected Files:** `../../frontend` (entire tree — no `*.test.*` or `*.spec.*` files)  
**Observed Implementation:** No testing framework is installed. `package.json` has no test script. No `*.test.ts`, `*.test.tsx`, `*.spec.ts`, or `*.spec.tsx` files exist.  
**Problem:** Zero automated test coverage. Every change requires manual verification.  
**Potential Impact:** High risk of regressions. Refactoring is dangerous without a safety net. Onboarding new developers is harder without tests as living documentation. Critical workflows (login, patient registration, appointment booking) can break silently.  
**Evidence:** `../../frontend/package.json` — no test script, no testing dependencies (`jest`, `vitest`, `@testing-library/react`, `playwright`, `cypress` absent).  
**Implementation Priority:** HIGH  
**Estimated Complexity:** MEDIUM (add Vitest + React Testing Library + Playwright, write tests for critical paths)

---

### FINDING-H2: Authentication tokens stored in localStorage (XSS vulnerability) — FIXED

**Finding ID:** FINDING-14  
**Title:** Tokens stored in localStorage — XSS vulnerability  
**Severity:** HIGH (original) — **Status: FIXED**  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/utils/SessionManager.ts` (original), plus `../../frontend/src/api/axios_client.ts`, `../../backend/app/routes/auth.py`, `../../backend/app/config/auth_cookies.py`, `../../backend/app/main.py`  
**Observed Implementation (before fix):** `sessionManager.set()` used `localStorage.setItem()` for `access_token`, `refresh_token`, and `user`. All token reads used `localStorage.getItem()`.  
**Problem:** localStorage is accessible by any JavaScript running on the page. If an attacker can execute JavaScript (via a compromised npm dependency or XSS vulnerability), they can steal both access and refresh tokens.  
**Potential Impact:** Complete account compromise. An attacker with the refresh token can obtain new access tokens indefinitely, impersonating the user. Patient data exposure via compromised staff or patient accounts.  
**Evidence (before fix):** `SessionManager.ts` lines 26, 79, 85 — `localStorage.setItem` / `localStorage.getItem` for all token keys.  
**Implementation Priority:** HIGH  
**Estimated Complexity:** HIGH (requires backend coordination for httpOnly cookies, or architectural change to sessionStorage with shorter token lifetimes)  
**Resolution — new cookie auth design:**  
- **Transport:** `POST /auth/login/` and `POST /auth/refresh/` set `access_token` and `refresh_token` as `HttpOnly` cookies (`Path=/`; `SameSite` from `AUTH_COOKIE_SAMESITE` — `lax` in prod, `none` + `Secure` in local dev; `Secure` in prod). `POST /auth/logout/` clears both cookies.  
- **Auth dependencies:** `get_access_token` (`backend/app/config/auth_cookies.py`) reads `Authorization: Bearer` first, then the `access_token` cookie. `get_current_user` and `get_supabase_for_user` depend on it, so Postman, scripts and the future mobile client keep Bearer auth.  
- **Web vs Bearer split:** web callers (`X-Auth-Transport: cookie` header or `Origin` header) get tokens only in cookies — the login body has `success` and `user`. Refresh returns body tokens only when the caller sends `refresh_token` in the body; a cookie-sourced refresh returns `{"success": true}` plus new cookies.  
- **CSRF guard:** `backend/app/main.py` rejects unsafe requests (POST/PUT/PATCH/DELETE) whose `Origin` is not the configured frontend (403). Requests without `Origin` pass. In dev the loopback twin (`localhost` / `127.0.0.1` on the frontend port) is allowed for CORS and the Origin check.  
- **Frontend:** `SessionManager` now stores only the non-secret `user` profile. `axios_client.ts` sets `withCredentials: true`, sends `X-Auth-Transport: cookie`, and on 401 calls `/auth/refresh/` with no body and retries. `AuthContext` derives `isAuthenticated` and `isStaff` from `user`.  
- **Verified:** Chrome login-page run (login, forced 401 refresh, sidebar logout, post-logout redirect); `document.cookie` empty, `localStorage` has only `user`, cookies are `HttpOnly; Secure; SameSite=None` and cleared on logout. Both Postman collections keep Bearer auth and add a cookie-only refresh check (`Auth/Cookie Session Check`).

---

## MEDIUM Findings

### FINDING-M1: Duplicate login logic across staff and patient portals — FIXED

**Finding ID:** FINDING-06  
**Title:** Duplicate authentication logic in useLogin and usePatientLogin  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Hooks  
**Affected Files:** `../../frontend/src/hooks/UseLogin.ts`, `../../frontend/src/hooks/UsePatientLogin.ts`, `../../frontend/src/hooks/UseAuthLogin.ts`  
**Observed Implementation:** Both hooks implement nearly identical mutation logic — call `login()`, on success call `sessionManager.setLogin()`, error handling via `axios.isAxiosError`.  
**Problem:** Changes to login behavior must be made in two places.  
**Potential Impact:** Inconsistent login behavior between staff and patient portals. Bug fixes in one may not propagate to the other.  
**Evidence:** `UseLogin.ts` lines 21-53 vs `UsePatientLogin.ts` lines 17-42.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW (extract shared `useAuthLogin()` hook)  
**Resolution:** Both hooks now call `useAuthLogin` (`frontend/src/hooks/UseAuthLogin.ts`). Staff keeps its `email` → `identifier` mapping and `on_duty` default; patient sends the request as-is. Return shapes and the `PATIENT_ID_PATTERN` export are unchanged.

---

### FINDING-M2: Hybrid .ts/.js language mix with inconsistent lint coverage

**Finding ID:** FINDING-01  
**Title:** TypeScript and JavaScript files coexist; ESLint only covers JS/JSX  
**Severity:** MEDIUM  
**Category:** Project organization  
**Affected Files:** `../../frontend/src` (entire tree), `../../frontend/eslint.config.js`  
**Observed Implementation:** `eslint.config.js` line 10 limits linting to `**/*.{js,jsx}`. TypeScript files are type-checked via `tsc --noEmit` but not linted.  
**Problem:** Code quality enforcement is inconsistent. TypeScript files miss ESLint rules (unused imports, etc.).  
**Potential Impact:** Style inconsistencies, missed errors in TypeScript files, difficulty enforcing standards uniformly.  
**Evidence:** `eslint.config.js` line 10; mixed extensions like `VisitTab.tsx` vs `editModal.jsx` in `components/`.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM (convert `.jsx`/`.js` to `.tsx`/`.ts` or add `@typescript-eslint` to ESLint)

---

### FINDING-M3: Inconsistent API abstraction layer usage — FIXED

**Finding ID:** FINDING-09  
**Title:** Mixed use of `apiClient` vs `resource.ts` helpers across API files  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** API integration  
**Affected Files:** `../../frontend/src/api/patient.api.ts`, `../../frontend/src/api/attachments.api.ts`, `../../frontend/src/api/overview.api.ts`  
**Observed Implementation:** Some API files use `resource.ts` helpers (`getResource`, `listResource`, `sendResource`), while `patient.api.ts`, `attachments.api.ts`, and `overview.api.ts` use `apiClient` directly for some or all calls.  
**Problem:** Inconsistent abstraction. Some endpoints bypass the generic resource helpers, leading to inconsistent request configuration and two patterns to learn.  
**Potential Impact:** Inconsistent developer experience. New developers may not know which pattern to follow.  
**Evidence:** `patient.api.ts` line 22 (direct `apiClient`) vs line 120 (`listResource`). `attachments.api.ts` line 36 (direct `apiClient`). `overview.api.ts` line 7 (direct `apiClient`).  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM  
**Resolution (2026-12-23):** Moved the avoidable bypasses onto the `resource.ts` helpers: `getOverviewStats` (`overview.api.ts`) now uses `getResource`; `getAttachmentsByAppointment` and `getMyAttachments` (`attachments.api.ts`) now use `listResource` with `{ appointment_id }` query params; `reviewPatientRegistration` (`patient.api.ts`) now uses `sendResource("PATCH", ...)`. Direct `apiClient` calls remain only for multipart uploads (`patient.api.ts` profile picture upload, `attachments.api.ts` attachment upload) and blob downloads (`patient.api.ts` profile picture fetches, `attachments.api.ts` download). Those cases need request or response options that the helpers do not take.
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser.

---

### FINDING-M4: Weak typing on several API endpoints — FIXED

**Finding ID:** FINDING-10  
**Title:** API responses typed as `Record<string, unknown>` or `any`  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Type safety  
**Affected Files:** `../../frontend/src/api/patient.api.ts`, `../../frontend/src/hooks/query/PatientQuery.ts`, `../../frontend/src/api/schema/PatientSchema.ts`, `../../frontend/src/pages/patient/profile/profile.tsx`  
**Observed Implementation:** `getPatientMedicalHistory` returns `ApiResponse<Record<string, unknown>>`. `getPatientFamilyHistory` returns `ApiResponse<Record<string, unknown>>`. `usePatientRegistrationsQuery` uses `(data as any)?.data ?? data ?? []`.  
**Problem:** Weak typing bypasses TypeScript checking on medical history, family history, and registrations responses.  
**Potential Impact:** Runtime errors when accessing properties. No IntelliSense. Refactoring is riskier.  
**Evidence:** `patient.api.ts` lines 195, 213; `PatientQuery.ts` line 192.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW (define proper interfaces)  
**Resolution:** Added `MedicalHistory` and `FamilyHistory` interfaces in `PatientSchema.ts` and used them in `patient.api.ts`, `patient.sample.ts`, `profile.tsx`, and `FamilyHistoryTab.tsx`. `FamilyHistory` matches the live `FAMILY_MEDICAL_HISTORY` row: one `conditions` jsonb list. The `as any` casts in the profile page are removed; the `PatientQuery.ts` registration cast was already gone.

---

### FINDING-M5: Role inference from ID pattern in SessionManager — FIXED

**Finding ID:** FINDING-20  
**Title:** `isPatientLike()` infers role from user ID pattern  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/utils/SessionManager.ts`, `../../frontend/src/routes/ProtectedRoute.tsx`, `../../frontend/src/routes/GuestRoute.tsx`, `../../frontend/src/routes/ProtectedPatientRoute.tsx`  
**Observed Implementation:** `SessionManager.isPatientLike()` (lines 114-124) infers patient role from user ID pattern `/^\d{8}-[SFA]$/i` when no role is stored.  
**Problem:** Client-side role inference from ID pattern is fragile and can be spoofed by modifying localStorage.  
**Potential Impact:** A user could modify localStorage to appear as a patient. However, backend APIs enforce actual authorization, limiting data exposure.  
**Evidence:** `SessionManager.ts` lines 119-121.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW (rely on `role` field from JWT/user object)  
**Resolution:** `isPatientLike()` now uses only the explicit backend patient roles `student`, `faculty`, and `professor`; the ID-pattern fallback is removed. Guards were updated to match: sessions with a missing or unknown role go to login, `GuestRoute` keeps the login page open for them, and they no longer reach staff routes or bounce between portals. Backend JWT/RLS remains the security boundary.

---

### FINDING-M6: OverviewQuery combines three independent API calls — FIXED

**Finding ID:** FINDING-25  
**Title:** `useOverviewData` combines appointments + medical + dental in one query  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Performance  
**Affected Files:** `../../frontend/src/hooks/query/OverviewQuery.ts`, `../../frontend/src/pages/admin/overview/Overview.tsx`  
**Observed Implementation:** `useOverviewData` used `Promise.all([getAllAppointments, getMedicalVisit, getDentalVisit])` in a single `useQuery`.  
**Problem:** All three endpoints had to succeed for the query to resolve. Partial data could not be displayed if one endpoint was slow or failed.  
**Potential Impact:** Poor UX — the overview page showed a loading or error state even when two of three data sources were ready.  
**Evidence:** `OverviewQuery.ts` lines 18-22 at audit time.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM (three separate `useQuery` calls)  
**Resolution (2026-12-09):** `useOverviewData` was replaced by three independent hooks in `OverviewQuery.ts`: `useOverviewAppointments`, `useOverviewMedical` and `useOverviewDental`. `Overview.tsx` now gives each panel its own loading, error and retry state. `AppointmentsPanel` uses only the appointments query, so a failed medical or dental call no longer blanks it. `ConsultationPanel` merges whichever of medical or dental loaded; it shows the error panel only when both fail, and otherwise shows the loaded records with a "Some records could not load." line and Retry.  
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser.

---

### FINDING-M7: No shared type generation between frontend and backend

**Finding ID:** FINDING-23  
**Title:** Manual type synchronization between frontend and backend schemas  
**Severity:** MEDIUM  
**Category:** Type safety  
**Affected Files:** `frontend/src/api/schema/*.ts`, `backend/app/schemas/*.py`  
**Observed Implementation:** Frontend TypeScript interfaces manually defined. Backend Pydantic schemas manually defined in Python. No code generation or shared package.  
**Problem:** Manual synchronization is error-prone. Backend changes won't be reflected in frontend types until runtime errors occur.  
**Potential Impact:** Runtime type mismatches, silent failures, difficult debugging.  
**Evidence:** Frontend `PatientSchema.ts` `CreatePatientSchema` vs backend `schemas/patient.py` `CreatePatientRequest`.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** HIGH (code generation setup)

---

### FINDING-M8: Feature separation partial — flat components bucket

**Finding ID:** FINDING-03  
**Title:** Components directory has 40+ flat files alongside subdirectories  
**Severity:** MEDIUM  
**Category:** Feature separation  
**Affected Files:** `../../frontend/src/components`  
**Observed Implementation:** 48 entries in `components/` — mix of domain-specific subdirectories and flat shared/domain components at root level.  
**Problem:** Unclear boundary between shared UI primitives and domain-specific components.  
**Potential Impact:** Difficulty finding components, risk of UI duplication.  
**Evidence:** `components/` listing — 9 subdirectories + 40 flat files.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

### FINDING-M9: Hardcoded API path in attachments download

**Finding ID:** FINDING-11  
**Title:** Download endpoint path not in API_ENDPOINTS config  
**Severity:** MEDIUM  
**Category:** API integration  
**Affected Files:** `../../frontend/src/api/attachments.api.ts`  
**Observed Implementation:** `getAttachmentDownloadUrl` and `downloadAttachment` use hardcoded `/api/v1/attachments/patient/download/${attachmentId}` instead of `API_ENDPOINTS`.  
**Problem:** If API version prefix changes, download functions break. Inconsistent URL construction.  
**Potential Impact:** Breakage during API versioning changes.  
**Evidence:** `attachments.api.ts` lines 84-93.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW

---

### FINDING-M10: `any` type in TableContext — FIXED

**Finding ID:** FINDING-22  
**Title:** `TableContext` created with `any` generic  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Type safety  
**Affected Files:** `../../frontend/src/context/TableContext.tsx`  
**Observed Implementation:** Line 38: `createContext<TableContextValue<any> | undefined>`.  
**Problem:** `any` bypasses TypeScript checking for table context values.  
**Potential Impact:** Type-related bugs in table filtering/pagination not caught at compile time.  
**Evidence:** `TableContext.tsx` line 38.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** LOW  
**Resolution (2026-12-23):** Removed `any`. The context is now created as `TableContextValue<unknown> | undefined`; `TableProvider<T>` writes the typed value and `useTableContext<T>()` restores the caller's row type. Filter keys and values stay checked, with no `any` left in the context.  
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser.

---

### FINDING-M11: TableContext is a monolithic 330-line context — FIXED

**Finding ID:** FINDING-05  
**Title:** TableContext combines search, filter, pagination, execution  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Component architecture  
**Affected Files:** `../../frontend/src/context/TableContext.tsx`  
**Observed Implementation:** 330-line file managing multiple table concerns. Uses `any` generic (see FINDING-M10).  
**Problem:** Large context combining multiple concerns. Hard to extend with sorting, column visibility, export.  
**Potential Impact:** Difficult to extend or maintain as table requirements grow.  
**Evidence:** `TableContext.tsx` — 330 lines, `any` generic.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM  
**Resolution (2026-12-23):** Split the logic into focused hooks in `src/context/table/`: `useTableFilters` (search and filters), `useTablePagination` (page state and navigation), `useTableQueryRunner` (stable `runQuery` over one state ref) and shared `types.ts`. `TableContext.tsx` is now 118 lines and only composes the hooks. `TableProvider`, `useTableContext` and the `Filters` type keep the same API, so `Filters.tsx` and `TableDesignPreset.tsx` needed no edits. A new table feature such as sorting now needs one hook and one context field.  
**Verified:** `npm run build` passes. `npx tsc --noEmit` reports the same 6 errors as before the change. Not checked in a browser.

---

### FINDING-M12: Components and hooks calling several APIs in one query — FIXED

**Finding ID:** FINDING-04  
**Title:** Some components handle API requests directly instead of through hooks  
**Severity:** MEDIUM — **Status: FIXED**  
**Category:** Component architecture  
**Affected Files:** `../../frontend/src/pages/admin/patients/patientsTab.tsx`, `../../frontend/src/hooks/query/OverviewQuery.ts`  
**Observed Implementation:** The finding's only described case was `OverviewQuery.ts`, which called `getAllAppointments`, `getMedicalVisit` and `getDentalVisit` in one `Promise.all` inside a single `useQuery`. The other listed file, `patientsTab.tsx`, was not described in `03`.  
**Problem:** One slow or failed endpoint blocked the other overview data.  
**Potential Impact:** The overview page showed a loading or error state even when part of the data was ready.  
**Evidence:** `OverviewQuery.ts` lines 13-43 at audit time: `Promise.all([getAllAppointments, getMedicalVisit, getDentalVisit])` in one query.  
**Resolution (2026-12-09):** `useOverviewData` was split into three queries — `useOverviewAppointments`, `useOverviewMedical` and `useOverviewDental` (see M6). Each panel now loads and retries on its own. The `frontend` build passes. `patientsTab.tsx` was not reviewed again.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

### FINDING-M13: ProtectedPatientRoute checks registration status during render

**Finding ID:** FINDING-16  
**Title:** Registration status is fetched through an API call in the route guard  
**Severity:** MEDIUM  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/routes/ProtectedPatientRoute.tsx`  
**Observed Implementation:** `ProtectedPatientRoute` calls `apiClient(API_ENDPOINTS.patient.registration_status)` through React Query to check whether the patient's registration is approved. If not, it redirects to `/patient/pending`.  
**Problem:** The check runs on the client during route rendering. The backend also enforces it, so this is a usability control, not a security boundary.  
**Potential Impact:** The patient sees a loading screen before the redirect if the API is slow.  
**Evidence:** `ProtectedPatientRoute.tsx` lines 14-41.  
**Implementation Priority:** MEDIUM  
**Estimated Complexity:** MEDIUM

---

### Withdrawn: FINDING-24 — no React.memo / useMemo / useCallback optimization

**Finding ID:** FINDING-24  
**Status:** WITHDRAWN — the original observation is not correct.  
**Reason:** The finding said no `React.memo`, `useMemo`, or `useCallback` exist in the components. A search of `frontend/src` finds them in **19 files**. Memoization is used where the code needs it.  
**What remains:** Add memoization only where profiling shows a real render cost. This is not a risk item, so it is removed from the counts.  
**Note:** `03-DETAILED-FINDINGS.md` now marks FINDING-24 as WITHDRAWN too.

---

## LOW Findings

### FINDING-L1: Unused environment variable

**Finding ID:** FINDING-30  
**Title:** `VITE_USE_DUMMY_MEDICAL` is unused  
**Severity:** LOW  
**Category:** Maintainability  
**Affected Files:** `../../frontend/.env`  
**Observed Implementation:** `.env` line 3 contains `VITE_USE_DUMMY_MEDICAL=false` but the variable is not referenced anywhere in `src/`.  
**Problem:** Dead configuration creates confusion about feature support.  
**Potential Impact:** Developer confusion. No functional impact.  
**Evidence:** `.env` line 3; no references to `VITE_USE_DUMMY_MEDICAL` in source.  
**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-L2: downloadAttachment swallows errors silently

**Finding ID:** FINDING-28  
**Title:** `downloadAttachment` catch block does nothing  
**Severity:** LOW  
**Category:** Error handling  
**Affected Files:** `../../frontend/src/api/attachments.api.ts`  
**Observed Implementation:** Lines 103-105: `catch (error) { // error reported by caller }` — error is neither rethrown nor reported.  
**Problem:** Download failures are silently ignored. User gets no feedback.  
**Potential Impact:** Users may think download succeeded when it failed.  
**Evidence:** `attachments.api.ts` lines 103-105.  
**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-L3: Single app-level ErrorBoundary only

**Finding ID:** FINDING-27  
**Title:** No route-level error boundaries  
**Severity:** LOW  
**Category:** Error handling  
**Affected Files:** `../../frontend/src/App.tsx`  
**Observed Implementation:** `App.tsx` wraps `AppRoutes` in a single `ErrorBoundary`. No route-level or component-level boundaries.  
**Problem:** A single component error can crash the entire app UI, losing all state.  
**Potential Impact:** Poor fault isolation.  
**Evidence:** `App.tsx` lines 1-10.  
**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-L4: Fragmented route definitions across three files

**Finding ID:** FINDING-19  
**Title:** Route paths split across RoutePaths.ts, Routes.js, PatientRoutes.ts  
**Severity:** LOW  
**Category:** Routing  
**Affected Files:** `../../frontend/src/config/RoutePaths.ts`, `../../frontend/src/config/Routes.js`, `../../frontend/src/config/PatientRoutes.ts`, `../../frontend/src/routes/AppRoutes.tsx`  
**Observed Implementation:** Route paths in `RoutePaths.ts`, navigation labels/icons in `Routes.js`/`PatientRoutes.ts`. `AppRoutes.tsx` line 93 uses hardcoded `"/staff/dashboard/account-requests"` instead of `ROUTES.staff.dashboard.registrations`.  
**Problem:** Fragmentation increases risk of inconsistency when paths change.  
**Potential Impact:** Broken routes if one file is updated but others are not.  
**Evidence:** `AppRoutes.tsx` line 93 hardcoded string vs `RoutePaths.ts` line 15 constant.  
**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-L5: Login forms don't follow react-hook-form + zod convention

**Finding ID:** FINDING-21  
**Title:** Login forms use manual useState validation  
**Severity:** LOW  
**Category:** Forms  
**Affected Files:** `../../frontend/src/hooks/UseLogin.ts`, `../../frontend/src/hooks/UsePatientLogin.ts`  
**Observed Implementation:** `useLoginForm()` and `usePatientLoginForm()` use manual `useState` + `validate()` instead of `react-hook-form` + `zod`.  
**Problem:** Inconsistent with stated codebase convention. Manual validation is more error-prone.  
**Potential Impact:** Inconsistent form handling between login and other forms.  
**Evidence:** `UseLogin.ts` lines 59-109; `UsePatientLogin.ts` lines 44-64.  
**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM

---

### FINDING-L6: No proactive token refresh before expiry

**Finding ID:** FINDING-18  
**Title:** Token refresh only happens reactively on 401  
**Severity:** LOW  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/api/axios_client.ts`  
**Observed Implementation:** Token refresh only triggered when a `401` response is received. No proactive check of token expiration.  
**Problem:** First request after token expiry always fails with 401, then retries after refresh, adding latency.  
**Potential Impact:** Minor UX degradation (one failed request before refresh).  
**Evidence:** `axios_client.ts` lines 85-106.  
**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM (requires backend to return token expiry)

---

### FINDING-L7: visitQuery.ts factory uses `unknown` for response

**Finding ID:** FINDING-07  
**Title:** `ClientResult.response` typed as `unknown`  
**Severity:** LOW  
**Category:** Hooks  
**Affected Files:** `../../frontend/src/hooks/query/visitQuery.ts`  
**Observed Implementation:** Line 6: `response: unknown;` in `ClientResult<T>` interface.  
**Problem:** Raw Axios response is untyped at the factory boundary.  
**Potential Impact:** Type errors may slip through with new API endpoints.  
**Evidence:** `visitQuery.ts` line 6.  
**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

### FINDING-L8: PaginatedContext creates 6 nearly identical contexts via factory

**Finding ID:** FINDING-13  
**Title:** `PaginatedContext` factory creates six separate providers  
**Severity:** LOW  
**Category:** State management  
**Affected Files:** `../../frontend/src/context/PaginatedContext.ts`  
**Observed Implementation:** `createPaginatedContext<T>()` creates 6 typed contexts: Patient, Appointment, Dental, Medical, PatientMedicalTab and PatientDentalTab providers.  
**Problem:** Six separate context values must each be wrapped by their consumers.  
**Potential Impact:** Provider nesting grows when several paginated contexts are needed on one page.  
**Evidence:** `PaginatedContext.ts` lines 9-37 — 6 separate provider exports.  
**Implementation Priority:** LOW  
**Estimated Complexity:** MEDIUM

---

### FINDING-L9: Auth context read the token from localStorage on every render

**Finding ID:** FINDING-15  
**Title:** `AuthContext` derived auth state from `localStorage`  
**Severity:** LOW  
**Category:** Authentication  
**Affected Files:** `../../frontend/src/context/AuthContext.tsx`  
**Observed Implementation (before FINDING-14 fix):** `isAuthenticated` was `!!user || sessionManager.isAuthenticated()`, which read `localStorage.getItem('access_token')` on every render.  
**Update after FINDING-14 fix:** `access_token` is no longer stored in `localStorage`. `AuthContext` now uses `isAuthenticated: !!user` and derives `isStaff` from `user.role`. The only remaining `localStorage` reads are for the non-secret `user` profile.  
**Problem:** Reading storage during render is wasted work, and auth state derived from storage is not a single source of truth.  
**Potential Impact:** Small. Reads are synchronous and local.  
**Evidence:** `AuthContext.tsx` line 41 at audit time.  
**Implementation Priority:** LOW  
**Estimated Complexity:** LOW

---

## Severity Distribution

| Severity | Count | Finding IDs |
|----------|-------|-------------|
| CRITICAL | 0 | — |
| HIGH | 2 (1 fixed) | H1 (testing), H2 (localStorage tokens — FIXED: httpOnly cookies) |
| MEDIUM | 13 (8 fixed) | M1–M13 (M1, M3, M4, M5, M6, M10, M11, M12 fixed) |
| LOW | 9 | L1–L9 |
| **Total** | **24** | FINDING-24 is withdrawn and not counted |

---

## Top 5 Risks by Impact

1. **No automated testing** (HIGH) — every change is unvalidated
2. **localStorage token storage** (HIGH, **FIXED**) — was XSS account compromise risk; resolved by moving tokens to httpOnly cookies set by the backend
3. **Manual frontend-backend type sync** (MEDIUM, M7) — runtime type mismatches likely over time
4. **Overview page fails as one unit** (MEDIUM, M6, **FIXED**) — was one failed call turning both overview panels into an error state; resolved by splitting the query into three separate calls (appointments, medical, dental), so each panel loads and retries on its own
5. **Duplicate login logic** (MEDIUM, **FIXED**) — was inconsistency risk between portals; resolved with the shared `useAuthLogin` hook

*(FINDING-24, no render optimization, was removed from this list as withdrawn.)*

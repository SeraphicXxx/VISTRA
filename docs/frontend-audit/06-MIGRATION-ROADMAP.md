# 06 — Migration Roadmap

This roadmap organizes all audit findings into actionable phases. Each task includes the objective, affected files, dependencies, expected result, implementation risk, and acceptance criteria.

No application source files are modified by this document. This is a planning artifact only.

---

## Phase 1: Critical Security and Reliability Issues

### Task 1.1: Add automated testing framework

**Objective:** Establish unit/component/E2E test infrastructure to prevent regressions.

**Affected Files:**
- `../../frontend/package.json` — add devDependencies and test scripts
- `../../frontend/vite.config.js` — possibly add Vitest config
- `../../frontend/src` — new `*.test.ts`/`*.test.tsx` files (new files, no modifications to existing)
- `frontend/e2e/` — new Playwright test files (new directory)

**Dependencies:** None

**Expected Result:**
- Vitest + React Testing Library installed and configured
- Playwright installed and configured
- `npm run test:unit` and `npm run test:e2e` scripts available
- Critical paths (login, patient registration, appointment booking) covered by tests

**Risk:** LOW — adding new files and dependencies does not affect existing code

**Acceptance Criteria:**
- Test suite runs without errors
- At least 80% coverage on critical user workflows
- E2E tests can run against a local backend

---

### Task 1.2: Migrate token storage away from localStorage (or harden XSS defenses) — DONE (FIXED)

**Status:** Implemented with httpOnly cookies. See "Resolution" under FINDING-14 in `03-DETAILED-FINDINGS.md` and under FINDING-H2 in `04-RISK-ASSESSMENT.md`. Summary: the backend sets/reads/clears `access_token` and `refresh_token` as `HttpOnly` cookies on `/auth/login/`, `/auth/refresh/` and `/auth/logout/`; web responses omit body tokens while Bearer auth stays for Postman/mobile; a CSRF `Origin` check guards unsafe methods; the frontend stores only the non-secret `user` profile and refreshes via a cookie-only POST with no body. Verified in Chrome through the login page (login, refresh, logout). A strict Content Security Policy is still a separate follow-up.

**Objective:** Reduce XSS risk from token theft via localStorage.

**Affected Files:**
- `../../frontend/src/utils/SessionManager.ts` — core token storage
- `../../frontend/src/context/AuthContext.tsx` — auth state derivation
- `../../frontend/src/api/axios_client.ts` — token injection in request interceptor

**Dependencies:** May require backend changes to set `httpOnly` cookies instead of returning tokens in response body

**Expected Result:**
- Tokens no longer readable via `localStorage.getItem()` from arbitrary JavaScript
- OR: Strict Content Security Policy configured to mitigate XSS
- OR: Short-lived access tokens with `sessionStorage` fallback

**Risk:** HIGH — changing token storage affects the entire authentication flow. Must be coordinated with backend.

**Acceptance Criteria:**
- Tokens not accessible via `document.cookie` (if httpOnly) or `localStorage` (if sessionStorage)
- Login/logout/refresh flows still work end-to-end
- Cross-tab sync still functions

---

## Phase 2: High-Impact Architecture Improvements

### Task 2.1: Consolidate duplicate login logic

**Objective:** Eliminate duplication between `useLogin` and `usePatientLogin`.

**Affected Files:**
- `../../frontend/src/hooks/UseLogin.ts` — refactor
- `../../frontend/src/hooks/UsePatientLogin.ts` — refactor
- `frontend/src/hooks/useAuthLogin.ts` — new shared hook (optional)

**Dependencies:** None

**Expected Result:**
- Single shared authentication hook
- Staff and patient login behave identically
- Future login changes require editing one file only

**Risk:** LOW — refactoring within existing hooks, no new dependencies

**Acceptance Criteria:**
- Staff login still works
- Patient login still works
- No code duplication between the two login flows

---

### Task 2.2: Standardize data access layer usage

**Objective:** All API calls use either `resource.ts` helpers or `apiClient` directly — not both inconsistently.

**Affected Files:**
- `../../frontend/src/api/patient.api.ts`
- `../../frontend/src/api/attachments.api.ts`
- `../../frontend/src/api/overview.api.ts`
- `../../frontend/src/api/resource.ts` (possibly extend)
- `../../frontend/src/config/ApiConfig.ts` — add missing `download` endpoint

**Dependencies:** None

**Expected Result:**
- Single convention for API calls across all domain modules
- Download endpoint defined in `API_ENDPOINTS`
- No hardcoded API paths outside `ApiConfig.ts`

**Risk:** LOW — internal refactoring, no API contract changes

**Acceptance Criteria:**
- All API files follow the same pattern
- `API_ENDPOINTS.attachment.download` exists
- No hardcoded `/api/v1/` paths in API files

---

### Task 2.3: Strengthen TypeScript typing

**Objective:** Eliminate `any` usage and weak typing on API responses.

**Affected Files:**
- `../../frontend/src/context/TableContext.tsx` — replace `any` with proper generics
- `../../frontend/src/api/patient.api.ts` — define interfaces for medical history, family history, registrations
- `../../frontend/src/hooks/query/PatientQuery.ts` — remove `(data as any)`
- `../../frontend/src/hooks/query/visitQuery.ts` — type `ClientResult.response` properly

**Dependencies:** None

**Expected Result:**
- No `any` types in audited files
- Proper interfaces for all API responses
- Full type safety on data access layer

**Risk:** LOW — type-only changes, no runtime impact

**Acceptance Criteria:**
- `tsc --noEmit` passes with no `any`-related errors
- No `as any` casts in the codebase
- All API responses have defined interfaces

---

### Task 2.4: Optimize Overview query

**Objective:** Allow partial data display when one of three data sources is slow.

**Affected Files:**
- `../../frontend/src/hooks/query/OverviewQuery.ts`

**Dependencies:** None

**Expected Result:**
- Three separate `useQuery` calls for appointments, medical, dental
- Component displays each dataset as it arrives
- No single point of failure for the entire overview

**Risk:** LOW — React Query pattern change only

**Acceptance Criteria:**
- Overview page shows appointments even if medical/dental are still loading
- No console errors from query failures

---

## Phase 3: State Management and Data Access Improvements

### Task 3.1: Reorganize into feature-based structure

**Objective:** Improve cohesion and findability by grouping feature-related code together.

**Affected Files:**
- `frontend/src/features/*/` — new directory structure (new files)
- `../../frontend/src/pages` — move page components into features/
- `../../frontend/src/components` — move domain components into features/ or components/ui/
- `../../frontend/src/hooks` — move domain hooks into features/
- `../../frontend/src/repository` — move view models into features/

**Dependencies:** Task 2.2 (standardized data access) should be done first

**Expected Result:**
- Each feature (patients, appointments, medical-records, dental, staff, etc.) owns its API, hooks, types, components, and pages
- Shared primitives in `components/ui/`
- Shared libraries in `lib/`

**Risk:** MEDIUM — moving files changes import paths across the codebase. Requires careful import updates.

**Acceptance Criteria:**
- All imports resolve correctly after move
- `npm run build` passes
- `tsc --noEmit` passes
- Feature directories are self-contained

---

### Task 3.2: Add route-level error boundaries

**Objective:** Prevent a single component error from crashing the entire app.

**Affected Files:**
- `../../frontend/src/App.tsx` — add route-level ErrorBoundary wrappers
- `../../frontend/src/layouts/AdminLayout.tsx` — optionally add ErrorBoundary
- `../../frontend/src/layouts/PatientLayout.tsx` — optionally add ErrorBoundary

**Dependencies:** None

**Expected Result:**
- Errors in one route don't destroy entire app state
- Error fallback UI per route group

**Risk:** LOW — adding ErrorBoundary components

**Acceptance Criteria:**
- Throwing an error in one route shows fallback for that route only
- Other routes remain functional

---

## Phase 4: Component and Feature Organization

### Task 4.1: Reorganize components directory

**Objective:** Clear boundary between shared UI primitives and domain-specific components.

**Affected Files:**
- `frontend/src/components/ui/` — new directory for primitives (Button, Input, Modal, Card, etc.)
- `frontend/src/components/shared/` — new directory for cross-domain composites
- `../../frontend/src/components` — move domain-specific flat files into appropriate subdirectories

**Dependencies:** Task 3.1 (feature-based structure)

**Expected Result:**
- `components/ui/` contains only presentational primitives
- `components/shared/` contains cross-domain components
- Domain components live in their feature directories

**Risk:** MEDIUM — file moves change import paths

**Acceptance Criteria:**
- All imports resolve correctly
- `npm run build` passes
- No duplicate UI implementations

---

### Task 4.2: Convert login forms to react-hook-form + zod

**Objective:** Follow the stated codebase convention for forms.

**Affected Files:**
- `../../frontend/src/hooks/UseLogin.ts` — `useLoginForm()` refactor
- `../../frontend/src/hooks/UsePatientLogin.ts` — `usePatientLoginForm()` refactor
- `../../frontend/src/api/schema` — add zod schemas for login validation (or use existing)

**Dependencies:** None

**Expected Result:**
- Login forms use `react-hook-form` with `zod` resolvers
- Consistent with other forms in the codebase

**Risk:** LOW — form library change only

**Acceptance Criteria:**
- Login forms validate with zod schemas
- Form state managed by react-hook-form
- No manual `useState` + `validate()` in login forms

---

### Task 4.3: Add render optimization where needed

**Objective:** Prevent unnecessary re-renders in large lists.

**Affected Files:**
- `../../frontend/src/components` — identify components rendering large lists
- `frontend/src/features/*/components/` — after feature reorganization

**Dependencies:** Task 3.1 (feature-based structure) — identify components after reorganization

**Expected Result:**
- `React.memo` on pure presentational components
- `useMemo`/`useCallback` where profiling shows benefit
- No premature optimization

**Risk:** LOW — React.memo is safe to add

**Acceptance Criteria:**
- Profiling shows no unnecessary re-renders on large lists
- No performance regressions

---

## Phase 5: Testing and Performance Improvements

### Task 5.1: Achieve test coverage targets

**Objective:** Reach meaningful test coverage on critical workflows.

**Affected Files:**
- `frontend/src/**/*.test.ts` / `*.test.tsx` — new test files
- `frontend/e2e/` — new E2E test files

**Dependencies:** Task 1.1 (testing framework)

**Expected Result:**
- 80%+ coverage on critical user workflows
- E2E tests for login, patient registration, appointment booking
- Tests run in CI

**Risk:** LOW — adding new test files

**Acceptance Criteria:**
- Test suite passes
- Coverage report generated
- Critical paths tested end-to-end

---

### Task 5.2: Investigate auto-generated frontend types from backend

**Objective:** Eliminate manual frontend-backend type synchronization.

**Affected Files:**
- `frontend/src/api/schema/*.ts` — potentially auto-generated
- `backend/app/schemas/*.py` — source of truth

**Dependencies:** Backend must expose OpenAPI spec (already available at `/docs`)

**Expected Result:**
- Frontend types generated from backend OpenAPI spec
- No manual type sync needed
- Backend changes propagate to frontend types automatically

**Risk:** MEDIUM — build process change

**Acceptance Criteria:**
- Type generation script included in build pipeline
- Frontend types match backend schemas
- No manual type edits needed for schema changes

---

## Implementation Order Summary

| Phase | Task | Risk | Complexity |
|-------|------|------|------------|
| 1 | Add testing framework | LOW | MEDIUM |
| 1 | Migrate token storage | HIGH | HIGH |
| 2 | Consolidate login logic | LOW | LOW |
| 2 | Standardize data access | LOW | MEDIUM |
| 2 | Strengthen TypeScript typing | LOW | LOW |
| 2 | Optimize Overview query | LOW | MEDIUM |
| 3 | Feature-based reorganization | MEDIUM | MEDIUM |
| 3 | Route-level error boundaries | LOW | LOW |
| 4 | Reorganize components | MEDIUM | MEDIUM |
| 4 | Convert login forms to hook-form + zod | LOW | MEDIUM |
| 4 | Add render optimization | LOW | LOW |
| 5 | Achieve test coverage | LOW | MEDIUM |
| 5 | Auto-generate frontend types | MEDIUM | HIGH |

## Risk of Complete Rewrite: NOT RECOMMENDED

The existing architecture (layered, domain-scoped API modules, React Query, Axios with interceptors) is sound. A complete rewrite would introduce significant risk without proportional benefit. The incremental roadmap above addresses all HIGH and MEDIUM findings while preserving working patterns.

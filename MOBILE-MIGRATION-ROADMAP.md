# VISTRA Mobile Application — Migration Roadmap

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Fri Dec 04 2026  

---

## How to Read This Roadmap

This is an **incremental improvement plan**, not a rewrite. Each phase has:

- **Objective** — what the phase achieves.
- **Reason** — why it matters (linked to finding IDs).
- **Affected modules** — exact file paths.
- **Dependencies** — what must be done first or installed.
- **Risk level** — Low / Medium / High (implementation risk).
- **Expected outcome** — measurable result.
- **Acceptance criteria** — how to verify completion.

**Do not implement this roadmap now.** This document is for planning only. The audit is read-only; no source files were modified.

---

## Phase 1: Critical Security and Reliability Issues

**Objective:** Eliminate the highest-risk security and reliability defects before any feature work.

**Reason:** MOB-SEC-001 (sensitive data in console logs), MOB-SEC-002 (no logout/token cleanup), MOB-SEC-003 (missing `.env` causing startup crash), MOB-DATA-001 (mock patient data bypassing backend), MOB-SEC-004 (no auth guard on patient routes). These directly affect patient data safety and session integrity.

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P1-1 | Remove all `console.log` calls emitting patient/QR data | `src/components/scanner/VitalsQrScanner.tsx` (lines 45–48), `src/app/record/VitalsPreviewScreen.tsx` (lines 82–83) | None | Low | No patient-identifiable or clinical data in console output | Grep confirms no `console.log` of `result.data`, `payload`, `saved`, or vitals fields |
| P1-2 | Implement logout flow (UI + token cleanup + navigation) | `src/app/(patient)/profile.tsx`, `src/components/profile/ProfileMenu.tsx` (or new logout component), `src/api/axios_client.ts` (`clearTokens` exists), `src/api/services/auth.service.ts` (`logout` exists) | P1-3 (auth guard) | Medium | User can log out; tokens cleared from SecureStore; React Query cache cleared; redirected to `/login` | Logout button present; after logout, `getStoredAccessToken()` returns null; navigating to patient tabs redirects to login |
| P1-3 | Add `.env.example` and startup config guard | `src/config/ApiConfig.ts`, `vistra-mobile/.env.example` (new file, no real values) | None | Low | App does not crash on missing env; clear configuration error shown instead | `.env.example` documents `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_IS_PROD`; app renders a config-error screen rather than throwing when env is missing |
| P1-4 | Add authentication guard on patient routes | `src/app/_layout.tsx`, `src/app/(patient)/_layout.tsx` | `getStoredAccessToken()` exists in `axios_client.ts` | Medium | Unauthenticated users cannot access `(patient)` tab group; redirected to `/login` | On app start with no token, user sees `/login`; with token, user sees patient tabs |
| P1-5 | Wire mock-only screens to backend endpoints | `src/app/(patient)/appointments.tsx`, `src/app/(patient)/records.tsx`, `src/app/(patient)/profile.tsx` (non-vitals tabs) | Backend endpoints verified: `GET /appointments/me/`, `GET /patients/record/medical-tab/`, `GET /patients/record/dental-tab/`, `GET /patients/profiles/me/` | Medium | Appointments, records, and profile tabs show real backend data instead of mocks | Screens display data from API; `PATIENT_APPOINTMENTS`, `PATIENT_RECORDS`, `PATIENT_PROFILE` mocks no longer used for production display |

**Phase 1 exit criteria:** No sensitive data in logs; logout works end-to-end; app starts with `.env`; patient routes require auth; core screens backed by real API.

---

## Phase 2: Authentication and API Integration Improvements

**Objective:** Harden the auth/session layer and ensure API contracts match the backend.

**Reason:** MOB-SEC-006 (unverified login response shape), MOB-REL-002 (no request timeouts), MOB-SEC-007 (no role-based navigation), MOB-SEC-010 (no 429 handling), MOB-ARC-002 (unused endpoints).

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P2-1 | Verify and fix login response shape (`user.user_id`) | `src/hooks/useLogin.ts`, `backend/app/services/auth/login.py` (inspect) | Backend inspection required | Low | `useLogin` correctly extracts patient ID from login response | `setUserId` called with correct value after login; `getLatestVitalSigns` does not throw "No patient ID stored" |
| P2-2 | Add role-based navigation after login | `src/app/login.tsx`, `src/app/(patient)/_layout.tsx` | P2-1 (role field confirmed) | Medium | Staff users see staff-appropriate navigation; patients see patient tabs | `data.user.role` inspected post-login; navigation adapts accordingly |
| P2-3 | Add axios request timeout | `src/api/axios_client.ts` (line 122) | None | Low | Requests abort after configured timeout (e.g., 10s) | `timeout: 10000` in axios config; timeout errors surfaced via `normalizeError` |
| P2-4 | Add 429 rate-limit handling | `src/api/service_helpers.ts` (`normalizeError`), `src/api/axios_client.ts` (response interceptor) | None | Low | 429 responses produce a user-friendly "try again later" message | Login rate-limit (5/min) handled gracefully with retry guidance |
| P2-5 | Remove or mark unused API endpoints | `src/config/ApiConfig.ts` | None | Low | `API_ENDPOINTS` contains only consumed endpoints | Unused staff/dental/medical/overview endpoints removed or annotated as planned |

**Phase 2 exit criteria:** Login response shape verified and handled; role-based navigation works; timeouts configured; 429 handled; endpoint config is clean.

---

## Phase 3: State Management and Data Flow Improvements

**Objective:** Centralize business logic, eliminate duplication, and establish clear data-flow boundaries.

**Reason:** MOB-ARC-001 (duplicate appointment mapping), MOB-ARC-005 (no services layer), MOB-TEST-001 (no tests, logic hard to test).

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P3-1 | Deduplicate appointment mapping | `src/api/services/patient.service.ts` (export `mapBackendAppointment`), `src/hooks/usePatientOverview.ts` (import instead of local duplicate) | None | Low | Single source of truth for appointment mapping | `usePatientOverview.ts` imports `mapBackendAppointment` from `patient.service.ts`; local duplicate removed |
| P3-2 | Extract vitals/QR business logic to a service | `src/services/vitals.service.ts` (new), `src/utils/mapper.ts` | None | Low | QR parsing and vitals mapping are testable without UI | `mapVistraVitalsToVitalSigns` and version validation live in `vitals.service.ts`; screens import from there |
| P3-3 | Establish mock-vs-API boundary | `src/mock/` (gate mock data behind flag) | P1-5 (screens wired to API) | Low | Mock data clearly separated from production data paths | Mock imports exist only in development or behind `__DEV__` flag; production screens use API exclusively |

**Phase 3 exit criteria:** No duplicated business logic; vitals/QR logic is in a testable service; mock/data boundary is clear.

---

## Phase 4: Architecture and Module Organization

**Objective:** Improve modularity, navigation robustness, and configuration hygiene.

**Reason:** MOB-ARC-003 (`reactCompiler` experiment), MOB-INT-001 (no deep linking), MOB-ARC-004 (inconsistent naming), MOB-REL-003 (no error boundaries).

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P4-1 | Add error boundaries at root and patient tabs | `src/components/ErrorBoundary.tsx` (new), `src/app/_layout.tsx` | None | Low | Component errors do not crash the whole app; recovery UI shown | Error boundary catches test errors; shows "Something went wrong" with restart option |
| P4-2 | Implement deep-link handling | `src/app/_layout.tsx` or `src/app/index.tsx` | `expo-linking` already installed | Medium | `vistra://` URLs open the correct screens | Cold-start and warm-resume deep links navigate to expected route |
| P4-3 | Standardize endpoint naming | `src/config/ApiConfig.ts` | P2-5 | Low | All endpoint keys use one convention (snake_case, matching backend) | Grep shows consistent naming; no camelCase endpoint keys remain |
| P4-4 | Evaluate `reactCompiler` experiment | `vistra-mobile/app.json` | None | Low | Build behavior consistent between debug and production | `reactCompiler` disabled unless measured need justifies it |

**Phase 4 exit criteria:** Error boundaries present; deep links work; naming consistent; build config stable.

---

## Phase 5: Testing and Quality Improvements

**Objective:** Establish automated test coverage for critical workflows.

**Reason:** MOB-TEST-001 (zero tests), MOB-SEC-001, MOB-REL-001. Testing guards against regressions in the areas fixed in Phases 1–4.

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P5-1 | Set up test tooling (Jest + React Native Testing Library or Expo test) | `vistra-mobile/package.json`, jest config | `npx expo install` compatible versions | Medium | Test runner configured and able to execute | `npm test` (or `npx jest`) runs and passes a trivial test |
| P5-2 | Unit tests for validators and mapper | `src/utils/validators.test.ts`, `src/utils/mapper.test.ts` (new) | P5-1 | Low | Patient ID format, password rules, QR version validation covered | Tests pass for valid/invalid inputs; QR `VISTRA_VITALS` version check tested |
| P5-3 | Unit tests for error normalization | `src/api/service_helpers.test.ts` (new) | P5-1 | Low | 422/409/401/network errors normalized correctly | `normalizeError` returns correct `fail()` envelope for each status |
| P5-4 | Component tests for login and vitals preview | `src/app/login.test.tsx`, `src/app/record/VitalsPreviewScreen.test.tsx` (new) | P5-1, P3-2 | Medium | Login flow and vitals submission verified without backend | Mock axios; test submit success and error paths |
| P5-5 | API service tests with mocked axios | `src/api/services/*.test.ts` (new) | P5-1 | Medium | Service layer maps responses correctly | `patientService.getProfile` returns shaped data; errors normalized |

**Phase 5 exit criteria:** Test suite runs in CI; >=80% coverage on `src/utils/`, `src/api/service_helpers.ts`, `src/hooks/useLogin.ts`; critical user flows have component tests.

---

## Phase 6: Performance and User Experience

**Objective:** Optimize rendering, networking, and perceived performance where justified by measurement.

**Reason:** MOB-PERF-001 (no virtualization), MOB-REL-001 (offline handling), MOB-REL-004 (no offline UI).

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P6-1 | Virtualize records list | `src/app/(patient)/records.tsx` | None | Low | Records render with `FlatList` virtualization | `FlatList` with `getItemLayout` replaces `ScrollView` + `.map()` |
| P6-2 | Add connectivity monitoring and offline UI | `src/components/OfflineBanner.tsx` (new), `src/api/axios_client.ts` | `@react-native-community/netinfo` (native module, dev build) | Medium | Users see offline status; failed requests show retry | `netinfo` integrated; offline banner displays when disconnected |
| P6-3 | Profile images / image caching audit | `src/components/overview/`, `src/components/profile/` | `expo-image` already installed | Low | Images load efficiently with caching | `expo-image` used for network images where applicable; no unoptimized `require()` of remote URLs |

**Phase 6 exit criteria:** Records list virtualized; offline state communicated to users; no measurable render-performance regressions.

---

## Phase 7: Production Readiness and Release Hardening

**Objective:** Prepare the app for production deployment with security hardening and observability.

**Reason:** MOB-SEC-005 (screenshot protection), MOB-SEC-009 (certificate pinning evaluation), MOB-SEC-011 (crash reporting), MOB-ARC-003 (build config), missing `eas.json`.

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P7-1 | Add crash reporting (production builds only) | `vistra-mobile/package.json`, `src/app/_layout.tsx` | Sentry or equivalent (native module, dev build) | Medium | Production errors captured with stack traces | Sentry initialized; excludes sensitive data; only active in release builds |
| P7-2 | Add screenshot protection for sensitive screens | `src/app/(patient)/profile.tsx`, `src/app/record/VitalsPreviewScreen.tsx` | `expo-screen-capture` or platform APIs (native module, dev build) | Medium | Sensitive screens block screenshots/recording | `FLAG_SECURE` on Android; iOS capture notification handled |
| P7-3 | Evaluate certificate pinning | `src/api/axios_client.ts` | Security policy decision | Medium | Defense-in-depth against MITM if required | Decision documented; pinning implemented or explicitly deferred with rationale |
| P7-4 | Add EAS build configuration | `vistra-mobile/eas.json` (new) | None | Low | Reproducible development and production builds | `eas.json` with development, production, preview profiles |
| P7-5 | Production logging configuration | `src/api/axios_client.ts`, `src/hooks/` | Crash reporting (P7-1) | Low | No `console.log` of sensitive data in production; structured errors | Grep confirms no sensitive-data logging; errors routed to crash reporter |

**Phase 7 exit criteria:** Crash reporting active; screenshot protection on sensitive screens; EAS builds reproducible; no sensitive data in production logs.

---

## Implementation Order Summary

1. **Phase 1** (security + reliability) — do first, blocks everything else.
2. **Phase 2** (auth + API contracts) — depends on Phase 1 auth guard.
3. **Phase 3** (state + data flow) — can run in parallel with Phase 2.
4. **Phase 4** (architecture + navigation) — independent, any order.
5. **Phase 5** (testing) — should begin as soon as Phase 1 fixes are in place, to guard regressions.
6. **Phase 6** (performance) — data-driven; only after core correctness is established.
7. **Phase 7** (production hardening) — last, before release.

**Estimated total effort:** Phases 1–5 (core hardening + tests) represent the minimum viable path to production. Phases 6–7 are release-polish.

---

## Features That Should NOT Be Refactored

The following implementations are already sound and should be preserved as-is:

1. **Axios client with SecureStore token storage and refresh-token deduplication** (`src/api/axios_client.ts`) — well-implemented; do not replace with a different storage or client pattern.
2. **React Query server state with consistent query keys** (`src/hooks/usePatientOverview.ts`, `src/app/_layout.tsx`) — sound foundation; extend rather than replace.
3. **Expo Router typed-route navigation** (`src/app/_layout.tsx`, `src/app/(patient)/_layout.tsx`, `app.json` typedRoutes) — correct choice for Expo; keep.
4. **`expo-camera` QR scanner component** (`src/components/scanner/VitalsQrScanner.tsx`) — appropriate native API; keep the camera/Medical integration pattern.
5. **`useNativeDriver` animations and `AnimatedSplash` cleanup** (`src/components/ui/AnimatedSplash.tsx`, `src/app/(patient)/_layout.tsx`) — good native driver usage; do not replace with JS-driver animations.
6. **FlatList `getItemLayout` in welcome screen** (`src/app/index.tsx`) — correct virtualization pattern; keep as reference for other lists.

---

## Verification Steps Before Declaring Each Phase Complete

- Run `npx tsc --noEmit` (typecheck) — must pass.
- Run `npx expo lint` — must pass.
- Run `npx expo start` and manually verify the affected user flows.
- For Phase 5 tasks, run the test suite — must pass with required coverage.
- For native-module additions (P6-2, P7-1, P7-2), run `npx expo-doctor` and perform a development build (`npx expo run:android|ios` or `eas build --profile development`).

---

**End of roadmap.** This is a planning document only. No source files were modified during this audit.
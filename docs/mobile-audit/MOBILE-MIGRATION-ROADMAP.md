# VISTRA Mobile Application — Migration Roadmap

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Tue Dec 08 2026  
**Status:** Reflects completed re-architecture since the initial audit (Fri Dec 04 2026). Phase 1 is complete. Remaining work is testing, screenshot protection, offline handling, crash reporting, and records-list virtualization.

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

**Phase 1 is complete.** Phases 2–7 below reflect the remaining open findings. Do not implement this roadmap as a big-bang; proceed incrementally.

---

## Phase 1: Critical Security and Reliability Issues — COMPLETE

**Objective:** Eliminate the highest-risk security and reliability defects.  
**Status:** All tasks complete (verified Dec 08 2026).

| Task | Objective | Affected Modules | Status | Verification |
|---|---|---|---|---|
| P1-1 | Remove all `console.log` calls emitting patient/QR data | `src/features/patient/presentation/components/scanner/VitalsQrScanner.tsx`, `src/features/patient/presentation/screens/VitalsPreviewScreen.tsx` | ✅ Complete | Grep confirms no `console.log` of patient data; only `console.error` with error objects |
| P1-2 | Implement logout flow (UI + token cleanup + navigation) | `src/features/auth/application/hooks/useLogout.ts`, `src/features/auth/data/api/authService.ts`, `src/features/patient/presentation/screens/ProfileScreen.tsx` | ✅ Complete | Logout button present; after logout `getStoredAccessToken()` returns null; patient tabs redirect to login |
| P1-3 | Add `.env.example`, config guard, graceful config-error screen | `src/core/infrastructure/config/apiConfig.ts`, `src/shared/components/ConfigErrorScreen.tsx`, `vistra-mobile/.env.example`, `vistra-mobile/.env` | ✅ Complete | `.env.example` committed with placeholder values; `.env` (local, real URL) must not be committed; `ConfigErrorScreen` renders when `EXPO_PUBLIC_API_URL` missing |
| P1-4 | Add authentication guard on patient routes | `src/app/_layout.tsx`, `src/app/(patient)/_layout.tsx` | ✅ Complete | Unauthenticated/staff users redirected to `/login`; patient tab route only renders when authenticated + non-staff |
| P1-5 | Wire mock-only screens to backend endpoints | `src/features/patient/presentation/screens/{AppointmentsScreen, RecordsScreen, ProfileScreen, MedicalScreen, DentalScreen}.tsx`, `src/features/patient/application/hooks/usePatientOverview.ts`, `src/features/patient/data/api/patientService.ts` | ✅ Complete | Screens display backend data; mock data only in onboarding slides |

**Phase 1 exit criteria met:** No sensitive data in logs; logout works end-to-end; app starts with config guard; patient routes require auth; core screens backed by real API.

---

## Phase 2: Authentication and API Integration Improvements — COMPLETE

**Objective:** Harden the auth/session layer and ensure API contracts match the backend.  
**Status:** All tasks complete.

| Task | Objective | Affected Modules | Status |
|---|---|---|---|
| P2-1 | Verify and fix login response shape (`user.user_id`) | `src/features/auth/application/hooks/useLogin.ts` | ✅ Complete — reads `user.user_id`/`user.role` with optional guards |
| P2-2 | Add role-based navigation after login | `src/app/_layout.tsx` | ✅ Complete — staff redirected to login |
| P2-3 | Add axios request timeout | `src/core/infrastructure/http/axiosClient.ts` | ✅ Complete — `timeout: 10000` |
| P2-4 | Add 429 rate-limit handling | `src/core/infrastructure/http/axiosClient.ts` | ✅ Complete — `Retry-After` message |
| P2-5 | Annotate unused API endpoints | `src/core/infrastructure/config/apiConfig.ts` | ✅ Complete — `[CONSUMED]` / `[PLANNED]` markers |

**Phase 2 exit criteria met:** Login response shape handled; role-based navigation works; timeouts configured; 429 handled; endpoint config annotated.

---

## Phase 3: State Management and Data Flow Improvements — COMPLETE

**Objective:** Centralize business logic, eliminate duplication, establish clear data-flow boundaries.  
**Status:** All tasks complete.

| Task | Objective | Affected Modules | Status |
|---|---|---|---|
| P3-1 | Deduplicate appointment mapping | `src/features/patient/data/api/patientService.ts`, `src/features/patient/application/hooks/usePatientOverview.ts` | ✅ Complete — `mapBackendAppointment` single-sourced |
| P3-2 | Extract vitals/QR business logic to a service | `src/features/patient/data/api/vitalsService.ts` | ✅ Complete — `parseVitalsQr`, `mapVistraVitalsToVitalSigns` in service |
| P3-3 | Establish mock-vs-API boundary | `src/features/onboarding/data/mock/onboarding.ts` | ✅ Complete — mock only for onboarding slides |

**Phase 3 exit criteria met:** No duplicated business logic; vitals/QR logic in testable service; mock/data boundary clear.

---

## Phase 4: Architecture and Module Organization — COMPLETE

**Objective:** Re-architect to feature-based layered architecture; improve navigation robustness and configuration hygiene.  
**Status:** All tasks complete.

| Task | Objective | Affected Modules | Status |
|---|---|---|---|
| P4-1 | Add error boundaries at root | `src/shared/components/ErrorBoundary.tsx`, `src/app/_layout.tsx` | ✅ Complete |
| P4-2 | Implement deep-link handling | `src/app/_layout.tsx` | ✅ Complete — `Linking` handler for `vistra://` |
| P4-3 | Standardize endpoint naming | `src/core/infrastructure/config/apiConfig.ts` | ✅ Complete — consistent snake_case |
| P4-4 | Remove `reactCompiler` experiment | `app.json` | ✅ Complete — only `typedRoutes: true` remains |

**Phase 4 exit criteria met:** Error boundary present; deep links work; naming consistent; build config stable.

---

## Phase 5: Testing and Quality Improvements — NEXT (OPEN: MOB-TEST-001)

**Objective:** Establish automated test coverage for critical workflows.  
**Status:** Not started — zero test files exist.

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P5-1 | Set up test tooling (Jest + React Native Testing Library or Expo test) | `vistra-mobile/package.json`, jest config | `npx expo install` compatible versions | Medium | Test runner configured and able to execute | `npm test` / `npx jest` runs and passes a trivial test |
| P5-2 | Unit tests for validators and QR/mapper | `src/features/auth/application/validators.test.ts`, `src/features/patient/data/api/vitalsService.test.ts` | P5-1 | Low | Patient ID format, password rules, QR version validation covered | Tests pass for valid/invalid inputs; QR `VISTRA_VITALS` version check tested |
| P5-3 | Unit tests for error normalization | `src/core/infrastructure/serviceHelpers.test.ts` | P5-1 | Low | 422/409/401/429/network errors normalized correctly | `normalizeError` returns correct envelope for each status |
| P5-4 | Component tests for login and vitals preview | `src/features/auth/presentation/screens/LoginScreen.test.tsx`, `src/features/patient/presentation/screens/VitalsPreviewScreen.test.tsx` | P5-1, P3-2 | Medium | Login flow and vitals submission verified without backend | Mock axios; test submit success and error paths |
| P5-5 | API service tests with mocked axios | `src/features/patient/data/api/patientService.test.ts` | P5-1 | Medium | Service layer maps responses correctly | `patientService.getProfile` returns shaped data; errors normalized |

**Phase 5 exit criteria:** Test suite runs in CI; >=80% coverage on `src/features/auth/application/validators.ts`, `src/features/patient/data/api/vitalsService.ts`, `src/core/infrastructure/serviceHelpers.ts`; critical user flows have component tests.

---

## Phase 6: Performance and User Experience (OPEN: MOB-REL-001, MOB-REL-004, MOB-PERF-001)

**Objective:** Add connectivity monitoring, offline UI, and records-list virtualization.  
**Status:** Not started.

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P6-1 | Virtualize records list | `src/features/patient/presentation/screens/RecordsScreen.tsx` | None | Low | Records render with `FlatList` virtualization | `FlatList` with `getItemLayout` replaces `ScrollView` + `.map()` |
| P6-2 | Add connectivity monitoring and offline UI | `src/components/OfflineBanner.tsx` (new), `src/core/infrastructure/http/axiosClient.ts` | `@react-native-community/netinfo` (native module, dev build) | Medium | Users see offline status; failed requests show retry | `netinfo` integrated; offline banner displays when disconnected |
| P6-3 | Profile images / image caching audit | `src/features/patient/presentation/components/overview/`, `src/features/patient/presentation/components/profile/` | `expo-image` already installed | Low | Images load efficiently with caching | `expo-image` used for network images where applicable |

**Phase 6 exit criteria:** Records list virtualized; offline state communicated to users; no measurable render-performance regressions.

---

## Phase 7: Production Readiness and Release Hardening (OPEN: MOB-SEC-005, MOB-SEC-009, MOB-SEC-011)

**Objective:** Prepare the app for production deployment with security hardening and observability.  
**Status:** Not started.

| Task | Objective | Affected Modules | Dependencies | Risk | Expected Outcome | Acceptance Criteria |
|---|---|---|---|---|---|---|
| P7-1 | Add crash reporting (production builds only) | `vistra-mobile/package.json`, `src/app/_layout.tsx` | Sentry or equivalent (native module, dev build) | Medium | Production errors captured with stack traces | Sentry initialized; excludes sensitive data; only active in release builds |
| P7-2 | Add screenshot protection for sensitive screens | `src/features/patient/presentation/screens/{ProfileScreen, VitalsPreviewScreen}.tsx` | `expo-screen-capture` or platform APIs (native module, dev build) | Medium | Sensitive screens block screenshots/recording | `FLAG_SECURE` on Android; iOS capture notification handled |
| P7-3 | Evaluate certificate pinning | `src/core/infrastructure/http/axiosClient.ts` | Security policy decision | Medium | Defense-in-depth against MITM if required | Decision documented; pinning implemented or explicitly deferred with rationale |
| P7-4 | EAS build configuration | `vistra-mobile/eas.json` | None | Low | Reproducible development and production builds | Already present — verify profiles work |
| P7-5 | Production logging configuration | `src/core/infrastructure/http/axiosClient.ts`, `src/hooks/` | Crash reporting (P7-1) | Low | No `console.log` of sensitive data in production; structured errors | Grep confirms no sensitive-data logging; errors routed to crash reporter |

**Phase 7 exit criteria:** Crash reporting active; screenshot protection on sensitive screens; EAS builds reproducible; no sensitive data in production logs.

---

## Implementation Order Summary

1. **Phase 1–4** — Complete (verified Dec 08 2026).
2. **Phase 5** (testing) — **Next priority.** Guards against regressions in all previously fixed areas.
3. **Phase 6** (performance/offline) — Data-driven; after core correctness and tests.
4. **Phase 7** (production hardening) — Last, before release.

**Estimated total effort:** Phase 5 (testing setup + core coverage) is the minimum viable path to production. Phases 6–7 are release polish.

---

## Verification Steps Before Declaring Each Phase Complete

- Run `npx tsc --noEmit` (typecheck) — must pass.
- Run `npx expo lint` — must pass.
- Run `npx expo start` and manually verify the affected user flows.
- For Phase 5 tasks, run the test suite — must pass with required coverage.
- For native-module additions (P6-2, P7-1, P7-2), run `npx expo-doctor` and perform a development build (`npx expo run:android|ios` or `eas build --profile development`).

---

**End of roadmap.** This is a planning document only. No source files were modified during this documentation update.

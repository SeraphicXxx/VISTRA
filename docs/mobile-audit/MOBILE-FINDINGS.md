# VISTRA Mobile Application — Findings Register

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Tue Dec 08 2026  
**Status:** Reflects code changes made since the initial audit (Fri Dec 04 2026). Resolved findings are marked **[RESOLVED]** with resolution notes; open findings remain actionable.

---

## How to Read This Document

Each finding includes:
- **Finding ID** (e.g., MOB-SEC-001)
- **Category** (Security, Reliability, Architecture, Performance, Testing, etc.)
- **Severity** (Critical / High / Medium / Low / Informational)
- **Status** (Open / Resolved)
- **Affected files** (exact paths)
- **Evidence** (what was observed in the code)
- **Impact** (what could go wrong)
- **Recommended correction** (what to do)
- **Dependencies / prerequisites**
- **Estimated complexity** (Small / Medium / Large)

Findings are organized by severity: Critical → High → Medium → Low → Informational. Resolved findings are listed after open findings within each severity, marked **[RESOLVED]**.

**Audit rule applied:** Incomplete features are classified as incomplete, not defective. Speculative problems are not reported as confirmed vulnerabilities. No credentials, tokens, or patient data are disclosed.

---

## Critical Findings

No findings classified as **Critical** were confirmed in the current codebase.

> Note: Several findings approached criticality (console logging of sensitive patient data, no logout token cleanup) but were addressed during re-architecture and are now tracked as Resolved.

---

## High Findings

All High findings from the initial audit have been **resolved**. Listed below for historical reference.

### [RESOLVED] MOB-SEC-001: Sensitive Patient Data Logged to Console

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | High |
| **Status** | Resolved |
| **Affected files** | Previously: `src/components/scanner/VitalsQrScanner.tsx`, `src/app/record/VitalsPreviewScreen.tsx`. Now: `src/features/patient/presentation/components/scanner/VitalsQrScanner.tsx`, `src/features/patient/presentation/screens/VitalsPreviewScreen.tsx` |
| **Resolution** | All `console.log` calls emitting patient/QR data removed. Remaining console output is `console.error` with error objects only (no patient payloads). Verified via grep: 5 `console.error` matches, none logging patient data. |
| **Estimated complexity** | Small (done) |

### [RESOLVED] MOB-SEC-002: No Logout Flow or Token Cleanup UI

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | High |
| **Status** | Resolved |
| **Affected files** | `src/features/auth/application/hooks/useLogout.ts`, `src/features/auth/data/api/authService.ts`, `src/features/patient/presentation/screens/ProfileScreen.tsx` |
| **Resolution** | Logout flow implemented: `useLogout` calls backend `/auth/logout/`, then `clearTokens()` (SecureStore), `queryClient.clear()`, and `router.replace(ROUTES.public.login)`. Logout button present in ProfileScreen. On backend failure, local tokens are still purged. |
| **Estimated complexity** | Small (done) |

### [RESOLVED] MOB-SEC-003: No `.env` File; Runtime Config May Crash App

| Field | Value |
|---|---|
| **Category** | Security / Reliability |
| **Severity** | High |
| **Status** | Resolved (with version-control caveat) |
| **Affected files** | `src/core/infrastructure/config/apiConfig.ts`, `src/shared/components/ConfigErrorScreen.tsx`, `vistra-mobile/.env`, `vistra-mobile/.env.example` |
| **Resolution** | `.env` and `.env.example` now exist. `isApiConfigured()` guard returns false gracefully; `ConfigErrorScreen` renders setup instructions instead of crashing. `axiosClient.ts` resolves `baseURL` lazily per-request. **Caveat:** `vistra-mobile/.env` contains a real API URL (`http://192.168.254.220:8000`) — must not be committed; only `.env.example` should be versioned. |
| **Estimated complexity** | Small (done) |

### [RESOLVED] MOB-DATA-001: Patient-Facing Records and Appointments Use Mock Data, Not Backend

| Field | Value |
|---|---|
| **Category** | Data Integrity / Architecture |
| **Severity** | High |
| **Status** | Resolved |
| **Affected files** | `src/features/patient/presentation/screens/{AppointmentsScreen, RecordsScreen, ProfileScreen, MedicalScreen, DentalScreen}.tsx`, `src/features/patient/application/hooks/usePatientOverview.ts`, `src/features/patient/data/api/patientService.ts` |
| **Resolution** | Appointments, records, profile (personal/medical/family/vitals), medical, and dental screens are all wired to backend API hooks (`usePatientAppointments`, `usePatientMedicalDentalSummary`, `usePatientProfile`, `usePatientMedicalTab`, `usePatientDentalTab`, `usePatientLatestVitalSigns`). Mock data now used only for onboarding welcome slides (`src/features/onboarding/data/mock/onboarding.ts`), which is appropriate. |
| **Estimated complexity** | Medium (done) |

### [RESOLVED] MOB-SEC-004: No Authentication Guard on Patient Routes

| Field | Value |
|---|---|
| **Category** | Security / Authorization |
| **Severity** | High |
| **Status** | Resolved |
| **Affected files** | `src/app/_layout.tsx` |
| **Resolution** | Auth guard implemented: reads `getStoredAccessToken()` / `getStoredRole()` on startup and re-checks on navigation to protected routes (`(patient)`, `appointment`, `record`, `dental-record`). Unauthenticated or `staff` users redirected to `/login`. Patient tab route only renders when `isAuthenticated && userRole !== "staff"`. |
| **Estimated complexity** | Medium (done) |

---

## Medium Findings

### MOB-SEC-005: No Screenshot / Screen Recording Protection (OPEN)

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | Medium |
| **Status** | Open |
| **Affected files** | None — no screen protection implemented anywhere in `vistra-mobile/src`. |
| **Evidence** | No use of `expo-screen-capture`, `react-native-window-manager` (Android `FLAG_SECURE`), or iOS `UIScreen.isCaptured` equivalent. Sensitive screens (profile, vitals, records) can be captured via screenshot or screen recording. |
| **Impact** | Patient health information displayed on screen can be captured and shared without the app's knowledge. For a clinic management system handling PHI-adjacent data, this is a privacy gap. |
| **Recommended correction** | Add screenshot prevention for sensitive screens (profile, vitals, records). On Android, use `expo-screen-capture` or `WindowManager.FLAG_SECURE`; on iOS, register for `UIScreen.capturedDidChange` notification. At minimum, add a UI watermark or policy notice. Evaluate against clinic compliance requirements. |
| **Dependencies** | `npx expo install expo-screen-capture` (native module, requires development build). |
| **Estimated complexity** | Medium |

### MOB-REL-001: No Offline Handling or Network Resilience (OPEN)

| Field | Value |
|---|---|
| **Category** | Reliability |
| **Severity** | Medium |
| **Status** | Open |
| **Affected files** | `src/core/infrastructure/http/axiosClient.ts` (no offline detection), `src/hooks`-equivalents in `features/patient/application/hooks/` (React Query with default retry, no offline awareness) |
| **Evidence** | Axios instance has `timeout: 10000` but no offline detection. No `@react-native-community/netinfo` usage detected. React Query used with default retry; no offline queue, no `staleTime`/`gcTime` tuning, no "you are offline" UI. |
| **Impact** | Under poor or no network, requests fail without user feedback, mutations are lost, and there is no way to retry or queue actions for later synchronization. Users cannot determine whether the app is offline or the backend is slow. |
| **Recommended correction** | Add `@react-native-community/netinfo` for connectivity monitoring. Add React Query `retry` and `staleTime` policies. Show offline indicators. Do **not** implement offline writes unless conflict resolution and sync are designed (per audit rules). |
| **Dependencies** | `npx expo install @react-native-community/netinfo` (native module, requires development build). |
| **Estimated complexity** | Medium |

### MOB-PERF-001: No Virtualization for Records List (OPEN — tracked as Medium for visibility)

| Field | Value |
|---|---|
| **Category** | Performance |
| **Severity** | Medium (visibility) / Low (actual impact) |
| **Status** | Open |
| **Affected files** | `src/features/patient/presentation/screens/RecordsScreen.tsx` |
| **Evidence** | `RecordsScreen` renders all records via `.map()` inside a `ScrollView`. No `FlatList` virtualization. With many records, this renders every row at once. |
| **Impact** | Scroll performance degrades as the number of patient records grows. Not a current problem (mock data replaced by API, but real datasets can grow). |
| **Recommended correction** | Replace `ScrollView` + `.map()` with `FlatList` (or `FlashList`) with `getItemLayout` for virtualization, similar to the welcome screen's `FlatList` in `index.tsx` (onboarding). |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### [RESOLVED] Medium findings from initial audit (historical)

| ID | Summary | Resolution |
|---|---|---|
| MOB-ARC-001 | Duplicate appointment mapping logic | **Resolved:** `mapBackendAppointment` single-sourced from `patientService.ts`, imported by `usePatientOverview.ts`. |
| MOB-SEC-006 | Unverified login response shape (`user.user_id`) | **Resolved:** `useLogin.ts` reads `data.user?.user_id` and `data.user?.role` with optional guards. Verify backend contract remains. |
| MOB-REL-002 | No request timeout configuration | **Resolved:** `timeout: 10000` in axios client. |
| MOB-SEC-007 | No role-based navigation | **Resolved:** `role` stored from login; staff redirected to login; patient-only tabs. |
| MOB-SEC-008 | Hardcoded fallback vitals values | **Resolved:** `VitalsPreviewScreen.tsx` shows error on parse failure; no hardcoded fallback submitted to backend. |
| MOB-REL-003 | No error boundaries | **Resolved:** `ErrorBoundary.tsx` wraps the root stack. |
| MOB-INT-001 | No deep link handling | **Resolved:** `Linking.addEventListener` + `getInitialURL()` in `_layout.tsx` handle `vistra://` URLs. |
| MOB-ARC-002 | Many defined API endpoints unused | **Resolved (partial):** `API_ENDPOINTS` annotated `[CONSUMED]` / `[PLANNED]`; consumed endpoints match wired screens. |
| MOB-ARC-003 | `reactCompiler` experiment enabled | **Resolved:** Removed from `app.json` experiments (only `typedRoutes: true` remains). |
| MOB-ARC-004 | Inconsistent endpoint naming | **Resolved:** `API_ENDPOINTS` uses consistent snake_case. |
| MOB-SEC-010 | No 429 rate-limit handling | **Resolved:** 429 handling in axios response interceptor with `Retry-After` message. |
| MOB-ARC-005 | No `src/services/` business logic layer | **Resolved:** Feature-based layered architecture with `features/*/data/api` services and `features/*/application/hooks`. |

---

## Low Findings

### MOB-SEC-009: No Certificate Pinning (OPEN)

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | Low |
| **Status** | Open |
| **Affected files** | `src/core/infrastructure/http/axiosClient.ts` |
| **Evidence** | Axios uses default TLS without custom `httpsAgent` or certificate pinning. |
| **Impact** | Standard TLS validation sufficient for most threats; defense-in-depth gap for a health-data app. Not a confirmed vulnerability. |
| **Recommended correction** | Evaluate certificate pinning via `expo-pinning` or custom axios transport if required by clinic security policy. Not required for MVP. |
| **Estimated complexity** | Medium |

### MOB-SEC-011: No Production Logging / Crash Reporting (OPEN)

| Field | Value |
|---|---|
| **Category** | Security / Operations |
| **Severity** | Low |
| **Status** | Open |
| **Affected files** | No crash reporting configured; `package.json` has no Sentry or equivalent. |
| **Evidence** | No `expo-sentry`, `@sentry/react-native`, or similar. No structured production logging. Sensitive-data `console.log` removed (see MOB-SEC-001 resolved). |
| **Impact** | Production errors (failed logins, API crashes) are invisible unless users report them. No stack traces, no crash rates. |
| **Recommended correction** | Add crash reporting (e.g., Sentry) for production builds only. Configure to exclude sensitive data from error payloads. |
| **Dependencies** | Native module install; development build required. |
| **Estimated complexity** | Medium |

### MOB-REL-004: No Network/Offline UI Feedback (OPEN)

| Field | Value |
|---|---|
| **Category** | Reliability / UX |
| **Severity** | Low |
| **Status** | Open |
| **Affected files** | No network status component in `src/shared/components/` or screens. |
| **Evidence** | No "offline" banner, no retry button on failed requests beyond React Query's default retry, no `netinfo` usage. |
| **Impact** | Users cannot distinguish offline from slow backend. Failed mutations appear to "just not work" with no recovery path. |
| **Recommended correction** | Add connectivity monitoring and offline banner (pairs with MOB-REL-001). Show retry actions for failed mutations. |
| **Dependencies** | `@react-native-community/netinfo`. |
| **Estimated complexity** | Small |

### MOB-TEST-001: Zero Test Coverage (OPEN)

| Field | Value |
|---|---|
| **Category** | Testing |
| **Severity** | Medium (impact) / Low (priority as a gap) |
| **Status** | Open |
| **Affected files** | Entire `vistra-mobile/src` — no `*.test.*` or `*.spec.*` files; `jest`/`testing-library` not in devDependencies. |
| **Evidence** | Glob for `*.test.*` and `*.spec.*` returned zero results. No Jest, React Native Testing Library, Detox, or E2E configuration. |
| **Impact** | No automated verification of login, QR parsing, vital-sign submission, or error handling. Regressions can ship undetected. |
| **Recommended correction** | Add unit tests for `vitalsService.ts`, `validators.ts`, `serviceHelpers.ts`; component tests for `LoginScreen`, `VitalsQrScanner`, `VitalsPreviewScreen`; service tests with mocked axios. Target 80%+ coverage on business-logic modules. |
| **Dependencies** | Install `jest`, `@testing-library/react-native`, `jest-expo` (or Expo test support). |
| **Estimated complexity** | Medium (initial setup) + Small per test |

---

## Summary of Findings by Severity

| Severity | Open | Resolved | Finding IDs (open) |
|---|---|---|---|
| Critical | 0 | 0 | — |
| High | 0 | 5 | MOB-SEC-001, MOB-SEC-002, MOB-SEC-003, MOB-DATA-001, MOB-SEC-004 |
| Medium | 3 | 12 | MOB-SEC-005, MOB-REL-001, MOB-PERF-001 |
| Low | 3 | 1 | MOB-SEC-009, MOB-SEC-011, MOB-REL-004 |
| Informational | 3 | 0 | MOB-INF-001, MOB-INF-002, MOB-INF-003 |

**Total open: 6** (0 Critical, 0 High, 3 Medium, 3 Low, 0 Informational)  
**Total resolved: 21**

---

### Informational Findings (unchanged)

#### MOB-INF-001: Secure Store + Refresh Deduplication Is a Sound Pattern
Tokens stored in Expo SecureStore; `refreshPromise` deduplicates concurrent refresh requests; on failure `secureStore.clear()` invalidates session. Well-implemented; preserve.

#### MOB-INF-002: React Query Used Consistently for Server State
QueryClient at root; consistent query keys (`["patient", "profile"]`, etc.); `isLoading`/data patterns. Extend to all API-backed screens (now done for patient screens).

#### MOB-INF-003: Native-Appropriate APIs Chosen
`expo-camera`, `expo-secure-store`, `react-native-safe-area-context`, `expo-linking`, `expo-router`, `expo-image-picker`. Correct use of Expo-native APIs.

---

**End of findings register.** This is a read-only assessment. No source files were modified during this documentation update.

# VISTRA Mobile Application — Architecture & Engineering Audit

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Fri Dec 04 2026  
**Auditor:** Senior React Native Architect / Mobile Security Engineer  

---

## Executive Summary

The VISTRA mobile application is an Expo SDK 57 / React Native 0.86.3 patient portal built with Expo Router, TanStack React Query, axios, and NativeWind. It implements a functional patient-facing UI with login, overview, appointments, records, profile, and a QR-based vital-sign intake workflow tied to a kiosk.

**Overall assessment:** The mobile application has a **workable foundation** but is **not production-ready** as a patient data-handling application. It follows several sound patterns (secure token storage via Expo SecureStore, token refresh deduplication, React Query for server state, centralized axios client), but has significant gaps: **no automated tests**, **no `.env` file**, **no logout flow**, **no role-based navigation**, **heavy reliance on mock data** across core screens, **sensitive data logged to console**, and **no offline handling**. The architecture should be **incrementally improved**, not rewritten.

---

## 1. Current Technology Stack

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Framework | React Native | 0.86.3 | |
| React | React | 19.2.3 | |
| Navigation | Expo Router | ~57.0.29 | Typed routes enabled |
| Build system | Expo SDK | ~57.0.31 | CNG (no `ios/`/`android/` dirs) |
| Styling | NativeWind / Tailwind | ^4.2.7 / ^3.4.19 | |
| HTTP client | axios | ^1.20.0 | Centralized client with interceptors |
| Server state | @tanstack/react-query | ^5.104.5 | QueryClient at root layout |
| Secure storage | expo-secure-store | ~57.0.4 | Token storage |
| Camera/QR | expo-camera | ~57.0.6 | `CameraView` barcode scanner |
| Fonts | @expo-google-fonts | various | Inter, JetBrains Mono, Poppins |
| Animation | react-native-reanimated | 4.5.1 | Animated timing, useNativeDriver |
| TypeScript | TypeScript | ~6.0.3 | Strict mode enabled |
| Lint | expo lint | — | ESLint via Expo |

**Notable absences:** No testing library (Jest/React Native Testing Library), no crash reporting (Sentry), no offline storage (MMKV/AsyncStorage beyond SecureStore), no form library (React Hook Form/Zod), no image picker, no deep-link handler, no `.env` file.

---

## 2. Current Architecture Overview

### 2.1 Entry and Routing

- `src/app/_layout.tsx` — Root layout. Wraps everything in `QueryClientProvider` and an Expo Router `Stack` with three screens: `index` (welcome), `login`, and `(patient)` (patient tab group). Splash screen (`AnimatedSplash`) shown until fonts load. `SplashScreen.preventAutoHideAsync()` + `hideAsync()` on font load.
- `src/app/(patient)/_layout.tsx` — Patient tab navigator with four tabs: overview, appointments, records, profile. Header (`AppHeader`) includes QR scan button and notifications. Contains `handleKioskScan()` which parses a JSON QR payload and navigates to `VitalsPreviewScreen` passing vitals as a JSON string in route params.
- `src/app/index.tsx` — Welcome/onboarding screen (auto-sliding `FlatList`, "Log in" button → `/login`).
- `src/app/login.tsx` — Login screen (Patient ID + password, custom validation, `useLogin` hook, redirects to `/(patient)/overview` on success).
- `src/app/record/VitalsPreviewScreen.tsx` — Vital-sign review/confirmation screen. Receives vitals via route param JSON, shows fallback values if parsing fails, submits to `patientService.createVitalSigns()`.
- `src/app/record/[id].tsx`, `src/app/dental-record/[id].tsx`, `src/app/appointment/[id].tsx` — Dynamic route screens (exist but were not fully inspected; referenced from records screen links).

### 2.2 Patient Tabs (all under `src/app/(patient)/`)

| Screen | Data Source | Status |
|---|---|---|
| `overview.tsx` | React Query hooks (`usePatientProfile`, `usePatientAppointments`, `usePatientMedicalDentalSummary`, `usePatientLatestVitalSigns`) | API-backed |
| `appointments.tsx` | Mock (`PATIENT_APPOINTMENTS` from `src/mock/appointments.ts`) | Mock-only; local state add, no API |
| `records.tsx` | Mock (`PATIENT_RECORDS` from `src/mock/records.ts`) | Mock-only; no API |
| `profile.tsx` | Mix: mock (`PATIENT_PROFILE` for personal/medical/family/results) + API (`usePatientLatestVitalSigns` for vitals tab) | Mixed |
| `medical.tsx` | None | Placeholder — empty state only |
| `dental.tsx` | None | Placeholder — empty state only |

### 2.3 API Layer (`src/api/`)

| File | Responsibility |
|---|---|
| `axios_client.ts` | Axios instance, Bearer token interceptor, response interceptor (401→refresh, 422→validation error, 409→conflict), token SecureStore helpers, `setTokens`/`clearTokens`/`getStoredAccessToken`/`getStoredUserId`, error classes (`FastAPIValidationError`, `FastAPIConflictError`), `apiClient<T>()` wrapper |
| `service_helpers.ts` | `ok()`/`fail()` envelopes, `ServiceError` class, `normalizeError()`, `handleServiceErrors()` wrapper |
| `services/auth.service.ts` | `login`, `refresh`, `logout` service methods |
| `services/patient.service.ts` | `getProfile`, `getAppointments`, `getMyAppointments`, `getMedicalDentalSummary`, `createVitalSigns`, `getLatestVitalSigns`, `mapBackendAppointment()` |

### 2.4 Configuration

- `src/config/ApiConfig.ts` — `getApiUrl()` reads `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_PROD_API_URL` / `EXPO_PUBLIC_IS_PROD`. Defines `API_ENDPOINTS` for auth, staff, patient, vitalSigns, appointment, dental, medical, overview. Many endpoints defined but not consumed by any mobile service/screen.
- `app.json` — App config: scheme `vistra`, bundle ID `com.vistra_mobile`, camera permission plugin, expo-router plugin, expo-secure-store plugin, typedRoutes + reactCompiler experiments enabled. Version `1.0.0`.

### 2.5 Mock Data Layer (`src/mock/`)

`auth.ts`, `appointments.ts`, `profile.ts`, `records.ts`, `recordDetails.ts`, `overview.ts`, `vitals.ts`, `onboarding.ts`, `healthRisk.ts`, `dentalExamination.ts`, `dentalChart.ts`. These back multiple screens that are not yet wired to the backend.

### 2.6 Hooks

| File | Purpose |
|---|---|
| `src/hooks/useLogin.ts` | React Query mutation for login; persists tokens + user_id to SecureStore |
| `src/hooks/usePatientOverview.ts` | React Query queries for profile, appointments, latest vitals, medical-dental summary |
| `src/hooks/use-theme.ts`, `use-color-scheme.ts`, `use-color-scheme.web.ts` | Theme/color-scheme utilities |

### 2.7 Components

- `components/ui/` — Button, Input, Toast, LiveDot, PlaceholderScreen, AnimatedSplash
- `components/scanner/` — VitalsQrScanner (expo-camera Modal), QrScanButton
- `components/navigation/` — AppHeader, PatientTabBar, SubHeader
- `components/overview/` — WelcomeHero, VitalsRow, UpcomingAppointmentCard, RecentVisitsPanel, HealthSummaryRow, HealthRiskCard, ComingSoonCard
- `components/profile/` — ProfileHeader, ProfileMenu, PersonalTab, MedicalHistoryTab, FamilyHistoryTab, ExaminationResultsTab, HealthRiskTab, VitalsTab, ProfileShared
- `components/appointments/` — AppointmentCard, NewAppointmentModal, NewAppointmentForm
- `components/animation/` — Reveal, PressScale
- `components/dental/` — ToothChart

---

## 3. Project Structure Analysis

### Strengths

- **Clear separation of concerns by layer:** `api/` (client, services, helpers), `components/` (UI, scanner, navigation, overview, profile, appointments, animation), `hooks/`, `mock/`, `constants/`, `utils/`, `styles/`, `app/` (routes). Each directory has a coherent responsibility.
- **Feature-scoped components:** Profile sub-tabs (PersonalTab, MedicalHistoryTab, etc.) are separate files under `components/profile/`.
- **Styles separated from components:** Each feature area has its own `.styles.ts` file.
- **No `models/` directory misuse:** Per AGENTS.md, `backend/app/models/` is empty and unused; the mobile has no equivalent anti-pattern.
- **Typed routes:** Expo Router `typedRoutes: true` enabled in `app.json`.

### Weaknesses

1. **No `.env` file exists.** `src/config/ApiConfig.ts` reads `process.env.EXPO_PUBLIC_API_URL` etc., but no `.env` file is present in `vistra-mobile/`. Per AGENTS.md, `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000` must be set. Without it, `getApiUrl()` throws at module load time (`axios_client.ts` line 73 calls `getApiUrl()` eagerly), which will crash the app in any environment without inline env vars.
2. **Duplicate appointment mapping logic.** `patientService.mapBackendAppointment()` (`src/api/services/patient.service.ts:171`) and `usePatientOverview.mapBackendAppointment()` (`src/hooks/usePatientOverview.ts:14`) are nearly identical duplicates.
3. **Mock and API code co-located without clear boundaries.** `profile.tsx` imports mock `PATIENT_PROFILE` for most tabs but uses API for vitals. `appointments.tsx` and `records.tsx` are entirely mock. There is no feature flag or abstraction to switch between mock and API cleanly.
4. **Screens under `src/app/` that are not navigation destinations.** `record/[id].tsx`, `dental-record/[id].tsx`, `appointment/[id].tsx` exist as dynamic routes but `records.tsx` links to them (`/record/${record.id}`, `/dental-record/${record.id}`) without verifying they are registered/wired.
5. **No `src/services/` (business logic) layer separate from API services.** Business logic (e.g., QR payload parsing, vital-sign mapping) lives in `utils/mapper.ts` and directly in screen components. This is acceptable for current size but will not scale.

### Naming Conventions

- Generally consistent: PascalCase components, camelCase functions/variables, `kebab-case` or `snake_case` API endpoint constants.
- One inconsistency: `ApiConfig.ts` mixes camelCase (`get_my_profile`) and function-style (`getStaffById`, `get_latest`). The `get_latest` function returns a path with `patient/${patientId}/latest` while `getSummaryRecord` returns `profiles/${patientId}/`. Minor.

---

## 4. Architecture Evaluation

| Dimension | Score (1-10) | Evidence & Explanation |
|---|---|---|
| Separation of concerns | 7 | UI, API services, and hooks are separated. Token storage, error normalization, and API client are centralized. However, business logic (QR parsing, vitals mapping) leaks into screen components (`profile.tsx`, `VitalsTab.tsx`, `VitalsPreviewScreen.tsx`), and mock/API boundaries are blurred. |
| Modularity | 6 | Feature folders exist (`profile/`, `overview/`, `appointments/`, `scanner/`). But screens import mock data directly (`PATIENT_PROFILE`, `PATIENT_APPOINTMENTS`, `PATIENT_RECORDS`), creating tight coupling to mock data. No abstraction layer for mock vs. API switching. |
| Maintainability | 6 | Code is readable, typed, and organized. But duplicated logic (appointment mapping in two places), hardcoded fallback values (`fallbackVitals` in `VitalsPreviewScreen.tsx`), and console logging of sensitive data reduce maintainability. No tests to guard regressions. |
| Scalability | 5 | Adding new backend-backed features requires touching multiple files (ApiConfig endpoint, service method, hook, screen). No repository/service abstraction beyond axios. No offline queue. No feature flags. The mock-data dependency means new developers cannot easily tell what is real vs. stubbed. |
| Security | 4 | Tokens in SecureStore (good), refresh deduplication (good), Bearer header interceptor (good). **Critical gaps:** no logout flow/token cleanup UI, tokens never cleared on logout, sensitive patient data logged to `console.log` (QR payload, vitals payload), no screenshot prevention, no certificate pinning, no input sanitization beyond basic validators, no `.env` (secrets could be hardcoded), no role-based access control on screens. |
| Reliability | 5 | React Query provides caching/retry. Axios response interceptor handles 401 refresh. But no offline detection, no request timeout configuration, no duplicate submission prevention on mutations, no error boundaries, no network status handling. |
| Performance | 7 | `FlatList` with `getItemLayout` (welcome screen), `detachInactiveScreens` on tabs, `useNativeDriver` for animations. But no virtualization for long lists (records uses `ScrollView` + map), no image caching configuration beyond `expo-image` (installed but usage unverified), no `React.memo` where clearly beneficial (though not recommended everywhere). |
| Testability | 2 | **Zero test files** exist in the project. No unit, component, integration, or E2E tests. Business logic is not separated from UI (QR parsing in components), making unit testing difficult without refactoring. |
| Backend integration | 6 | Endpoints defined in `ApiConfig.ts` largely match backend routes under `/api/v1/`. Auth, profile, appointments, vital-signs, and medical-dental summary are wired. However: (a) mobile expects `data.user.user_id` from login but backend `LoginResponse.user` is `dict[str, Any]` — contents unverified; (b) many defined endpoints (staff CRUD, patient create/update, dental/medical CRUD, overview stats) are unused; (c) mock screens bypass the backend entirely; (d) no API contract validation/spec-driven checks. |
| Mobile readiness | 6 | Expo SDK 57 + RN 0.86.3 are compatible. Camera permission declared in app.json plugin. Safe areas handled. Splash screen configured. No EAS build config (`eas.json` not found). No `.env`. No production logging/crash reporting. `reactCompiler` experiment enabled (may affect debuggability). |

**Overall architecture score: 5.5 / 10** — Functional foundation with sound patterns in networking and storage, but major gaps in testing, security hygiene, logout/session management, mock/API separation, and production readiness.

---

## 5. Findings with Evidence

Findings are detailed in `MOBILE-FINDINGS.md`. Summary of categories:

- **Critical (0):** No direct patient data exposure or auth compromise confirmed in the current code, but several high-risk issues approach criticality (console logging of sensitive data, no logout token cleanup, missing .env).
- **High (4):** Missing `.env` / runtime config crash risk; no logout flow or token cleanup; sensitive data logged to console; mock data used for patient-facing records/appointments (data integrity risk).
- **Medium (7):** Duplicate appointment mapping; no request timeouts; no offline handling; no role-based navigation; hardcoded fallback vitals; no screenshot prevention; no error boundaries; no deep-link handling; unverified login response shape (`user.user_id`).
- **Low (4):** Inconsistent endpoint naming; unused API endpoints defined in ApiConfig; no image caching config; unused `reactCompiler` experiment; missing `expo-secure-store` import guard.
- **Informational (3):** Sound SecureStore + refresh-dedup pattern; React Query usage; `detachInactiveScreens`; flat list `getItemLayout`; `useNativeDriver` animations.

---

## 6. Security Assessment

### What is done well

1. **Token storage in Expo SecureStore** (`src/api/axios_client.ts:20-44`) — access token, refresh token, and user_id stored in platform-backed encrypted storage, not AsyncStorage.
2. **Token refresh with deduplication** (`src/api/axios_client.ts:75-116`) — `refreshPromise` prevents thundering-herd concurrent refresh requests; on refresh failure, `secureStore.clear()` is called and session is invalidated.
3. **Automatic Bearer token injection** on every request via axios request interceptor (`axios_client.ts:129-140`).
4. **401 → refresh → retry** flow in response interceptor (`axios_client.ts:182-224`).
5. **422 and 409 mapped to typed error classes** (`FastAPIValidationError`, `FastAPIConflictError`) and normalized by `normalizeError()` in `service_helpers.ts`.
6. **Camera permission declared via config plugin** in `app.json` (`expo-camera` plugin with purpose string).
7. **No service-role or admin credentials in mobile code.** Confirmed — only `EXPO_PUBLIC_*` env vars are used.

### Security gaps and risks

| # | Issue | Severity | Location |
|---|---|---|---|
| S1 | **Sensitive patient data logged to console** — QR payload, decoded data, and vitals submission payload are logged via `console.log`. In production (React Native dev/prod), these logs may be accessible via device logs, crash reports, or logcat. | High | `src/components/scanner/VitalsQrScanner.tsx:45-48`, `src/app/record/VitalsPreviewScreen.tsx:82-83` |
| S2 | **No logout flow exists** — No logout button, no endpoint call to `/auth/logout/`, no `clearTokens()` invocation from UI. Tokens persist in SecureStore indefinitely after the user stops using the app. | High | No logout screen/component found; `authService.logout` defined but never called from any screen |
| S3 | **No session restoration guard** — On app resume, no check that tokens are still valid before rendering patient screens. Root stack renders `(patient)` route unconditionally if navigated there. | High | `src/app/_layout.tsx:40-44` — no auth guard on `(patient)` route |
| S4 | **No role-based navigation** — All four patient tabs are shown regardless of the user's actual role. A staff user logging in would see patient-only screens with no staff functionality. | Medium | `src/app/(patient)/_layout.tsx:59-66` — static tab list, no role check |
| S5 | **No screenshot/screen recording protection** — Sensitive patient data (profile, vitals, records) can be captured via screenshots or screen recording. No `WindowManager.FLAG_SECURE` (Android) or equivalent iOS protection. | Medium | No screen protection found anywhere |
| S6 | **No `.env` file; config read at module load** — `getApiUrl()` throws if `EXPO_PUBLIC_API_URL` is unset, crashing the app. Developers may be tempted to hardcode URLs. | High | `src/config/ApiConfig.ts:1-15`, `src/api/axios_client.ts:73` |
| S7 | **No certificate pinning / SSL pinning** — axios uses default TLS validation. Sufficient for most, but for a patient-data app handling health information, pinning adds defense-in-depth against MITM. | Medium | `src/api/axios_client.ts:122-127` — no `httpsAgent` or custom transport |
| S8 | **Login response shape assumption** — Mobile `useLogin.ts` accesses `data.user?.user_id`, but backend `LoginResponse.user` is typed as `dict[str, Any]` in `responses.py:58`. Actual key `user_id` presence depends on `login_user()` service implementation, unverified. | Medium | `src/hooks/useLogin.ts:23-25` vs `backend/app/schemas/response_dto/responses.py:56-61` |
| S9 | **No rate-limit handling on client** — Backend rate-limits login (5/min). Mobile has no retry-after or backoff handling for 429 responses. | Low | `service_helpers.ts:139-150` handles non-500 statuses generically, no 429-specific logic |

---

## 7. Performance Assessment

| Area | Assessment | Evidence |
|---|---|---|
| List virtualization | Partial | Welcome `FlatList` uses `getItemLayout` (good). Records screen uses `ScrollView` + `.map()` without virtualization — acceptable for small lists but will degrade with many records. |
| Image loading | Unknown | `expo-image` is installed but no image component usage was verified in inspected files. `require()` for local assets used in onboarding and splash. |
| Animations | Good | `useNativeDriver: true` on all `Animated.timing` calls. `AnimatedSplash` cleans up animations in cleanup function. |
| Re-renders | Moderate | No `React.memo`, `useMemo`, or `useCallback` overuse (good). `useMemo` used appropriately in `overview.tsx` and `records.tsx` for derived data. |
| Network | Moderate | React Query provides caching. No request timeouts configured on axios instance. No offline detection or request queue. |
| Startup | Moderate | Splash screen shown during font load. `QueryClient` instantiated at module scope in `_layout.tsx` (new instance per render — minor, React re-renders are infrequent here). |
| Bundle size | Moderate | `react-native-reanimated` 4.5.1 + `expo-glass-effect` + `expo-linear-gradient` add native weight. No tree-shaking concerns identified. |

**No critical performance problems confirmed.** No measurable evidence of slow renders, memory leaks, or excessive network requests. Optimization should be data-driven (e.g., Flipper/React Native DevTools profiling) rather than preemptive `React.memo` everywhere.

---

## 8. Testing Assessment

**No tests exist.** Confirmed via glob: zero `*.test.*` or `*.spec.*` files in `vistra-mobile/`. No Jest, no React Native Testing Library, no Detox, no E2E configuration.

Critical workflows without automated tests:
- Login / authentication (token storage, refresh, error handling)
- QR scan → parse → preview → submit vital signs
- Patient profile and appointments retrieval
- Form validation (Patient ID format, password strength)
- Logout and session cleanup
- Error handling (401, 422, 409, network errors)

**Recommendation:** Add unit tests for `utils/mapper.ts` (QR parsing, version validation), `utils/validators.ts` (Patient ID, password), `service_helpers.ts` (error normalization). Add component tests for `VitalsQrScanner`, `LoginScreen`, `VitalsPreviewScreen`. Add API service tests using mocked axios. Target 80%+ coverage on business-logic modules before production release.

---

## 9. Production Readiness Assessment

| Check | Status | Details |
|---|---|---|
| `.env` file | ❌ Missing | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_IS_PROD` not in a committed `.env` (and must not be committed with values) |
| Build config (`app.json`) | ✅ Present | App ID, scheme, icons, splash, plugins configured |
| EAS config | ❌ Not found | `eas.json` not present in repo |
| Crash reporting | ❌ Missing | No Sentry or equivalent |
| Production logging | ❌ Missing | `console.log` of sensitive data present; no structured logging |
| Token cleanup on logout | ❌ Missing | No logout UI or flow |
| Offline handling | ❌ Missing | No offline detection, queue, or sync |
| Input validation library | ❌ Missing | Custom validators only; no Zod/RHF |
| Tests | ❌ Missing | Zero test files |
| Role-based navigation | ❌ Missing | Static patient tabs only |
| Screenshot protection | ❌ Missing | No secure flag |
| Certificate pinning | ❌ Missing | Not implemented |
| Deep linking | ⚠ Partial | Scheme `vistra` declared but no handler implemented |

**Verdict: Not production-ready** for a patient-data application. Critical security and reliability gaps must be addressed before deployment.

---

## 10. Architecture Strengths

1. **Centralized, well-structured API layer** — axios client with request/response interceptors, SecureStore token storage, refresh-token deduplication, typed error classes, and normalized error envelopes. This is a solid foundation that mirrors the web client pattern described in AGENTS.md.
2. **Secure token storage** — Expo SecureStore (platform-backed encryption) rather than AsyncStore for access/refresh tokens and user_id.
3. **React Query for server state** — Consistent query keys (`["patient", "profile"]`, etc.), caching, and loading/error states via `isLoading`/`data`.
4. **Clean component organization** — Feature-scoped folders (`profile/`, `overview/`, `appointments/`, `scanner/`, `ui/`, `navigation/`, `animation/`) with separated styles.
5. **Native-appropriate APIs** — `expo-camera` for QR scanning, `expo-secure-store` for tokens, `react-native-safe-area-context` for safe areas, `expo-linking` for permission settings, `expo-router` for navigation.
6. **No ORM/model anti-pattern carried over** — Mobile correctly avoids the empty `models/` anti-pattern noted in the backend AGENTS.md.
7. **Typed routes** — Expo Router `typedRoutes` enabled, improving navigation type safety.

---

## 11. Architecture Weaknesses

1. **No automated testing** — Zero test coverage across the entire mobile project.
2. **No logout flow** — Tokens persist indefinitely; no session termination UI or backend logout call.
3. **No auth guard on patient routes** — `(patient)` tab group is reachable without any session validation.
4. **Heavy mock-data dependency** — Appointments, records, medical, dental, and most of profile use mock data rather than the FastAPI backend. Data integrity and authorization cannot be verified client-side.
5. **Sensitive data in console logs** — QR payloads and vitals submission payloads logged, risking patient data exposure via device logs.
6. **No `.env` file** — Runtime config may crash the app if env vars are missing; no documented local setup.
7. **Duplicate business logic** — Appointment mapping exists in both `patient.service.ts` and `usePatientOverview.ts`.
8. **No offline handling** — No network detection, request queuing, or conflict resolution.
9. **No error boundaries** — Uncaught errors in components can crash the entire React tree.
10. **Hardcoded fallback values** — `fallbackVitals` in `VitalsPreviewScreen.tsx` can cause incorrect data to be displayed/submitted if QR parsing fails.

---

## 12. Overall Evaluation

The VISTRA mobile application has a **sound architectural foundation** — clean layering, SecureStore token storage, refresh-token deduplication, React Query server state, and Expo-native APIs. These are genuinely good patterns that should be preserved.

However, it is **not production-ready** for a patient-data-handling application. The highest-risk gaps are security-related (no logout, sensitive data logging, no auth guard, missing `.env`) and reliability-related (no tests, no offline handling, mock data for patient records). These should be addressed incrementally per `MOBILE-MIGRATION-ROADMAP.md`.

**Recommendation: Retain and incrementally improve.** Do not rewrite. The existing API client, navigation structure, and component organization are worth keeping. Focus Phase 1 on security and reliability, then wire mock screens to the backend, add tests, and harden for production.

---

## 13. Verification Notes

- Backend route compatibility verified by reading `backend/app/main.py` and route files: auth (`/api/v1/auth/login/`, `/refresh/`, `/logout/`), patient (`/patients/profiles/me/`, `/patients/summary/medical-dental/`), vital-signs (`/vital-signs/`, `/vital-signs/patient/{id}/latest`), appointments (`/appointments/me/`). These match `ApiConfig.ts`.
- Backend `LoginResponse.user` is `dict[str, Any]` (`responses.py:56-61`); mobile's assumption of `user.user_id` is **unverified** — flagged as a medium risk.
- No `.env` file found in `vistra-mobile/` (glob confirmed zero matches).
- No test files found in `vistra-mobile/` (glob confirmed zero matches for `*.test.*` / `*.spec.*`).
- No `eas.json` found in `vistra-mobile/`.

---

**End of audit report.** This is a read-only assessment. No source files were modified.
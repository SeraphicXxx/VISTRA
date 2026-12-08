# VISTRA Mobile Application — Architecture & Engineering Audit

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Tue Dec 08 2026  
**Auditor:** Senior React Native Architect / Mobile Security Engineer  
**Status:** Reflects code changes made since the initial audit (Fri Dec 04 2026). The app has been restructured to a feature-based layered architecture per the VISTRA Engineering Architecture Standard.

---

## Executive Summary

The VISTRA mobile application is an Expo SDK 57 / React Native 0.86.3 patient portal built with Expo Router, TanStack React Query, axios, and NativeWind. It implements a functional patient-facing UI with login, overview, appointments, records, profile, medical, dental, and a QR-based vital-sign intake workflow tied to a kiosk.

**Overall assessment:** The mobile application has been **significantly re-architected** since the initial audit. It now follows a feature-based layered architecture (`src/features/*`, `src/core/infrastructure/*`, `src/shared/*`) matching the VISTRA Engineering Architecture Standard. Sound patterns are in place: SecureStore token storage, refresh-token deduplication, React Query for server state, centralized axios client, auth guard on patient routes, logout flow with token cleanup, role-based navigation, request timeouts, 429 handling, deep linking, error boundaries, and a graceful config-error screen.

**Remaining gaps:** **no automated tests**, **no screenshot/screen-recording protection**, **no offline handling**, **no crash reporting**, and the records list still uses `ScrollView` without virtualization. The `.env` file exists locally but contains a real API URL (`192.168.254.220:8000`) that **must not be committed**; only `.env.example` should be versioned. The architecture should be **incrementally improved**, not rewritten.

---

## 1. Current Technology Stack

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Framework | React Native | 0.86.3 | |
| React | React | 19.2.3 | |
| Navigation | Expo Router | ~57.0.29 | Typed routes enabled (`typedRoutes: true`) |
| Build system | Expo SDK | ~57.0.31 | CNG (no `ios/`/`android/` dirs); `eas.json` present |
| Styling | NativeWind / Tailwind | ^4.2.7 / ^3.4.19 | |
| HTTP client | axios | ^1.20.0 | Centralized client with interceptors, 10s timeout |
| Server state | @tanstack/react-query | ^5.104.5 | QueryClient at root layout |
| Secure storage | expo-secure-store | ~57.0.4 | Token + role + user_id storage |
| Camera/QR | expo-camera | ~57.0.6 | `CameraView` barcode scanner |
| Image | expo-image | ~57.0.5 | Installed; usage unverified |
| Image picker | expo-image-picker | ~57.0.22 | Profile picture upload |
| Fonts | @expo-google-fonts | various | Inter, JetBrains Mono, Poppins |
| Animation | react-native-reanimated | 4.5.1 | Animated timing, useNativeDriver |
| TypeScript | TypeScript | ~6.0.3 | Strict mode enabled |
| Lint | expo lint | — | ESLint via Expo |

**Notable absences:** No testing library (Jest/React Native Testing Library), no crash reporting (Sentry), no offline storage/queue beyond SecureStore, no form library (React Hook Form/Zod), no deep-link handling beyond basic route mapping, no screenshot protection, no `.env.example` committed values issue (see below).

---

## 2. Current Architecture Overview

The app now follows a **feature-based layered architecture**:

```
src/
├── app/                      # Expo Router routes (thin re-exports)
│   ├── _layout.tsx           # Root layout: auth guard, deep links, ErrorBoundary, ConfigErrorScreen
│   ├── (patient)/_layout.tsx # Patient tab navigator
│   ├── (patient)/*.tsx       # Tab screens (thin re-exports to features)
│   ├── record/*.tsx          # Vital preview + record detail
│   ├── appointment/[id].tsx  # Appointment detail
│   ├── dental-record/[id].tsx# Dental record detail
│   ├── login.tsx             # Re-export to auth LoginScreen
│   └── index.tsx             # Re-export to onboarding WelcomeScreen
├── core/
│   └── infrastructure/
│       ├── http/axiosClient.ts        # Axios + interceptors, timeout, 401 refresh, 422/409/429
│       ├── storage/secureTokenStore.ts# Expo SecureStore wrappers (tokens, role, user_id)
│       └── config/
│           ├── apiConfig.ts          # API_ENDPOINTS, getApiUrl(), isApiConfigured()
│           └── routes.ts             # Centralized ROUTES
├── features/
│   ├── auth/                     # auth feature (application, data, presentation)
│   ├── patient/                  # patient feature (application, data, domain, presentation)
│   └── onboarding/               # onboarding feature (mock data only for slides)
└── shared/                       # shared UI components, constants, utilities
```

### 2.1 Entry and Routing

- `src/app/_layout.tsx` — Root layout. Wraps everything in `QueryClientProvider` and `ErrorBoundary`. Handles:
  - Font loading + splash screen (`AnimatedSplash`).
  - **Auth guard:** reads `getStoredAccessToken()` / `getStoredRole()` on startup and re-checks on navigation to protected routes (`(patient)`, `appointment`, `record`, `dental-record`). Unauthenticated or `staff` users are redirected to `/login`.
  - **Deep linking:** `Linking.addEventListener("url")` + `Linking.getInitialURL()` handle `vistra://` URLs (login, overview, appointments, records, profile, record/:id, appointment/:id).
  - **Config guard:** `isApiConfigured()` — if `EXPO_PUBLIC_API_URL` is unset, renders `ConfigErrorScreen` instead of crashing.
- `src/app/(patient)/_layout.tsx` — Patient tab navigator with four tabs: overview, appointments, records, profile. Header (`AppHeader`) includes QR scan button (`handleKioskScan` parses JSON QR payload via `parseVitalsQr` + `mapVistraVitalsToVitalSigns`) and navigates to `VitalsPreviewScreen`.
- `src/app/index.tsx` — Welcome/onboarding screen (re-exports `WelcomeScreen` from `features/onboarding`; mock onboarding slides only — appropriate).
- `src/app/login.tsx` — Re-exports `LoginScreen` from `features/auth`.
- Dynamic route screens (`record/VitalsPreviewScreen`, `record/[id]`, `dental-record/[id]`, `appointment/[id]`) — re-export feature screens backed by API.

### 2.2 Patient Tabs (all under `src/app/(patient)/`, re-exporting feature screens)

| Screen | Data Source | Status |
|---|---|---|
| `overview.tsx` → `OverviewScreen` | React Query hooks (`usePatientProfile`, `usePatientAppointments`, `usePatientMedicalDentalSummary`, `usePatientLatestVitalSigns`) | API-backed |
| `appointments.tsx` → `AppointmentsScreen` | API (`usePatientAppointments`, `useCreateAppointment`) | API-backed; create persisted to backend |
| `records.tsx` → `RecordsScreen` | API (`usePatientMedicalDentalSummary`) | API-backed |
| `profile.tsx` → `ProfileScreen` | API (`usePatientProfile`, `usePatientMedicalHistory`, `usePatientFamilyHistory`, `usePatientLatestVitalSigns`) + logout | API-backed; **logout flow implemented** |
| `medical.tsx` → `MedicalScreen` | API (`usePatientMedicalTab`) | API-backed (was placeholder) |
| `dental.tsx` → `DentalScreen` | API (`usePatientDentalTab`) | API-backed (was placeholder) |

### 2.3 API Layer (`src/core/infrastructure/` + `src/features/*/data/api/`)

| File | Responsibility |
|---|---|
| `core/infrastructure/http/axiosClient.ts` | Axios instance (10s timeout), Bearer token interceptor, response interceptor (401→refresh dedup, 422→validation, 409→conflict, 429→rate-limit), `apiClient<T>()` wrapper |
| `core/infrastructure/storage/secureTokenStore.ts` | Expo SecureStore wrappers: `setTokens`/`clearTokens`/`getStoredAccessToken`/`getStoredRefreshToken`/`setUserId`/`getStoredUserId`/`setStoredRole`/`getStoredRole` |
| `core/infrastructure/config/apiConfig.ts` | `getApiUrl()` / `isApiConfigured()`, `API_ENDPOINTS` (auth, patient, vitals, appointment, dental, medical, attachment, profilePicture, overview, staff) marked `[CONSUMED]` / `[PLANNED]` |
| `core/infrastructure/config/routes.ts` | Centralized `ROUTES` (public, patient, record, appointment) |
| `core/infrastructure/serviceHelpers.ts` | `ok()`/`fail()` envelopes, `ServiceError`, `normalizeError()`, `handleServiceErrors()` |
| `features/auth/data/api/authService.ts` | `login`, `refresh`, `logout` |
| `features/patient/data/api/patientService.ts` | profile, medical/dental history, family history, appointments, vitals, records, profile picture, `mapBackendAppointment()` |
| `features/patient/data/api/vitalsService.ts` | `parseVitalsQr`, `mapVistraVitalsToVitalSigns`, `mapBackendVitalSignsToVitalSigns` |
| `features/patient/data/api/attachmentService.ts` | attachment uploads |

### 2.4 Configuration

- `vistra-mobile/.env` — Local file with `EXPO_PUBLIC_API_URL=http://192.168.254.220:8000` and `EXPO_PUBLIC_IS_PROD=false`. **Contains a real URL; must not be committed.**
- `vistra-mobile/.env.example` — Committable template with `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000` and `EXPO_PUBLIC_IS_PROD=false`.
- `app.json` — App config: scheme `vistra`, bundle ID `com.vistra_mobile`, camera/image-picker/splash-screen/secure-store/font/expo-router/expo-sharing plugins, `typedRoutes: true` (reactCompiler **removed**). Version `1.0.0`.
- `eas.json` — Present: development, preview, production build profiles.

### 2.5 Mock Data Layer (`src/mock/`)

No longer used by patient screens. Mock data (`src/features/onboarding/data/mock/onboarding.ts`) is used **only** for onboarding welcome slides, which is appropriate. Patient-facing screens (appointments, records, profile, medical, dental) are all wired to the FastAPI backend.

### 2.6 Hooks

| File | Purpose |
|---|---|
| `features/auth/application/hooks/useLogin.ts` | Login mutation; persists tokens + user_id + role to SecureStore |
| `features/auth/application/hooks/useLogout.ts` | Logout mutation; calls backend `/auth/logout/`, clears tokens, clears React Query cache, redirects to `/login` |
| `features/patient/application/hooks/usePatientOverview.ts` | React Query queries/mutations: appointments, create appointment, latest vitals, medical-dental summary, medical/dental tabs, medical/dental records |
| `features/patient/application/hooks/usePatientProfile.ts` | Profile, medical history, family history queries |
| `features/patient/application/hooks/useProfilePicture.ts` | Profile picture upload |
| `features/patient/application/hooks/useAppointmentAttachments.ts` | Appointment attachment uploads |
| `features/patient/application/hooks/usePatientAppointment.ts` | Single appointment query |

### 2.7 Components

- `shared/components/` — AnimatedSplash, ConfigErrorScreen, ErrorBoundary, Reveal
- `features/auth/presentation/` — LoginScreen
- `features/onboarding/presentation/` — WelcomeScreen, LiveDot, PressScale
- `features/patient/presentation/components/` — ui (Button, Input, Toast, etc.), navigation (AppHeader, PatientTabBar, SubHeader), overview, profile, appointments, scanner (VitalsQrScanner, QrScanButton), dental (ToothChart), visits (VisitList)
- `features/patient/presentation/screens/` — OverviewScreen, AppointmentsScreen, RecordsScreen, ProfileScreen, MedicalScreen, DentalScreen, VitalsPreviewScreen, RecordDetailScreen, DentalRecordScreen, AppointmentDetailScreen

---

## 3. Project Structure Analysis

### Strengths

- **Feature-based layered architecture** — Code now organized by feature (`auth`, `patient`, `onboarding`) with application / data / domain / presentation separation, plus `core/infrastructure` and `shared`. This aligns with the VISTRA Engineering Architecture Standard.
- **Clear separation of concerns:** `core/infrastructure/http` (axios client), `core/infrastructure/storage` (SecureStore), `core/infrastructure/config` (API endpoints + routes), `features/*/data/api` (services), `features/*/application/hooks` (React Query), `features/*/presentation` (UI), `features/*/domain/models` (types).
- **Feature-scoped components:** Profile sub-tabs, appointment components, scanner components are separate files under their feature.
- **Styles separated from components:** Each feature area has its own `.styles.ts` file.
- **No `models/` directory misuse:** Mobile avoids the empty `models/` anti-pattern noted in the backend AGENTS.md.
- **Typed routes:** Expo Router `typedRoutes: true` enabled in `app.json`.
- **Centralized route definitions:** `ROUTES` in `routes.ts` avoids hardcoded path strings.

### Weaknesses

1. **No automated tests.** Zero test files; no Jest/React Native Testing Library configured; `jest`/`testing-library` not in devDependencies.
2. **No screenshot/screen-recording protection.** Sensitive screens (profile, vitals, records) can be captured.
3. **No offline handling.** No connectivity monitoring (`@react-native-community/netinfo`), no offline queue, no offline UI.
4. **No crash reporting.** No Sentry or equivalent in `package.json`.
5. **`.env` contains a real API URL.** `vistra-mobile/.env` has `http://192.168.254.220:8000` — must not be committed; only `.env.example` should be versioned.
6. **Records list not virtualized.** `records.tsx`/`RecordsScreen` uses `ScrollView` + `.map()` without `FlatList` virtualization (acceptable for small lists, will degrade with many records).
7. **Duplicate logic risk mitigated but still to verify:** `mapBackendAppointment` now single-sourced from `patientService.ts` and imported by `usePatientOverview.ts` — resolved.
8. **Image caching unverified.** `expo-image` installed but usage not verified across network images.

### Naming Conventions

- Generally consistent: PascalCase components, camelCase functions/variables, snake_case API endpoint constants.
- `API_ENDPOINTS` now uses consistent snake_case and is annotated `[CONSUMED]` / `[PLANNED]`.

---

## 4. Architecture Evaluation

| Dimension | Score (1-10) | Evidence & Explanation |
|---|---|---|
| Separation of concerns | 8 | Feature-based layered architecture now cleanly separates presentation, application, data, and infrastructure. Token storage, error normalization, and API client centralized. |
| Modularity | 7 | Feature folders (`auth/`, `patient/`, `onboarding/`) with clear sub-layers. Mock data no longer coupled to patient screens. |
| Maintainability | 7 | Code is readable, typed, and organized. Duplicated appointment mapping resolved. No tests to guard regressions. |
| Scalability | 6 | Feature-based structure scales well. Still lacks offline queue, feature flags, and repository abstraction beyond axios. |
| Security | 7 | Tokens in SecureStore (good), refresh deduplication (good), Bearer header (good), logout flow implemented, auth guard implemented, role-based nav implemented, 429 handling, timeout, sensitive-data logging removed. Gaps: no screenshot protection, no cert pinning, no crash reporting. |
| Reliability | 6 | React Query caching/retry, axios 401 refresh, timeout, 429 handling, error boundary, config-error screen. No offline detection/queue. |
| Performance | 7 | `FlatList` `getItemLayout` on welcome screen, `detachInactiveScreens`, `useNativeDriver`. Records list still `ScrollView` (low priority). |
| Testability | 2 | **Zero test files.** Business logic separated from UI (mapper, validators, service helpers) which makes it testable, but no tests exist. |
| Backend integration | 7 | Endpoints defined in `ApiConfig.ts` largely match backend `/api/v1/` routes. Auth, profile, appointments, vital-signs, medical-dental summary, medical/dental tabs, records all wired. Login response shape (`user.user_id`, `user.role`) now read with guards. Many endpoints still marked `[PLANNED]` (staff CRUD, overview stats). |
| Mobile readiness | 7 | Expo SDK 57 + RN 0.86.3 compatible. `eas.json` present. Camera permission declared. `.env` + `.env.example` exist. No crash reporting, no screenshot protection. |

**Overall architecture score: 6.5 / 10** (was 5.5 / 10) — Re-architected to feature-based layered architecture with major security and reliability gaps closed. Remaining: tests, screenshot protection, offline handling, crash reporting.

---

## 5. Findings with Evidence

Findings are detailed in `MOBILE-FINDINGS.md`. Summary of categories (current status):

- **Critical (0):** No confirmed critical vulnerabilities.
- **High (0 open):** All 5 initial High findings (MOB-SEC-001, MOB-SEC-002, MOB-SEC-003, MOB-DATA-001, MOB-SEC-004) are **resolved**.
- **Medium (3 open):** MOB-REL-001 (offline handling), MOB-PERF-001 (records virtualization — tracked as Medium for visibility), MOB-SEC-005 (screenshot protection).
- **Low (3 open):** MOB-SEC-009 (certificate pinning), MOB-SEC-011 (crash reporting), MOB-REL-004 (offline UI feedback).
- **Informational (3):** MOB-INF-001, MOB-INF-002, MOB-INF-003.

Resolved findings (for historical reference): MOB-SEC-001, MOB-SEC-002, MOB-SEC-003, MOB-DATA-001, MOB-SEC-004, MOB-ARC-001, MOB-SEC-006, MOB-REL-002, MOB-SEC-007, MOB-SEC-008, MOB-REL-003, MOB-INT-001, MOB-ARC-002, MOB-ARC-003, MOB-ARC-004, MOB-SEC-010, MOB-ARC-005.

---

## 6. Security Assessment

### What is done well

1. **Token storage in Expo SecureStore** — platform-backed encrypted storage for access/refresh tokens and user_id.
2. **Token refresh with deduplication** — `refreshPromise` prevents thundering-herd; on failure `secureStore.clear()` invalidates session.
3. **Automatic Bearer token injection** via axios request interceptor.
4. **401 → refresh → retry** flow in response interceptor.
5. **422/409/429 mapped to typed errors** — `FastAPIValidationError`, `FastAPIConflictError`, 429 with `Retry-After`.
6. **Logout flow implemented** — `useLogout` calls backend `/auth/logout/`, clears tokens, clears React Query cache, redirects to `/login`. Even on backend failure, local tokens are purged.
7. **Auth guard on patient routes** — `_layout.tsx` checks token + role on startup and navigation; unauthenticated/staff users redirected to `/login`.
8. **Role-based navigation** — `role` stored from login response; staff users redirected to login (patient-only app).
9. **Camera permission via config plugin** in `app.json`.
10. **No service-role/admin credentials in mobile code** — only `EXPO_PUBLIC_*` env vars.
11. **Request timeout (10s)** configured on axios.
12. **Config-error screen** — `isApiConfigured()` guard prevents startup crash; shows `ConfigErrorScreen` with setup instructions.
13. **Sensitive-data logging removed** — no `console.log` of patient/QR data; only `console.error` with error objects.

### Security gaps and risks

| # | Issue | Severity | Location |
|---|---|---|---|
| S1 | **No screenshot / screen recording protection** — sensitive screens can be captured. | Medium | No `expo-screen-capture` / `FLAG_SECURE` anywhere |
| S2 | **No crash reporting** — production errors invisible. | Low | No Sentry in `package.json` |
| S3 | **No certificate pinning** — defense-in-depth gap against MITM. | Low | `axiosClient.ts` default TLS |
| S4 | **`.env` contains real API URL** — must not be committed. | Low | `vistra-mobile/.env` (local only) |
| S5 | **Login response shape assumption mitigated** — `user.user_id`/`user.role` read with optional guards; verify backend contract. | Low | `useLogin.ts` vs backend `LoginResponse` |

---

## 7. Performance Assessment

| Area | Assessment | Evidence |
|---|---|---|
| List virtualization | Partial | Welcome `FlatList` uses `getItemLayout`. Records screen uses `ScrollView` + `.map()` — will degrade with many records. |
| Image loading | Unknown | `expo-image` installed; usage not verified across network images. |
| Animations | Good | `useNativeDriver: true` on `Animated.timing`. `AnimatedSplash` cleans up. |
| Re-renders | Moderate | `useMemo` used appropriately; no over-memoization. |
| Network | Moderate | React Query caching; 10s axios timeout; 401 refresh; 429 handling. No offline detection. |
| Startup | Moderate | Splash during font load. `QueryClient` at module scope. Config-error screen if env missing. |
| Bundle size | Moderate | `react-native-reanimated` + `expo-glass-effect` + `expo-linear-gradient` add native weight. |

**No critical performance problems confirmed.**

---

## 8. Testing Assessment

**No tests exist.** Confirmed: zero `*.test.*` / `*.spec.*` files in `vistra-mobile/src`; no Jest, React Native Testing Library, Detox, or E2E config; `jest`/`testing-library` not in devDependencies.

Critical workflows without automated tests:
- Login / authentication (token storage, refresh, logout, error handling)
- QR scan → parse → preview → submit vital signs
- Patient profile, appointments, records retrieval
- Logout and session cleanup
- Error handling (401, 422, 409, 429, network errors)

**Recommendation:** Add unit tests for `utils/mapper.ts` equivalents (`vitalsService.ts`, `validators.ts`), `serviceHelpers.ts` (error normalization); component tests for `LoginScreen`, `VitalsQrScanner`, `VitalsPreviewScreen`; service tests with mocked axios. Target 80%+ coverage on business-logic modules before production release.

---

## 9. Production Readiness Assessment

| Check | Status | Details |
|---|---|---|
| `.env` file | ⚠ Present locally | `.env` + `.env.example` exist; `.env` has real URL (must not be committed) |
| Build config (`app.json`) | ✅ Present | App ID, scheme, icons, splash, plugins configured; `reactCompiler` removed |
| EAS config | ✅ Present | `eas.json` with development/preview/production profiles |
| Crash reporting | ❌ Missing | No Sentry or equivalent |
| Production logging | ⚠ Partial | Sensitive-data `console.log` removed; `console.error` with errors only; no structured logging |
| Token cleanup on logout | ✅ Present | `useLogout` clears tokens + query cache + redirects |
| Offline handling | ❌ Missing | No netinfo, queue, or sync |
| Input validation library | ❌ Missing | Custom validators only (`validators.ts`); no Zod/RHF |
| Tests | ❌ Missing | Zero test files |
| Role-based navigation | ✅ Present | Role stored; staff redirected to login |
| Screenshot protection | ❌ Missing | No secure flag |
| Certificate pinning | ❌ Missing | Not implemented |
| Deep linking | ✅ Present | `Linking` handler for `vistra://` URLs |

**Verdict: Not production-ready** for a patient-data application until tests, screenshot protection, offline handling, and crash reporting are added, and `.env` is excluded from version control.

---

## 10. Architecture Strengths

1. **Feature-based layered architecture** — aligns with VISTRA Engineering Architecture Standard; presentation/application/data/infrastructure separated.
2. **Centralized, well-structured API layer** — axios client with interceptors, SecureStore storage, refresh dedup, typed errors, normalized envelopes.
3. **Secure token storage** — Expo SecureStore.
4. **React Query for server state** — consistent query keys, caching, loading/error states.
5. **Auth guard + logout + role-based nav** — session integrity now enforced at navigation layer.
6. **Clean component organization** — feature-scoped folders with separated styles.
7. **Native-appropriate APIs** — `expo-camera`, `expo-secure-store`, `expo-image-picker`, safe areas, `expo-linking`, `expo-router`.
8. **Config-error screen** — graceful degradation when env missing.
9. **Typed routes** — `typedRoutes: true`.

---

## 11. Architecture Weaknesses

1. **No automated testing** — zero coverage.
2. **No screenshot protection** — sensitive screens capturable.
3. **No offline handling** — no connectivity monitoring, queue, or offline UI.
4. **No crash reporting** — production errors invisible.
5. **Records list not virtualized** — `ScrollView` + `.map()`.
6. **`.env` with real URL must not be committed** — version-control hygiene.
7. **No image caching verified** — `expo-image` usage unconfirmed.

---

## 12. Overall Evaluation

The VISTRA mobile application has been **re-architected** to a feature-based layered architecture and is **no longer mock-dependent** for patient data. The highest-risk security gaps from the initial audit (no logout, no auth guard, sensitive-data logging, missing `.env`, config crash) have been addressed.

It is **still not production-ready** for a patient-data-handling application. Remaining gaps: **no automated tests, no screenshot protection, no offline handling, no crash reporting**. These should be addressed incrementally per `MOBILE-MIGRATION-ROADMAP.md`.

**Recommendation: Retain and incrementally improve.** Do not rewrite. Focus next on Phase 5 (testing), then screenshot protection (P7-2), offline handling (P6-2), and crash reporting (P7-1).

---

## 13. Verification Notes

- Backend route compatibility verified against `backend/app/main.py` and route files: auth, patient, appointments, vital-signs, medical-dental summary, medical/dental tabs — match `ApiConfig.ts`.
- Backend `LoginResponse.user` is `dict[str, Any]`; mobile reads `user.user_id` and `user.role` with optional guards (flagged low risk).
- `.env` and `.env.example` exist in `vistra-mobile/`; `.env` contains a real URL that must not be committed.
- No test files found in `vistra-mobile/src` (glob confirmed zero matches).
- `eas.json` present; `reactCompiler` removed from `app.json` experiments.
- No `console.log` of patient/QR data found (only `console.error` with error objects).
- Auth guard, logout flow, deep linking, error boundary, config-error screen all confirmed in `src/app/_layout.tsx`.

---

**End of audit report.** This is a read-only assessment reflecting the code state as of Tue Dec 08 2026. No source files were modified during this documentation update.

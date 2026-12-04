# VISTRA Mobile Application — Findings Register

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Fri Dec 04 2026  

---

## How to Read This Document

Each finding includes:
- **Finding ID** (e.g., MOB-SEC-001)
- **Category** (Security, Reliability, Architecture, Performance, Testing, etc.)
- **Severity** (Critical / High / Medium / Low / Informational)
- **Affected files** (exact paths)
- **Evidence** (what was observed in the code)
- **Impact** (what could go wrong)
- **Recommended correction** (what to do)
- **Dependencies / prerequisites**
- **Estimated complexity** (Small / Medium / Large)

Findings are organized by severity: Critical → High → Medium → Low → Informational.

**Audit rule applied:** Incomplete features are classified as incomplete, not defective. Speculative problems are not reported as confirmed vulnerabilities. No credentials, tokens, or patient data are disclosed.

---

## Critical Findings

No findings classified as **Critical** were confirmed in the current codebase.

> Note: Several findings approach criticality (console logging of sensitive patient data, no logout token cleanup) but do not meet the Critical threshold as defined — there is no confirmed direct patient data exposure, authentication compromise, or authorization bypass in the code as written. These are tracked as High.

---

## High Findings

---

### MOB-SEC-001: Sensitive Patient Data Logged to Console

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | High |
| **Affected files** | `vistra-mobile/src/components/scanner/VitalsQrScanner.tsx` (lines 45–48), `vistra-mobile/src/app/record/VitalsPreviewScreen.tsx` (lines 82–83) |
| **Evidence** | `VitalsQrScanner.tsx` logs the full QR barcode data and type:\n```ts\nconsole.log("=== QR CODE SCANNED ===");\nconsole.log("Type:", result.type);\nconsole.log("Decoded data:", result.data);\n```\n`VitalsPreviewScreen.tsx` logs the full vital-signs submission payload:\n```ts\nconsole.log("Saved vital signs:", saved);\nconsole.log("content:", payload);\n```\nThe payload includes `patient_id`, `height`, `weight`, `temperature`, `heart_rate`, `spo2`, and `recorded_at`. |
| **Impact** | Patient vital-sign data and QR payloads may be captured in device logs (logcat on Android, Console on iOS), crash reports, or developer tools. In a clinic environment handling sensitive health information, this is a data-leakage risk. Logs may also be forwarded to third-party logging/crash services if added later. |
| **Recommended correction** | Remove all `console.log` calls that emit patient-identifiable or clinical data. Replace with sanitized logging (e.g., log only a scan event marker without payload) or a structured logger that redacts sensitive fields. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-SEC-002: No Logout Flow or Token Cleanup UI

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | High |
| **Affected files** | No logout screen/component exists. `vistra-mobile/src/api/services/auth.service.ts` defines `logout` (line 55) but it is never imported or called from any screen. `vistra-mobile/src/api/axios_client.ts` exports `clearTokens()` (line 57) but no UI invokes it. |
| **Evidence** | The app has login (`/login`) but no logout button, menu item, or session-termination screen anywhere in `src/app/`, `src/components/`, or `src/hooks/`. `authService.logout` exists but is dead code from the mobile side. |
| **Impact** | Access and refresh tokens remain in Expo SecureStore indefinitely after the user stops using the app. If the device is lost, shared, or the user wants to terminate their session, there is no way to do so from the app. Tokens survive app termination and device restart. |
| **Recommended correction** | Implement a logout flow: (1) add a logout action in the profile/header, (2) call `authService.logout()` to notify the backend, (3) call `clearTokens()` to remove tokens from SecureStore, (4) clear React Query cache (`queryClient.clear()`), (5) navigate to `/login` via `router.replace`. |
| **Dependencies** | Requires adding a logout UI element; `authService.logout` and `clearTokens` already exist. |
| **Estimated complexity** | Small |

---

### MOB-SEC-003: No `.env` File; Runtime Config May Crash App

| Field | Value |
|---|---|
| **Category** | Security / Reliability |
| **Severity** | High |
| **Affected files** | `vistra-mobile/src/config/ApiConfig.ts` (lines 1–15), `vistra-mobile/src/api/axios_client.ts` (line 73) |
| **Evidence** | `getApiUrl()` reads `process.env.EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_PROD_API_URL` and throws if unset (`ApiConfig.ts:8–12`). `axios_client.ts` calls `getApiUrl()` eagerly at module load (line 73). No `.env` file exists in `vistra-mobile/` (glob confirmed zero matches). Per AGENTS.md, `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000` is required for local development. |
| **Impact** | If environment variables are not injected (e.g., fresh checkout, CI, new developer), the app throws at startup and crashes before rendering. Developers may be tempted to hardcode the API URL or commit real values, exposing internal endpoints. |
| **Recommended correction** | Add a `.env.example` (without real values) documenting `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_IS_PROD`. Ensure the app degrades gracefully (e.g., show a configuration error screen) rather than throwing an unhandled error at module load. Never commit actual `.env` values. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-DATA-001: Patient-Facing Records and Appointments Use Mock Data, Not Backend

| Field | Value |
|---|---|
| **Category** | Data Integrity / Architecture |
| **Severity** | High |
| **Affected files** | `vistra-mobile/src/app/(patient)/appointments.tsx`, `vistra-mobile/src/app/(patient)/records.tsx`, `vistra-mobile/src/app/(patient)/profile.tsx`, `vistra-mobile/src/mock/appointments.ts`, `vistra-mobile/src/mock/records.ts`, `vistra-mobile/src/mock/profile.ts` |
| **Evidence** | `appointments.tsx` (line 24) initializes state from `PATIENT_APPOINTMENTS` mock and `handleCreate` (line 54) only updates local state — no API call to `/appointments/`. `records.tsx` (line 15) imports `PATIENT_RECORDS` from mock and never calls any API. `profile.tsx` imports `PATIENT_PROFILE` mock (line 14) for personal/medical/family/results tabs; only the vitals tab uses `usePatientLatestVitalSigns()` API. |
| **Impact** | Patients see fabricated data, not their actual records. Appointment creation is purely local and never persisted to the backend. This is a data-integrity risk: users may believe their appointments are booked when they are not. Authorization (RLS, patient scope) is entirely bypassed because no backend call is made. |
| **Recommended correction** | Wire `appointments.tsx`, `records.tsx`, and the non-vitals profile tabs to the corresponding backend endpoints (`GET /appointments/me/`, `GET /patients/record/medical-tab/`, `GET /patients/record/dental-tab/`, `GET /patients/profiles/me/`). Remove or gate mock data behind a feature flag clearly marked as development-only. |
| **Dependencies** | Backend endpoints exist and are verified: `appointment.get_appointment_me`, `patient.get_patient_medical_tab`, `patient.get_patient_dental_tab`, `patient.get_my_profile`. |
| **Estimated complexity** | Medium |

---

### MOB-SEC-004: No Authentication Guard on Patient Routes

| Field | Value |
|---|---|
| **Category** | Security / Authorization |
| **Severity** | High |
| **Affected files** | `vistra-mobile/src/app/_layout.tsx` (lines 40–44) |
| **Evidence** | The root stack registers `index`, `login`, and `(patient)` screens with no auth check. There is no redirect to `/login` when no token exists, and no prevention of navigating directly to `(patient)` routes. `usePatientOverview` hooks will fail with 401 if called without a token, but the UI does not prevent reaching those screens. |
| **Impact** | Unauthenticated users can navigate to patient screens. While backend API calls will return 401 (and the axios interceptor will attempt refresh or clear tokens), the UI does not enforce authentication at the navigation layer. This is defense-in-depth that is missing. |
| **Recommended correction** | Add an auth-check mechanism: on app startup, check `getStoredAccessToken()`. If absent, redirect to `/login`. Protect the `(patient)` route group so it only renders when a valid token exists. Use Expo Router's `redirectFromSignIn` pattern or a wrapper layout that checks session before rendering patient tabs. |
| **Dependencies** | `getStoredAccessToken()` already exists in `axios_client.ts`. |
| **Estimated complexity** | Medium |

---

## Medium Findings

---

### MOB-ARC-001: Duplicate Appointment Mapping Logic

| Field | Value |
|---|---|
| **Category** | Architecture / Maintainability |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/api/services/patient.service.ts` (lines 171–195, `mapBackendAppointment`), `vistra-mobile/src/hooks/usePatientOverview.ts` (lines 14–38, local `mapBackendAppointment`) |
| **Evidence** | Both files define a nearly identical `mapBackendAppointment` function that converts `BackendAppointment` to `MobileAppointment`. The one in `usePatientOverview.ts` is a duplicate with a slightly different input type (inlined fields vs. `BackendAppointment` type). |
| **Impact** | Future changes to appointment status mapping (e.g., adding a new status) must be made in two places, risking inconsistency. |
| **Recommended correction** | Export `mapBackendAppointment` from `patient.service.ts` and import it in `usePatientOverview.ts`. Remove the local duplicate. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-SEC-005: No Screenshot / Screen Recording Protection

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | Medium |
| **Affected files** | None — no screen protection implemented anywhere in `vistra-mobile/src/`. |
| **Evidence** | No use of `expo-screen-capture`, `react-native-window-manager` (Android `FLAG_SECURE`), or iOS `UIScreen.isCaptured` equivalent. Sensitive screens (profile, vitals, records) can be captured via screenshot or screen recording. |
| **Impact** | Patient health information displayed on screen can be captured and shared without the app's knowledge. For a clinic management system handling PHI-adjacent data, this is a privacy gap. |
| **Recommended correction** | Add screenshot prevention for sensitive screens (profile, vitals, records). On Android, use `expo-screen-capture` or `WindowManager.FLAG_SECURE`; on iOS, register for `UIScreen.capturedDidChange` notification. At minimum, add a UI watermark or policy notice. Evaluate against clinic compliance requirements. |
| **Dependencies** | May require `npx expo install expo-screen-capture` and a development build (native module). |
| **Estimated complexity** | Medium |

---

### MOB-REL-001: No Offline Handling or Network Resilience

| Field | Value |
|---|---|
| **Category** | Reliability |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/api/axios_client.ts` (no timeout, no offline detection), `vistra-mobile/src/hooks/usePatientOverview.ts` (React Query with default retry, no offline awareness) |
| **Evidence** | Axios instance has no `timeout` configured. No `netInfo`/`@react-native-community/netinfo` usage detected. React Query is used with default `refetchOnWindowFocus` disabled only for latest vitals; no offline queue, no `staleTime`/`gcTime` tuning, no retry policy customization. No "you are offline" UI. |
| **Impact** | Under poor or no network, requests fail without user feedback, mutations are lost, and there is no way to retry or queue actions for later synchronization. Users cannot determine whether the app is offline or the backend is slow. |
| **Recommended correction** | Add `@react-native-community/netinfo` for connectivity monitoring. Configure axios `timeout` (e.g., 10s). Add React Query `retry` and `staleTime` policies. Show offline indicators. Do **not** implement offline writes unless conflict resolution and sync are designed (per audit rules). |
| **Dependencies** | `npx expo install @react-native-community/netinfo` (native module, requires development build). |
| **Estimated complexity** | Medium |

---

### MOB-SEC-006: Unverified Login Response Shape (`user.user_id`)

| Field | Value |
|---|---|
| **Category** | Security / Backend Integration |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/hooks/useLogin.ts` (lines 23–25), `backend/app/schemas/response_dto/responses.py` (lines 56–61, `LoginResponse.user: dict[str, Any]`) |
| **Evidence** | `useLogin.ts` accesses `data.user?.user_id` and stores it via `setUserId()`. Backend `LoginResponse.user` is typed as `dict[str, Any]` — the actual keys depend on the `login_user()` service implementation, which was not fully traced. The mobile assumes `user_id` exists. |
| **Impact** | If the backend login response does not include `user_id`, `setUserId` is never called, `getStoredUserId()` returns null, and `getLatestVitalSigns` throws "No patient ID stored" (`patient.service.ts:158`). Silently breaks vital-sign retrieval. |
| **Recommended correction** | Verify the actual `login_user()` service return shape in `backend/app/services/auth/login.py`. Confirm `user.user_id` is present. If not, update the mobile to extract the patient ID from the correct field, or have the backend include it. Add a runtime guard in `useLogin.ts` to handle missing `user_id` gracefully. |
| **Dependencies** | Backend inspection required (done partially; `login_user` service not fully read). |
| **Estimated complexity** | Small |

---

### MOB-REL-002: No Request Timeout Configuration

| Field | Value |
|---|---|
| **Category** | Reliability |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/api/axios_client.ts` (lines 122–127) |
| **Evidence** | `axios.create({ baseURL: API_URL, headers: { "Content-Type": "application/json" } })` — no `timeout` property. Requests can hang indefinitely on slow or unresponsive networks. |
| **Impact** | On poor networks, requests may remain pending indefinitely, holding loading states forever and consuming device resources. No automatic abort. |
| **Recommended correction** | Add `timeout: 10000` (10 seconds) to the axios config. Consider per-endpoint timeouts for uploads. Handle `ECONNABORTED`/timeout errors in `normalizeError()` with a user-friendly message. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-SEC-007: No Role-Based Navigation or Authorization Enforcement in UI

| Field | Value |
|---|---|
| **Category** | Security / Authorization |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/app/(patient)/_layout.tsx` (lines 59–66, static tab list), `vistra-mobile/src/app/login.tsx` (no role handling after login) |
| **Evidence** | The patient tab navigator always renders overview, appointments, records, and profile tabs. `LoginResponse.role` is captured in the type (`auth.service.ts:10`) but never used to adapt navigation. No staff screens exist in the mobile at all. |
| **Impact** | A staff user logging in would see only patient screens. There is no way to distinguish patient vs. staff in the UI. Hiding screens is not a substitute for backend authorization, but the mobile does not even attempt role-based UI gating. |
| **Recommended correction** | After login, inspect `data.user.role` (from `LoginResponse`). Conditionally render patient tabs vs. staff tabs, or redirect staff to a staff-appropriate entry point. Backend authorization remains authoritative; this is UI-level gating only. |
| **Dependencies** | Requires resolving MOB-SEC-006 (confirm `role` is in login response). |
| **Estimated complexity** | Medium |

---

### MOB-SEC-008: Hardcoded Fallback Vitals Values

| Field | Value |
|---|---|
| **Category** | Data Integrity |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/app/record/VitalsPreviewScreen.tsx` (lines 26–33) |
| **Evidence** | `fallbackVitals` contains hardcoded values (heartRate: 78, height: 170, spo2: 98, temperature: 36.7, weight: 65, recordedAt: "2026-10-27T18:45:00+08:00"). If `vitalsParam` is missing or fails to parse, `mappedVitals` falls back to these hardcoded values (line 51), which are then submitted to the backend as if they were real kiosk measurements. |
| **Impact** | Fabricated vital-sign data can be written to a patient's record if QR parsing fails or the param is missing. This is a data-integrity risk: clinicians may see fake measurements in patient history. |
| **Recommended correction** | Remove the fallback. If vitals cannot be parsed, show an error and require rescan. Do not submit hardcoded values to the backend. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-REL-003: No Error Boundaries

| Field | Value |
|---|---|
| **Category** | Reliability |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/src/app/_layout.tsx`, `vistra-mobile/src/app/(patient)/_layout.tsx` — no error boundary component anywhere |
| **Evidence** | No `componentDidCatch` / `getDerivedStateFromError` class component, no React Native error boundary wrapper. An unhandled error in any component tree (e.g., a malformed QR payload crashing `VitalsTab`) can unmount the entire app. |
| **Impact** | Uncaught exceptions crash the whole React tree, requiring the user to restart the app. Poor reliability for clinic workflows. |
| **Recommended correction** | Add an error boundary at the root layout and around patient tab screens. Display a recovery UI with a "Restart" button. Log errors (sanitized) for diagnosis. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-INT-001: No Deep Link Handling

| Field | Value |
|---|---|
| **Category** | Architecture |
| **Severity** | Medium |
| **Affected files** | `vistra-mobile/app.json` (line 8: `"scheme": "vistra"`), no deep-link handler in `src/app/` |
| **Evidence** | The `vistra://` scheme is declared in `app.json`, but no `Linking.addEventListener` or `useEffect` handler exists to process incoming deep links (e.g., `vistra://login`, `vistra://record/...`). |
| **Impact** | The app cannot be opened from external URLs (e.g., email links, kiosk callbacks, authentication redirects). The scheme is declared but non-functional. |
| **Recommended correction** | Implement deep-link handling in `_layout.tsx` or `index.tsx` using `expo-linking` `Linking.addEventListener`. Map incoming URLs to routes. Handle cold-start vs. warm-resume cases. |
| **Dependencies** | `expo-linking` is already installed. |
| **Estimated complexity** | Small |

---

### MOB-PERF-001: No Virtualization for Records List

| Field | Value |
|---|---|
| **Category** | Performance |
| **Severity** | Low (performance) — tracked as Medium for visibility |
| **Affected files** | `vistra-mobile/src/app/(patient)/records.tsx` (lines 180–196) |
| **Evidence** | `records.tsx` renders all records via `.map()` inside a `ScrollView` (line 181). No `FlatList` virtualization. With many records, this renders every row at once. |
| **Impact** | Scroll performance degrades as the number of patient records grows. Not a current problem (mock data has 6 records), but will become one as real data accumulates. |
| **Recommended correction** | Replace `ScrollView` + `.map()` with `FlatList` (or `FlashList`) with `getItemLayout` for virtualization, similar to the welcome screen's `FlatList` in `index.tsx`. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-ARC-002: Many Defined API Endpoints Are Unused

| Field | Value |
|---|---|
| **Category** | Architecture / Maintainability |
| **Severity** | Low |
| **Affected files** | `vistra-mobile/src/config/ApiConfig.ts` (lines 30–91) |
| **Evidence** | `API_ENDPOINTS` defines staff CRUD, patient create/update/get-by-id, dental/medical CRUD, overview stats — but no service methods or screens consume most of them. Only auth, profile, appointments (me), vital-signs, and medical-dental summary are wired. |
| **Impact** | Dead configuration creates confusion about which endpoints are real vs. planned. Increases surface area for stale/wrong URLs. |
| **Recommended correction** | Remove unused endpoint definitions or clearly mark them as planned/future. Keep only endpoints that are actively consumed by services. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-SEC-009: No Certificate Pinning

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | Low |
| **Affected files** | `vistra-mobile/src/api/axios_client.ts` (lines 122–127) |
| **Evidence** | Axios uses default Node/RN TLS stack without custom `httpsAgent` or certificate pinning. |
| **Impact** | Standard TLS validation is sufficient for most threats, but a health-data app could benefit from pinning against MITM on compromised networks. Not a confirmed vulnerability; a defense-in-depth gap. |
| **Recommended correction** | Evaluate certificate pinning via `expo-pinning` or custom axios transport if required by clinic security policy. Not required for MVP. |
| **Dependencies** | May require native module install. |
| **Estimated complexity** | Medium |

---

### MOB-ARC-003: `reactCompiler` Experiment Enabled

| Field | Value |
|---|---|
| **Category** | Build Configuration |
| **Severity** | Low |
| **Affected files** | `vistra-mobile/app.json` (line 44: `"reactCompiler": true`) |
| **Evidence** | The React Compiler experiment is enabled in `app.json`. This is an experimental feature that may affect debugging, stack traces, and build behavior. |
| **Impact** | Experimental compiler may produce unexpected behavior in debug builds vs. production. Stack traces may be less readable. Not recommended for production without thorough testing. |
| **Recommended correction** | Disable `reactCompiler` unless there is a measured performance need. If kept, document why and test both debug and production builds thoroughly. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

## Low Findings

---

### MOB-ARC-004: Inconsistent Endpoint Naming in ApiConfig

| Field | Value |
|---|---|
| **Category** | Code Quality |
| **Severity** | Low |
| **Affected files** | `vistra-mobile/src/config/ApiConfig.ts` |
| **Evidence** | Mixed naming: `get_my_profile` (snake_case), `getStaffById` (camelCase), `get_latest` (function, snake_case), `create_staff` (snake_case). |
| **Impact** | Cosmetic inconsistency; no functional impact. |
| **Recommended correction** | Adopt a single convention (e.g., snake_case to match backend) for all endpoint keys. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-SEC-010: No 429 Rate-Limit Handling on Client

| Field | Value |
|---|---|
| **Category** | Security / Reliability |
| **Severity** | Low |
| **Affected files** | `vistra-mobile/src/api/service_helpers.ts` (lines 139–150), `backend/app/routes/auth.py` (line 26: 5/minute login limit) |
| **Evidence** | Backend rate-limits login to 5/minute. Mobile `normalizeError()` handles 429 generically (falls through to `axiosErr.message || Request failed`) with no retry-after or backoff. |
| **Impact** | Repeated login retries after rate-limit will fail with a generic error; no user guidance to wait. |
| **Recommended correction** | Add 429 handling in `normalizeError()` or the axios response interceptor: parse `Retry-After` header, show "Too many attempts, try again later" message. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-REL-004: No Network/Offline UI Feedback

| Field | Value |
|---|---|
| **Category** | Reliability / UX |
| **Severity** | Low |
| **Affected files** | No network status component found in `vistra-mobile/src/components/ui/` or screens. |
| **Evidence** | No "offline" banner, no retry button on failed requests beyond React Query's default retry, no `netinfo` usage. |
| **Impact** | Users cannot distinguish offline from slow backend. Failed mutations appear to "just not work" with no recovery path. |
| **Recommended correction** | Add connectivity monitoring and offline banner. Show retry actions for failed mutations. |
| **Dependencies** | `@react-native-community/netinfo`. |
| **Estimated complexity** | Small |

---

### MOB-TEST-001: Zero Test Coverage

| Field | Value |
|---|---|
| **Category** | Testing |
| **Severity** | Medium (impact) — reported here as Low priority finding because it's a gap, not a defect |
| **Affected files** | Entire `vistra-mobile/src/` — no `*.test.*` or `*.spec.*` files |
| **Evidence** | Glob for `*.test.*` and `*.spec.*` returned zero results. No Jest, React Native Testing Library, Detox, or E2E configuration. |
| **Impact** | No automated verification of login, QR parsing, vital-sign submission, or error handling. Regressions can ship undetected. |
| **Recommended correction** | Add unit tests for `utils/mapper.ts`, `utils/validators.ts`, `service_helpers.ts`; component tests for `LoginScreen`, `VitalsQrScanner`, `VitalsPreviewScreen`; service tests with mocked axios. Target 80%+ coverage on business-logic modules. |
| **Dependencies** | Install `jest`, `@testing-library/react-native`, `jest-expo` (or Expo's built-in test support). |
| **Estimated complexity** | Medium (initial setup) + Small per test |

---

### MOB-ARC-005: No `src/services/` Business Logic Layer Separate from API Services

| Field | Value |
|---|---|
| **Category** | Architecture |
| **Severity** | Low |
| **Affected files** | `vistra-mobile/src/utils/mapper.ts` (QR parsing, vitals mapping), `vistra-mobile/src/app/(patient)/profile.tsx` (mock data + API mix) |
| **Evidence** | Business logic (QR version validation, vital-sign mapping, fallback selection) lives in `utils/` and directly in screen components rather than a dedicated services layer. |
| **Impact** | Logic is harder to unit-test in isolation and is coupled to UI. |
| **Recommended correction** | Consider extracting QR validation and vital-sign mapping into a `src/services/vitals.service.ts` as the app grows. Not a blocker at current size. |
| **Dependencies** | None. |
| **Estimated complexity** | Small |

---

### MOB-SEC-011: No Production Logging / Crash Reporting

| Field | Value |
|---|---|
| **Category** | Security / Operations |
| **Severity** | Low |
| **Affected files** | No crash reporting (Sentry, etc.) configured. `console.log` used for debugging (see MOB-SEC-001). |
| **Evidence** | No `expo-sentry`, `@sentry/react-native`, or similar in `package.json`. No structured production logging. |
| **Impact** | Production errors (failed logins, API crashes) are invisible unless users report them. No stack traces, no crash rates. |
| **Recommended correction** | Add crash reporting (e.g., Sentry) for production builds only. Configure it to exclude sensitive data from error payloads. |
| **Dependencies** | Native module install; development build required. |
| **Estimated complexity** | Medium |

---

## Informational Findings

---

### MOB-INF-001: Secure Store + Refresh Deduplication Is a Sound Pattern

| Field | Value |
|---|---|
| **Category** | Security |
| **Severity** | Informational |
| **Affected files** | `vistra-mobile/src/api/axios_client.ts` (lines 20–44, 75–116) |
| **Evidence** | Tokens stored in Expo SecureStore (platform-backed encryption). `refreshPromise` deduplicates concurrent refresh requests; on failure, `secureStore.clear()` invalidates the session. |
| **Assessment** | This is a well-implemented pattern. Preserve it. |

---

### MOB-INF-002: React Query Used Consistently for Server State

| Field | Value |
|---|---|
| **Category** | State Management |
| **Severity** | Informational |
| **Affected files** | `vistra-mobile/src/hooks/usePatientOverview.ts`, `vistra-mobile/src/app/_layout.tsx` (`QueryClientProvider`) |
| **Evidence** | QueryClient at root, consistent query keys (`["patient", "profile"]`, `["patient", "appointments"]`, etc.), `isLoading`/data patterns in screens. |
| **Assessment** | Sound server-state management. Extend this pattern to all API-backed screens. |

---

### MOB-INF-003: Native-Appropriate APIs Chosen

| Field | Value |
|---|---|
| **Category** | Mobile Engineering |
| **Severity** | Informational |
| **Affected files** | `vistra-mobile/src/components/scanner/VitalsQrScanner.tsx`, `vistra-mobile/src/api/axios_client.ts`, `vistra-mobile/src/app/_layout.tsx` |
| **Evidence** | `expo-camera` `CameraView` for QR scanning, `expo-secure-store` for tokens, `react-native-safe-area-context` for safe areas, `expo-linking` for settings, `expo-router` for navigation. |
| **Assessment** | Correct use of Expo-native APIs rather than web-specific implementations. No web-only dependencies detected in source (excluding `react-native-web` in devDependencies which is for Expo web support). |

---

## Summary of Findings by Severity

| Severity | Count | Finding IDs |
|---|---|---|
| Critical | 0 | — |
| High | 4 | MOB-SEC-001, MOB-SEC-002, MOB-SEC-003, MOB-DATA-001, MOB-SEC-004 |
| Medium | 7 | MOB-ARC-001, MOB-SEC-005, MOB-REL-001, MOB-SEC-006, MOB-REL-002, MOB-SEC-007, MOB-SEC-008, MOB-REL-003, MOB-INT-001, MOB-PERF-001 |
| Low | 8 | MOB-ARC-002, MOB-SEC-009, MOB-ARC-003, MOB-ARC-004, MOB-SEC-010, MOB-REL-004, MOB-TEST-001, MOB-ARC-005, MOB-SEC-011 |
| Informational | 3 | MOB-INF-001, MOB-INF-002, MOB-INF-003 |

**Total: ~22 findings** (0 Critical, 5 High, 10 Medium, 9 Low, 3 Informational)

---

**End of findings register.** This is a read-only assessment. No source files were modified.
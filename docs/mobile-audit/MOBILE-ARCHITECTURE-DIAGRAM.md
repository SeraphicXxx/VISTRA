# VISTRA Mobile Application — Architecture Diagram

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Tue Dec 08 2026  
**Status:** Updated to reflect the re-architected feature-based layered structure and resolved findings since the initial audit (Fri Dec 04 2026).

---

## Diagram Conventions

- Solid lines (`-->`) represent **confirmed relationships** evidenced in the repository.
- Dashed lines (`-.->`) represent **missing, incomplete, or unverified integrations**.
- Grey nodes represent **external systems** (backend, Supabase, device hardware).
- Components marked `[RESOLVED]` were previously incomplete/mock and are now wired to a real data source.
- Components marked `[OPEN]` are known gaps tracked in `MOBILE-FINDINGS.md`.

---

## 1. High-Level System Context

```mermaid
flowchart TD
    %% External systems
    subgraph External["External Systems"]
        FastAPI["FastAPI Backend<br/>http://127.0.0.1:8000<br/>(api/v1)"]:::external
        Supabase[("Supabase<br/>Auth + DB + RLS")]:::external
        Kiosk[("Kiosk Hardware<br/>QR vital-sign display")]:::external
        DeviceStorage[("(Expo SecureStore)<br/>Encrypted on-device<br/>token + role + user_id")]:::external
    end

    subgraph Mobile["VISTRA Mobile App (Expo SDK 57)"]
        direction TB
        subgraph Entry["Entry / Routing (src/app/)"]
            RootLayout[("src/app/_layout.tsx<br/>Auth guard + deep links +<br/>ErrorBoundary + ConfigErrorScreen")]:::component
            LoginScreen[("src/app/login.tsx<br/>→ features/auth LoginScreen")]:::component
            WelcomeScreen[("src/app/index.tsx<br/>→ features/onboarding WelcomeScreen [mock slides]")]:::component
        end

        subgraph PatientTabs["Patient Tab Group (src/app/(patient)/)"]
            direction LR
            OverviewScreen[("overview.tsx<br/>Overview [API]")]:::resolved
            AppointmentsScreen[("appointments.tsx<br/>Appointments [API]")]:::resolved
            RecordsScreen[("records.tsx<br/>Records [API]")]:::resolved
            ProfileScreen[("profile.tsx<br/>Profile [API] + logout")]:::resolved
            MedicalScreen[("medical.tsx<br/>Medical [API]")]:::resolved
            DentalScreen[("dental.tsx<br/>Dental [API]")]:::resolved
        end

        subgraph VitalSignsFlow["Vital Signs / QR Flow"]
            VitalsTab[("features/patient/.../VitalsTab.tsx")]:::component
            QrScanner[("features/patient/.../VitalsQrScanner.tsx<br/>expo-camera")]:::component
            QrScanButton[("features/patient/.../QrScanButton.tsx")]:::component
            PreviewScreen[("features/patient/.../VitalsPreviewScreen.tsx")]:::component
        end

        subgraph CoreInfra["Core Infrastructure (src/core/infrastructure/)"]
            AxiosClient[("http/axiosClient.ts<br/>axios + interceptors<br/>10s timeout, 401 refresh, 429")]:::service
            TokenStore[("storage/secureTokenStore.ts<br/>Expo SecureStore<br/>tokens + role + user_id")]:::service
            ApiConfig[("config/apiConfig.ts<br/>API_ENDPOINTS + getApiUrl()<br/>isApiConfigured() guard")]:::service
            Routes[("config/routes.ts<br/>Centralized ROUTES")]:::service
            ServiceHelpers[("serviceHelpers.ts<br/>error normalization")]:::service
        end

        subgraph Features["Features (src/features/*)"]
            AuthFeature[("auth/<br/>application: useLogin, useLogout<br/>data: authService<br/>presentation: LoginScreen")]:::service
            PatientFeature[("patient/<br/>application: hooks (React Query)<br/>data: patient/vitals/attachment services<br/>domain: models<br/>presentation: screens + components")]:::service
            OnboardingFeature[("onboarding/<br/>mock slides only")]:::incomplete
        end

        subgraph Shared["Shared (src/shared/*)"]
            ErrorBoundary[("ErrorBoundary.tsx<br/>catches UI errors")]:::component
            ConfigErrorScreen[("ConfigErrorScreen.tsx<br/>renders when API URL missing")]:::component
            UiComponents[("Button, Input, Toast,<br/>AppHeader, PatientTabBar, etc.")]:::component
        end
    end

    %% Entry routing
    RootLayout --> LoginScreen
    RootLayout --> WelcomeScreen
    RootLayout --> PatientTabs

    %% Auth guard: RootLayout controls whether (patient) renders
    RootLayout -.->|token + role check<br/>redirect unauthenticated/staff| PatientTabs

    %% Patient tab navigation
    PatientTabs ==> OverviewScreen
    PatientTabs ==> AppointmentsScreen
    PatientTabs ==> RecordsScreen
    PatientTabs ==> ProfileScreen
    PatientTabs ==> MedicalScreen
    PatientTabs ==> DentalScreen

    %% QR flow
    ProfileScreen -.-> QrScanButton
    QrScanButton --> QrScanner
    QrScanner -.->|scanned QR| PreviewScreen
    PreviewScreen --> PatientFeature

    %% Feature data flow
    LoginScreen --> AuthFeature
    AuthFeature --> AxiosClient
    AxiosClient -.->|HTTP /api/v1/...| FastAPI

    OverviewScreen --> PatientFeature
    AppointmentsScreen --> PatientFeature
    RecordsScreen --> PatientFeature
    ProfileScreen --> PatientFeature
    MedicalScreen --> PatientFeature
    DentalScreen --> PatientFeature

    PatientFeature --> AxiosClient
    PatientFeature --> TokenStore

    %% Token storage
    AxiosClient -.->|read/write tokens| TokenStore
    TokenStore -.->|platform-encrypted storage| DeviceStorage

    %% Config guard
    RootLayout -.->|isApiConfigured()| ConfigErrorScreen

    %% Deep links
    RootLayout -.->|vistra:// URL handling| RootLayout

    %% Mock (onboarding slides only)
    WelcomeScreen -.->|mock slides| OnboardingFeature

    %% Backend connections
    FastAPI -.->|Auth: login / refresh / logout| Supabase
    FastAPI -.->|Patient data (RLS)| Supabase
    FastAPI -.->|Vital signs CRUD| Supabase
    FastAPI -.->|Appointments CRUD| Supabase

    Kiosk -.->|displays QR| QrScanner

    classDef external fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
    classDef component fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef resolved fill:#d4edda,stroke:#28a745,stroke-width:2px
    classDef incomplete fill:#fff3e0,stroke:#ef6c00,stroke-width:2px,stroke-dasharray: 5 5
    classDef service fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    ```

---

## 2. API Request/Response Flow (Login → Patient Data)

```mermaid
sequenceDiagram
    participant User
    participant LoginScreen as LoginScreen<br/>(features/auth/presentation)
    participant UseLogin as useLogin hook<br/>(features/auth/application)
    participant AuthService as authService<br/>(features/auth/data/api)
    participant AxiosClient as axios client<br/>(core/infrastructure/http)
    participant SecureStore as Expo SecureStore<br/>(core/infrastructure/storage)
    participant ApiConfig as apiConfig<br/>(core/infrastructure/config)
    participant FastAPI as FastAPI Backend<br/>(api/v1/auth/login/)
    participant Supabase as Supabase Auth

    User->>LoginScreen: enters Patient ID + password
    LoginScreen->>UseLogin: mutateAsync({identifier, password})
    UseLogin->>AuthService: login(identifier, password)
    AuthService->>ApiConfig: getApiUrl() [guard: ConfigErrorScreen if missing]
    AuthService->>AxiosClient: POST /api/v1/auth/login/
    AxiosClient->>SecureStore: get access_token (Bearer header)
    AxiosClient->>FastAPI: HTTP POST + body
    FastAPI->>Supabase: verify credentials
    Supabase-->>FastAPI: auth result
    FastAPI-->>AxiosClient: 200 {user, access_token, refresh_token}
    AxiosClient-->>AuthService: response data
    AuthService-->>UseLogin: LoginResponse
    UseLogin->>SecureStore: setTokens(access, refresh)
    UseLogin->>SecureStore: setUserId(user.user_id) [guard]
    UseLogin->>SecureStore: setStoredRole(user.role) [guard]
    UseLogin-->>LoginScreen: login response
    LoginScreen->>LoginScreen: router.replace("/(patient)/overview")
```

### Token Refresh Flow (401 → Retry)

```mermaid
sequenceDiagram
    participant Screen as Any patient screen
    participant Hook as React Query hook<br/>(features/patient/application/hooks)
    participant Service as patientService<br/>(features/patient/data/api)
    participant Axios as axios client<br/>(core/infrastructure/http)
    participant SecureStore as Expo SecureStore<br/>(core/infrastructure/storage)
    participant FastAPI as FastAPI<br/>(api/v1/auth/refresh/)
    participant Supabase as Supabase Auth

    Screen->>Hook: useQuery triggers refetch
    Hook->>Service: e.g. getProfile()
    Service->>Axios: GET /api/v1/patients/profiles/me/
    Axios->>SecureStore: get access_token
    Axios->>FastAPI: request + Bearer token
    FastAPI-->>Axios: 401 Unauthorized
    Axios->>Axios: refreshAccessToken() [deduplicated via refreshPromise]
    Axios->>SecureStore: get refresh_token
    Axios->>FastAPI: POST /api/v1/auth/refresh/ {refresh_token}
    FastAPI->>Supabase: validate refresh token
    Supabase-->>FastAPI: new tokens
    FastAPI-->>Axios: 200 {access_token, refresh_token?}
    Axios->>SecureStore: set new access_token [+ refresh_token]
    Axios->>Axios: retry original request with new Bearer
    FastAPI-->>Axios: 200 data
    Axios-->>Service-->>Hook-->>Screen: data rendered

    note over Axios,SecureStore: If refresh fails, clearTokens() and error propagates.<br/>Logout flow (useLogout) provides client-side session termination.
```

### Logout Flow

```mermaid
sequenceDiagram
    participant User
    participant ProfileScreen as ProfileScreen<br/>(features/patient/presentation)
    participant UseLogout as useLogout hook<br/>(features/auth/application)
    participant AuthService as authService<br/>(features/auth/data/api)
    participant Axios as axios client<br/>(core/infrastructure/http)
    participant SecureStore as Expo SecureStore<br/>(core/infrastructure/storage)
    participant QueryClient as React Query Client
    participant Router as expo-router
    participant FastAPI as FastAPI<br/>(api/v1/auth/logout/)

    User->>ProfileScreen: presses "Sign out"
    ProfileScreen->>UseLogout: mutate()
    UseLogout->>AuthService: logout()
    AuthService->>Axios: POST /api/v1/auth/logout/
    Axios->>FastAPI: request + Bearer token
    FastAPI-->>Axios: 200 (or error)
    Axios-->>AuthService-->>UseLogout: response
    UseLogout->>SecureStore: clearTokens() [always, even on backend failure]
    UseLogout->>QueryClient: queryClient.clear()
    UseLogout->>Router: router.replace("/login")
    Router-->>User: Login screen
```

---

## 3. QR Vital-Signs Flow

```mermaid
flowchart TD
    subgraph Trigger["Trigger"]
        ScanButton[("QrScanButton / VitalsTab<br/>onPress → open scanner")]:::component
    end

    subgraph Scan["Scan (Modal)"]
        Camera[("expo-camera CameraView<br/>barcodeScannerSettings: qr")]:::component
        Permissions[("useCameraPermissions<br/>request / openSettings")]:::component
    end

    subgraph Parse["Parse & Validate"]
        JSONParse[("JSON.parse(result.data)")]:::utility
        VersionCheck[("parseVitalsQr(payload)<br/>type === 'VISTRA_VITALS'<br/>version === '1.0'")]:::utility
        Mapper[("mapVistraVitalsToVitalSigns(payload)")]:::utility
    end

    subgraph Preview["Preview & Confirm"]
        PreviewScreen[("VitalsPreviewScreen<br/>route param vitals JSON")]:::component
        ErrorState[("parse fail → error UI, rescan")]:::component
        ConfirmBtn[("Confirm Measurements")]:::component
    end

    subgraph Submit["Submit to Backend"]
        PatientService[("patientService.createVitalSigns(payload)")]:::service
        Axios[("axios POST /api/v1/vital-signs/")]:::service
        FastAPI[("FastAPI POST /api/v1/vital-signs/<br/>patient scope from JWT")]:::external
        Supabase[("Supabase VITAL_SIGNS table + RLS")]:::external
    end

    ScanButton --> Camera
    Camera --> Permissions
    Camera -->|onBarcodeScanned| JSONParse
    JSONParse --> VersionCheck
    VersionCheck -->|valid| Mapper
    VersionCheck -->|invalid| ErrorState
    Mapper -->|VitalSigns| PreviewScreen
    PreviewScreen -->|parsed param| ConfirmBtn
    PreviewScreen -->|parse fail| ErrorState
    ConfirmBtn -->|handleConfirm| PatientService
    PatientService --> Axios
    Axios --> FastAPI
    FastAPI --> Supabase

    classDef component fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef utility fill:#f5f5f5,stroke:#616161,stroke-width:2px
    classDef service fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef external fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
```

> Note: No hardcoded fallback vitals. If QR parsing fails, an error screen is shown and the user must rescan (MOB-SEC-008 resolved).

---

## 4. Navigation Structure

```mermaid
flowchart TD
    subgraph RootStack["Root Stack (src/app/_layout.tsx)"]
        direction TB
        Index[("index<br/>Welcome / onboarding")]
        Login[("login<br/>Login screen")]
        PatientGroup[("(patient)<br/>Patient tab group<br/>[auth guard applied]")]
    end

    subgraph PatientTabs["Patient Tabs (src/app/(patient)/_layout.tsx)"]
        direction LR
        Overview[("overview<br/>Overview [API]")]
        Appts[("appointments<br/>Appointments [API]")]
        Records[("records<br/>Records [API]")]
        Profile[("profile<br/>Profile [API] + logout")]
    end

    subgraph ProfileSubTabs["Profile Sub-tabs (features/patient/presentation/screens/ProfileScreen.tsx)"]
        direction LR
        Personal[("personal<br/>PersonalTab [API]")]
        Medical[("medical<br/>MedicalHistoryTab [API]")]
        Family[("family<br/>FamilyHistoryTab [API]")]
        Vitals[("vitals<br/>VitalsTab [API] + QR scan")]
        Results[("results<br/>Coming Soon")]
        Risk[("risk<br/>Health Risk<br/>Coming Soon")]
    end

    subgraph DynamicRoutes["Dynamic Routes (src/app/record/*, etc.)"]
        VitalsPreview[("record/VitalsPreviewScreen<br/>[preview + submit]")]
        RecordDetail[("record/[id]")]
        DentalRecord[("dental-record/[id]")]
        ApptDetail[("appointment/[id]")]
    end

    RootStack --> Index
    RootStack --> Login
    RootStack --> PatientGroup

    PatientGroup --> Overview
    PatientGroup --> Appts
    PatientGroup --> Records
    PatientGroup --> Profile

    Profile --> ProfileSubTabs
    ProfileSubTabs --> Vitals
    Vitals -.->|QR scan| VitalsPreview

    Records -.->|links to| RecordDetail
    Records -.->|links to| DentalRecord

    classDef api fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
    classDef mixed fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef placeholder fill:#fff3e0,stroke:#ef6c00,stroke-width:2px,stroke-dasharray: 5 5

    class Results,Risk placeholder
```

**Navigation notes:**
- Auth guard between `RootStack` and `PatientGroup` — implemented (MOB-SEC-004 resolved). Unauthenticated or `staff` users redirected to `/login`.
- Logout route present — implemented (MOB-SEC-002 resolved). `Sign out` in ProfileScreen clears tokens, query cache, redirects to `/login`.
- Deep linking (`vistra://` scheme) — implemented (MOB-INT-001 resolved). `Linking` handler in `_layout.tsx` maps URLs to routes.
- `record/[id]`, `dental-record/[id]`, `appointment/[id]` — now wired to API-backed detail screens.

---

## 5. State Management & Data Flow

```mermaid
flowchart TD
    subgraph LocalState["Local Component State (useState)"]
        LoginForm[("LoginScreen: patientId, password, errors")]:::local
        Scanner[("VitalsQrScanner: scanning, qrValue")]:::local
        Preview[("VitalsPreviewScreen: isSaving, parsedVitals")]:::local
        ApptForm[("AppointmentsScreen: filter, sort, modalOpen")]:::local
    end

    subgraph ServerState["React Query Server State (TanStack Query v5)"]
        QProfile[("queryKey: [patient, profile]")]:::server
        QAppts[("queryKey: [patient, appointments]")]:::server
        QVitals[("queryKey: [patient, latest-vital-signs]")]:::server
        QMedDental[("queryKey: [patient, medical-dental-summary]")]:::server
        QLogin[("mutation: useLogin")]:::server
        QLogout[("mutation: useLogout")]:::server
    end

    subgraph SecureStorage["Expo SecureStore (Encrypted)"]
        AccessToken[("access_token")]:::secure
        RefreshToken[("refresh_token")]:::secure
        UserId[("user_id")]:::secure
        Role[("role")]:::secure
    end

    subgraph MockData["Mock Data (onboarding slides only)"]
        MockSlides[("onboarding slides [mock]")]:::mock
    end

    LoginForm --> QLogin
    QLogin --> AccessToken
    QLogin --> RefreshToken
    QLogin --> UserId
    QLogin --> Role

    OverviewScreen --> QProfile
    OverviewScreen --> QAppts
    OverviewScreen --> QVitals
    OverviewScreen --> QMedDental

    WelcomeScreen -.->|mock slides only| MockSlides

    AccessToken -.->|Bearer header| AxiosClient[("axios request interceptor")]
    RefreshToken -.->|401 refresh| AxiosClient

    classDef local fill:#fff8e1,stroke:#ffa000,stroke-width:2px
    classDef server fill:#e1f5fe,stroke:#0277bd,stroke-width:2px
    classDef secure fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef mock fill:#ffebee,stroke:#c62828,stroke-width:2px,stroke-dasharray: 5 5
```

**State-management observations:**
- **Server state** is well-handled via React Query with consistent keys across all patient screens.
- **Authentication state** is implicit (SecureStore presence), checked by the root layout auth guard. No `isAuthenticated` React context — the guard re-reads SecureStore on navigation.
- **Mock data** is used only for onboarding slides; all patient screens use server state.
- No form library (React Hook Form / Zod) — form state is `useState` + manual validation (`features/auth/application/validators.ts`).
- No cache persistence (React Query `persistQueryClient` not used) — cache is lost on app restart.

---

## 6. Security Boundaries

```mermaid
flowchart LR
    subgraph Device["Device (Client)"]
        SecureStore[("Expo SecureStore<br/>platform-encrypted")]:::secure
        AppMemory[("App memory<br/>tokens in transit")]:::runtime
    end

    subgraph Transport["Transport (HTTPS)"]
        TLS[("TLS 1.2/1.3<br/>10s timeout<br/>no certificate pinning [OPEN]")]:::transport
    end

    subgraph Backend["Backend (FastAPI + Supabase)"]
        JWT[("JWT verification<br/>JWKS local + fallback")]:::backend
        RLS[("Supabase Row Level Security")]:::backend
    end

    SecureStore -->|access_token| AppMemory
    AppMemory -->|Bearer header| TLS
    TLS -->|API requests| JWT
    JWT -->|scope from app_metadata| RLS
    RLS -->|patient_id enforcement| DB[("Tables: PATIENT, VITAL_SIGNS,<br/>APPOINTMENT, etc.")]:::backend

    classDef secure fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef runtime fill:#fff3e0,stroke:#ef6c00,stroke-width:2px
    classDef transport fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef backend fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
```

**Security notes:**
- Tokens at rest in SecureStore (good). In transit, they live in JavaScript memory (standard for RN).
- Logout flow clears tokens + query cache (MOB-SEC-002 resolved).
- Auth guard on patient routes (MOB-SEC-004 resolved).
- No certificate pinning (MOB-SEC-009 open — low).
- No screenshot protection (MOB-SEC-005 open — medium).
- No crash reporting (MOB-SEC-011 open — low).
- Backend authorization (RLS, patient scope) is authoritative; the mobile does not duplicate authorization logic (good).

---

## 7. Missing / Incomplete Integrations Summary

| Integration | Status | Evidence | Reference |
|---|---|---|---|
| Logout (`POST /api/v1/auth/logout/`) | Implemented + wired to UI | `useLogout.ts`, `ProfileScreen.tsx` sign-out button | MOB-SEC-002 (resolved) |
| Auth guard on patient routes | Implemented | `_layout.tsx` token + role check | MOB-SEC-004 (resolved) |
| Role-based navigation | Implemented | Role stored; staff redirected to login | MOB-SEC-007 (resolved) |
| Appointments API (create/list) | API-backed | `usePatientAppointments`, `useCreateAppointment` | MOB-DATA-001 (resolved) |
| Records API | API-backed | `usePatientMedicalDentalSummary` | MOB-DATA-001 (resolved) |
| Profile tabs API (personal/medical/family/vitals) | API-backed | `usePatientProfile`, `usePatientMedicalHistory`, `usePatientFamilyHistory` | MOB-DATA-001 (resolved) |
| Medical / Dental screens | API-backed | `usePatientMedicalTab`, `usePatientDentalTab` | MOB-DATA-001 (resolved) |
| Deep linking | Implemented | `Linking` handler in `_layout.tsx` | MOB-INT-001 (resolved) |
| Offline / network detection | Not implemented | No `netinfo`, no offline UI | MOB-REL-001, MOB-REL-004 (open) |
| Screenshot protection | Not implemented | No secure flag anywhere | MOB-SEC-005 (open) |
| Crash reporting | Not implemented | No Sentry in `package.json` | MOB-SEC-011 (open) |
| `.env` file | Present locally | `.env` + `.env.example` exist; `.env` has real URL (must not be committed) | MOB-SEC-003 (resolved, caveat) |
| EAS build config | Present | `eas.json` with dev/preview/prod profiles | P7-4 (resolved) |
| Tests | Not implemented | Zero test files; no jest in devDependencies | MOB-TEST-001 (open) |
| Certificate pinning | Not implemented | Default TLS | MOB-SEC-009 (open) |
| Records list virtualization | Not implemented | `ScrollView` + `.map()` in `RecordsScreen` | MOB-PERF-001 (open) |

---

## 8. Diagram Key

| Symbol | Meaning |
|---|---|
| Solid line (`-->`) | Confirmed code relationship (import, call, navigation link) |
| Dashed line (`-.->`) | Missing, incomplete, or unverified relationship |
| `[API]` | Screen wired to backend API (resolved from mock) |
| `[mock]` | Uses mock data (onboarding slides only) |
| `[OPEN]` | Known gap tracked in `MOBILE-FINDINGS.md` |
| `[RESOLVED]` | Previously incomplete; now implemented |

---

**End of architecture diagram.** All relationships are derived from repository inspection as of Tue Dec 08 2026. External systems (FastAPI, Supabase, Kiosk) are shown based on verified backend route files and declared configuration. No source files were modified during this documentation update.

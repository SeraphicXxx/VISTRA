# VISTRA Mobile Application — Architecture Diagram

**Audit Type:** Read-only architecture and engineering audit  
**Target:** Native React / React Native mobile application (Expo SDK 57)  
**Date:** Fri Dec 04 2026  

---

## Diagram Conventions

- Solid lines (`-->`) represent **confirmed relationships** evidenced in the repository.
- Dashed lines (`-.->`) represent **missing, incomplete, or unverified integrations**.
- Grey nodes represent **external systems** (backend, Supabase, device hardware).
- Components marked `[INCOMPLETE]` are present in code but not wired to a real data source.
- Components marked `[UNVERIFIED]` rely on assumptions not confirmed by code inspection.

---

## 1. High-Level System Context

```mermaid
flowchart TD
    %% External systems
    subgraph External["External Systems"]
        FastAPI["FastAPI Backend<br/>http://127.0.0.1:8000<br/>(api/v1)"]:::external
        Supabase[("Supabase<br/>Auth + DB + RLS")]:::external
        Kiosk[("Kiosk Hardware<br/>QR vital-sign display")]:::external
        DeviceStorage[("(Expo SecureStore)<br/>Encrypted on-device<br/>token storage")]:::external
    end

    subgraph Mobile["VISTRA Mobile App (Expo SDK 57)"]
        direction TB
        subgraph Entry["Entry / Routing"]
            RootLayout[("src/app/_layout.tsx<br/>Root layout + QueryClientProvider")]:::component
            LoginScreen[("src/app/login.tsx<br/>Login screen")]:::component
            WelcomeScreen[("src/app/index.tsx<br/>Welcome / onboarding")]:::component
        end

        subgraph PatientTabs["Patient Tab Group (src/app/(patient)/)"]
            direction LR
            OverviewScreen[("overview.tsx<br/>Overview")]:::component
            AppointmentsScreen[("appointments.tsx<br/>Appointments [MOCK]")]:::incomplete
            RecordsScreen[("records.tsx<br/>Records [MOCK]")]:::incomplete
            ProfileScreen[("profile.tsx<br/>Profile [mixed]")]:::component
            MedicalScreen[("medical.tsx<br/>Medical [placeholder]")]:::incomplete
            DentalScreen[("dental.tsx<br/>Dental [placeholder]")]:::incomplete
        end

        subgraph VitalSignsFlow["Vital Signs / QR Flow"]
            VitalsTab[("components/profile/VitalsTab.tsx")]:::component
            QrScanner[("components/scanner/VitalsQrScanner.tsx<br/>expo-camera")]:::component
            QrScanButton[("components/scanner/QrScanButton.tsx")]:::component
            PreviewScreen[("src/app/record/VitalsPreviewScreen.tsx")]:::component
        end

        subgraph APILayer["API Layer (src/api/)"]
            AxiosClient[("axios_client.ts<br/>axios + interceptors<br/>SecureStore token store")]:::service
            AuthService[("services/auth.service.ts<br/>login / refresh / logout")]:::service
            PatientService[("services/patient.service.ts<br/>profile / vitals / appointments")]:::service
            ServiceHelpers[("service_helpers.ts<br/>error normalization")]:::service
        end

        subgraph Hooks["Hooks (src/hooks/)"]
            UseLogin[("useLogin.ts<br/>login mutation + token persist")]:::hook
            UsePatientOverview[("usePatientOverview.ts<br/>React Query queries")]:::hook
        end

        subgraph Utils["Utils (src/utils/)"]
            Mapper[("mapper.ts<br/>QR payload + vitals mapping")]:::utility
            Validators[("validators.ts<br/>patient ID + password")]:::utility
        end

        subgraph Mock["Mock Data (src/mock/)"]
            MockAuth[("auth.ts [MOCK]")]:::incomplete
            MockProfile[("profile.ts [MOCK]")]:::incomplete
            MockAppointments[("appointments.ts [MOCK]")]:::incomplete
            MockRecords[("records.ts [MOCK]")]:::incomplete
            MockVitals[("vitals.ts [MOCK]")]:::incomplete
        end
    end

    %% Entry routing
    RootLayout --> LoginScreen
    RootLayout --> WelcomeScreen
    RootLayout --> PatientTabs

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
    PreviewScreen --> PatientService

    %% API layer
    LoginScreen --> UseLogin
    UseLogin --> AuthService
    AuthService --> AxiosClient
    AxiosClient -.->|HTTP /api/v1/...| FastAPI

    OverviewScreen --> UsePatientOverview
    UsePatientOverview --> PatientService
    PatientService --> AxiosClient

    %% Auth service also uses axios directly
    AuthService --> AxiosClient

    %% Token storage
    AxiosClient -.->|read/write tokens| DeviceStorage

    %% Mock data (not wired to backend)
    AppointmentsScreen -.->|uses| MockAppointments
    RecordsScreen -.->|uses| MockRecords
    ProfileScreen -.->|uses| MockProfile

    %% Backend connections
    FastAPI -.->|Auth: login / refresh / logout| Supabase
    FastAPI -.->|Patient data (RLS)| Supabase
    FastAPI -.->|Vital signs CRUD| Supabase
    FastAPI -.->|Appointments CRUD| Supabase

    Kiosk -.->|displays QR| QrScanner

    classDef external fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
    classDef component fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef incomplete fill:#fff3e0,stroke:#ef6c00,stroke-width:2px,stroke-dasharray: 5 5
    classDef service fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef hook fill:#e0f7fa,stroke:#00838f,stroke-width:2px
    classDef utility fill:#f5f5f5,stroke:#616161,stroke-width:2px
```

---

## 2. API Request/Response Flow (Login → Patient Data)

```mermaid
sequenceDiagram
    participant User
    participant LoginScreen as LoginScreen<br/>(src/app/login.tsx)
    participant UseLogin as useLogin hook<br/>(src/hooks/useLogin.ts)
    participant AuthService as authService<br/>(src/api/services/auth.service.ts)
    participant AxiosClient as axios client<br/>(src/api/axios_client.ts)
    participant SecureStore as Expo SecureStore
    participant FastAPI as FastAPI Backend<br/>(api/v1/auth/login/)
    participant Supabase as Supabase Auth

    User->>LoginScreen: enters Patient ID + password
    LoginScreen->>UseLogin: mutateAsync({identifier, password})
    UseLogin->>AuthService: login(identifier, password)
    AuthService->>AxiosClient: POST /api/v1/auth/login/
    AxiosClient->>FastAPI: HTTP POST + body
    FastAPI->>Supabase: verify credentials
    Supabase-->>FastAPI: auth result
    FastAPI-->>AxiosClient: 200 {user, access_token, refresh_token}
    AxiosClient-->>AuthService: response data
    AuthService-->>UseLogin: LoginResponse
    UseLogin->>SecureStore: setTokens(access, refresh)
    UseLogin->>SecureStore: setUserId(user.user_id) [UNVERIFIED shape]
    UseLogin-->>LoginScreen: login response
    LoginScreen->>LoginScreen: router.replace("/(patient)/overview")
```

### Token Refresh Flow (401 → Retry)

```mermaid
sequenceDiagram
    participant Screen as Any patient screen
    participant Hook as React Query hook<br/>(usePatientOverview.ts)
    participant Service as patientService<br/>(patient.service.ts)
    participant Axios as axios client<br/>(axios_client.ts)
    participant SecureStore as Expo SecureStore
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
```

**Note:** If refresh fails, `secureStore.clear()` is called and the error propagates. The mobile has **no UI logout flow** to trigger this client-side (see MOB-SEC-002).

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
        VersionCheck[("payload.type === 'VISTRA_VITALS'")]:::utility
        Mapper[("mapVistraVitalsToVitalSigns(payload)")]:::utility
    end

    subgraph Preview["Preview & Confirm"]
        PreviewScreen[("VitalsPreviewScreen<br/>route param vitals JSON")]:::component
        Fallback[("fallbackVitals hardcoded [RISK]")]:::risk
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
    VersionCheck -->|invalid| ErrorScan[("console.error + toast")]:::component
    Mapper -->|VitalSigns| PreviewScreen
    PreviewScreen -->|parsed param| ConfirmBtn
    PreviewScreen -->|parse fail| Fallback
    Fallback --> ConfirmBtn
    ConfirmBtn -->|handleConfirm| PatientService
    PatientService --> Axios
    Axios --> FastAPI
    FastAPI --> Supabase

    classDef component fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef utility fill:#f5f5f5,stroke:#616161,stroke-width:2px
    classDef service fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef external fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
    classDef risk fill:#ffebee,stroke:#c62828,stroke-width:2px
```

---

## 4. Navigation Structure

```mermaid
flowchart TD
    subgraph RootStack["Root Stack (src/app/_layout.tsx)"]
        direction TB
        Index[("index<br/>Welcome / onboarding")]
        Login[("login<br/>Login screen")]
        PatientGroup[("(patient)<br/>Patient tab group")]
    end

    subgraph PatientTabs["Patient Tabs (src/app/(patient)/_layout.tsx)"]
        direction LR
        Overview[("overview<br/>Overview")]
        Appts[("appointments<br/>Appointments [MOCK]")]
        Records[("records<br/>Records [MOCK]")]
        Profile[("profile<br/>Profile [mixed]")]
    end

    subgraph ProfileSubTabs["Profile Sub-tabs (src/app/(patient)/profile.tsx)"]
        direction LR
        Personal[("personal<br/>PersonalTab [MOCK]")]
        Medical[("medical<br/>MedicalHistoryTab [MOCK]")]
        Family[("family<br/>FamilyHistoryTab [MOCK]")]
        Vitals[("vitals<br/>VitalsTab [API]")]
        Results[("results<br/>ExaminationResultsTab [MOCK]")]
        Risk[("risk<br/>HealthRiskTab [MOCK]")]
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

    classDef mock fill:#fff3e0,stroke:#ef6c00,stroke-width:2px,stroke-dasharray: 5 5
    classDef api fill:#e1f5e1,stroke:#2e7d32,stroke-width:2px
    classDef mixed fill:#e3f2fd,stroke:#1565c0,stroke-width:2px

    class Appts,Records,Personal,Medical,Family,Results,Risk mock
    class Vitals api
    class Profile,mixed
```

**Navigation gaps (dashed relationships):**
- No auth guard between `RootStack` and `PatientGroup` — unauthenticated users can reach patient tabs (MOB-SEC-004).
- No logout route or logout screen anywhere in the navigation (MOB-SEC-002).
- Deep linking (`vistra://` scheme declared in `app.json`) has no handler (MOB-INT-001).
- `record/[id]`, `dental-record/[id]`, `appointment/[id]` exist as routes but are not verified as wired (MOB-ARC-004 context).

---

## 5. State Management & Data Flow

```mermaid
flowchart TD
    subgraph LocalState["Local Component State (useState)"]
        LoginForm[("LoginScreen: patientId, password, errors")]:::local
        ApptForm[("AppointmentsScreen: filter, sort, modalOpen")]:::local
        Scanner[("VitalsQrScanner: scanning, qrValue, hasScanned")]:::local
        Preview[("VitalsPreviewScreen: isSaving, parsedVitals")]:::local
    end

    subgraph ServerState["React Query Server State (TanStack Query v5)"]
        QProfile[("queryKey: [patient, profile]")]:::server
        QAppts[("queryKey: [patient, appointments]")]:::server
        QVitals[("queryKey: [patient, latest-vital-signs]")]:::server
        QMedDental[("queryKey: [patient, medical-dental-summary]")]:::server
        QLogin[("mutation: useLogin")]:::server
    end

    subgraph SecureStorage["Expo SecureStore (Encrypted)"]
        AccessToken[("access_token")]:::secure
        RefreshToken[("refresh_token")]:::secure
        UserId[("user_id")]:::secure
    end

    subgraph MockData["Mock Data (src/mock/ - NOT server state)"]
        MockAppts[("PATIENT_APPOINTMENTS")]:::mock
        MockRecords[("PATIENT_RECORDS")]:::mock
        MockProfile[("PATIENT_PROFILE")]:::mock
    end

    LoginForm --> QLogin
    QLogin --> AccessToken
    QLogin --> RefreshToken
    QLogin --> UserId

    OverviewScreen --> QProfile
    OverviewScreen --> QAppts
    OverviewScreen --> QVitals
    OverviewScreen --> QMedDental

    ApptForm -.->|local only| MockAppts
    RecordsScreen -.->|local only| MockRecords
    ProfileScreen -.->|local only| MockProfile

    AccessToken -.->|Bearer header| AxiosClient[("axios request interceptor")]
    RefreshToken -.->|401 refresh| AxiosClient

    classDef local fill:#fff8e1,stroke:#ffa000,stroke-width:2px
    classDef server fill:#e1f5fe,stroke:#0277bd,stroke-width:2px
    classDef secure fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef mock fill:#ffebee,stroke:#c62828,stroke-width:2px,stroke-dasharray: 5 5
```

**State-management observations:**
- **Server state** is well-handled via React Query with consistent keys.
- **Authentication state** is implicit (SecureStore presence), not exposed as a React context or global store. No `isAuthenticated` derivation is shared across screens.
- **Mock data** is used as local state in `appointments.tsx`, `records.tsx`, and parts of `profile.tsx`, bypassing server state entirely.
- No form library (React Hook Form / Zod) — form state is `useState` + manual validation (`utils/validators.ts`).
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
        TLS[("TLS 1.2/1.3<br/>no certificate pinning")]:::transport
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
- Tokens are at rest in SecureStore (good). In transit, they live in JavaScript memory (standard for RN).
- No certificate pinning (MOB-SEC-009).
- No secure storage for cached patient data — React Query cache is in-memory only (acceptable, but means no offline patient data).
- Backend authorization (RLS, patient scope) is authoritative; the mobile does not duplicate authorization logic (good).

---

## 7. Missing / Incomplete Integrations Summary

| Integration | Status | Evidence | Reference |
|---|---|---|---|
| Logout (`POST /api/v1/auth/logout/`) | Defined in service, never called from UI | `auth.service.ts:55` no caller | MOB-SEC-002 |
| Auth guard on patient routes | Not implemented | `_layout.tsx:40-44` no token check | MOB-SEC-004 |
| Role-based navigation | Not implemented | Static tabs in `(patient)/_layout.tsx` | MOB-SEC-007 |
| Appointments API (create/list) | Mock-only | `appointments.tsx` local state | MOB-DATA-001 |
| Records API | Mock-only | `records.tsx` mock data | MOB-DATA-001 |
| Profile tabs API (personal/medical/family/results) | Mock-only | `profile.tsx` imports `PATIENT_PROFILE` | MOB-DATA-001 |
| Medical / Dental screens | Placeholders | Empty-state only, no API | MOB-DATA-001 |
| Deep linking | Scheme declared, no handler | `app.json:8` scheme `vistra` | MOB-INT-001 |
| Offline / network detection | Not implemented | No netinfo, no offline UI | MOB-REL-001 |
| Screenshot protection | Not implemented | No secure flag anywhere | MOB-SEC-005 |
| Crash reporting | Not implemented | No Sentry in `package.json` | MOB-SEC-011 |
| `.env` file | Missing | No `.env` in `vistra-mobile/` | MOB-SEC-003 |
| EAS build config | Not found | No `eas.json` | P7-4 |

---

## 8. Diagram Key

| Symbol | Meaning |
|---|---|
| Solid line (`-->`) | Confirmed code relationship (import, call, navigation link) |
| Dashed line (`-.->`) | Missing, incomplete, or unverified relationship |
| `[MOCK]` | Screen uses mock data instead of backend API |
| `[PLACEHOLDER]` | Screen exists but shows empty state only |
| `[UNVERIFIED]` | Assumption not confirmed by code inspection |
| `[RISK]` | Known risk (e.g., hardcoded fallback values) |

---

**End of architecture diagram.** All relationships are derived from repository inspection. External systems (FastAPI, Supabase, Kiosk) are shown based on verified backend route files and declared configuration. No source files were modified.
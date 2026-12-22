# VISTRA – Agent Guide

Clinic management system: public landing + staff portal + patient portal + mobile patient app.

Backend: FastAPI + Supabase (no ORM). Web frontend: React 19 + Vite + Tailwind + React Query.
Mobile: Expo SDK 57 + React Native + Expo Router + NativeWind (Tailwind).

## Repo layout
- `backend/app/main.py` – FastAPI entry, version `4.1.0`, registers 9 routers. No factory.
- `backend/app/routes/` – `health.py`, `auth.py`, `staff.py`, `patient.py`, `appointment.py`, `dental.py`, `medical.py`, `overview.py`, `internal.py`
- `backend/app/services/` – business logic (`staff.py`, `patient.py`, `appointment.py`, `dental.py`, `medical.py`, `overview.py`, `access.py`, `auth/staff.py`, `auth/user.py`, `auth/login.py`, `auth/session.py`)
- `backend/app/repositories/` – PostgREST queries (`*_repositories.py`)
- `backend/app/schemas/` – Pydantic validation; `response_dto/reponses.py` (note typo)
- `backend/app/models/` – EMPTY, do not use. Validation lives in schemas.
- `backend/app/config/settings.py`, `security.py` – env + auth
- `backend/app/database/database_client.py` – global `supabase`, per-request `get_supabase_for_user`, `supabase_admin`
- `backend/app/enums/`, `backend/app/utils/` – `email_utils.py`, `supabase_query_builder.py`, `validator/common.py`
- `backend/tests/` – manual debug scripts (live creds) plus `test_family_history_write.py`: a plain-Python regression test (no creds) for the `FAMILY_MEDICAL_HISTORY` write payload (`conditions` jsonb, not the old `condition`/`other_condition` columns). Run it with `backend/.venv/Scripts/python.exe backend/tests/test_family_history_write.py`. No pytest.
- `frontend/` – React web portal (staff + patient). `src/api/axios_client.ts` (active), `src/config/ApiConfig.ts`, `src/config/RoutePaths.ts`.
- `vistra-mobile/` – Expo mobile patient app at repo root. `src/app/` (Expo Router), `src/components/`, `src/constants/`, `src/hooks/`, `src/mock/`, `src/styles/`, `src/utils/`. Currently mock-data only; no API client yet.
- `postman/postman/collections/` – two Postman collections with `pm.test()` assertions, 69 requests: `VISTRA API Tests - Admin/` (43) and `VISTRA API Tests - Patient/` (26). Env: `postman/postman/environments/VISTRA local - Admin.environment.yaml` (`user_id`, `admin_password`) and `VISTRA local - Patient.environment.yaml` (`user_id`, `patient_password`, plus `staff_user_id`/`staff_password` for cleanup); `VISTRA local-1.environment.yaml` is older and not used by these collections. Upload files: `postman/assets/` (`sample.png`, `application-form.pdf`). Spec mirror: `postman/postman/specs/VISTRA_API_TESTS/VISTRA_API_TESTS.yaml` (OpenAPI mirror of both collections).
- `docs/README.md` – Vite template + run instructions only.

## Run
Backend (`backend/`):
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload  # http://localhost:8000, docs at /docs
```
Web frontend (`frontend/`):
```bash
npm install
npm run dev   # vite, default http://localhost:5173
npm run build # vite build
npm run lint  # eslint . (only .js/.jsx covered)
```
Mobile (`vistra-mobile/`):
```bash
npm install        # or bun install
npx expo start     # dev server
npx tsc --noEmit   # typecheck
npx expo lint      # lint
npx expo-doctor    # diagnose dependency/config issues
```

## Env (never commit values)
Backend `backend/.env`: `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_PRIVILEGE_KEY`, `LOCAL_FRONTEND_URL`, `PROD_FRONTEND_URL`, `IS_PROD=false`. Auth cookies (`HttpOnly`): `AUTH_COOKIE_SAMESITE` is optional (`lax`/`strict`/`none`); unset means `lax` in prod and `none` + `Secure` in local dev. `none` is the default in dev because the web app (`http://localhost:5173`) and the API (`http://127.0.0.1:8000`) are different sites there, so `lax` cookies would not be sent. Self-hosted testing: `SELFHOSTED_SUPABASE_URL`, `SELFHOSTED_SUPABASE_KEY`, toggle with `USE_SELFHOSTED_SUPABASE=true` (default `false` = cloud). Active backend resolves via `Config.supabase_url()/supabase_key()` (`config/settings.py`), validated per mode.
Frontend `frontend/.env`: `VITE_LOCAL_API_URL` (`http://127.0.0.1:8000`), `VITE_PROD_API_URL`, `VITE_IS_PROD=false`. Code also reads `VITE_SKIP_AUTH` (currently missing).
Mobile `vistra-mobile/`: no `.env` yet. Use `EXPO_PUBLIC_API_URL` (Expo injects `EXPO_PUBLIC_*` vars into `process.env`). Must match running backend port (`http://127.0.0.1:8000` for local). Add `EXPO_PUBLIC_IS_PROD=false` if needed.

## Backend conventions
- Add endpoint: router in `routes/<domain>.py` (prefix e.g. `/patients`, `Depends(get_current_user)` if protected) → function in `services/<domain>.py` → query in `repositories/<domain>_repositories.py`. Reuse `PaginatedResponse` / `Response` from `schemas/response_dto/reponses.py`.
- DB: Supabase only. Use `get_supabase_for_user` dependency for RLS; `supabase_admin` only via `get_supabase_admin()` for the allowlisted trusted ops (auth provisioning/deletion, session revocation, presence writes — see `services/auth/user.py` header). Tables are UPPERCASE: `PATIENT`, `PATIENT_PROFILE`, `STAFF`, `APPOINTMENT`, `DENTAL_VISIT`, `ODONTOGRAM`, view `patient_summary`.
- Auth: Supabase Auth. Staff email convention `@ucc.com` via `utils/email_utils.py` (`add_ucc_domain`, `staff_id_format`). `security.py:get_current_user` verifies the JWT locally via Supabase JWKS (`config/jwks.py`, 0.4ms), falling back to `supabase.auth.get_user()` only when keys are unreachable. Roles in `app_metadata.role`.
- Follow `backend/versioning plan` for version bumps: breaking=X.0.0, feature=0.X.0, fix=0.0.X. Routes are dual-mounted in `main.py`: legacy unversioned (deprecated) + `/api/v1` (`API_V1_PREFIX`); new clients must use v1. Health is special: `/api/health` (permanent probe) + `/api/v1/health`.
- Known bug: `schemas/patient.py` references `confirm_birthday`/`confirm_age` but does not import them – fix import from `utils/validator/common.py` before touching patient validation.

## Mobile conventions (vistra-mobile)
- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Use `npx expo install <package>` (never bare npm/yarn/pnpm/bun add) — resolves SDK-compatible versions.
- Run `npx expo lint` and `npx tsc --noEmit` before declaring any task done.
- `ios/` and `android/` do not exist (Continuous Native Generation). Configure native behavior in `app.json` and config plugins only — never create/edit them by hand.
- Expo Go only includes bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Imports use `@/*` alias → `./src/*` (defined in `tsconfig.json`).
- Styling: NativeWind + Tailwind-first (`tailwind.config.js` tokens: `primary #14b8a6`). Mixed `.jsx/.tsx` allowed; keep new code `.tsx`/`.ts`.
- Data: currently `src/mock/` stubs. No Supabase/axios API client yet — see "Reusing the web API client in mobile" below.

## Frontend conventions (web)
- Imports use alias `/@/`: `import X from "/@/config/RoutePaths"`. Defined in `frontend/vite.config.js` + `tsconfig.json`.
- API: use `api/axios_client.ts:apiClient<T>()`, endpoints from `config/ApiConfig.ts:API_ENDPOINTS`. Do not use `api/client.ts` or direct `supabase-js` (orphaned dep).
- Server state: React Query hooks in `hooks/` (`usePatientQuery`, `AppointmentQuery`, `DentalQuery`, `UseLogin`). Pagination via `context/CreatePaginatedContext.tsx`. Forms via `react-hook-form + zod` (`api/schema/*`). View mappers in `repository/*Model.ts`.
- Routing: edit `config/RoutePaths.ts` + `routes/AppRoutes.tsx` together. Guards: `routes/ProtectedRoute.jsx` (staff, active), `components/ProtectedPatientRoute.jsx` (currently `skipAuth=true` debug bypass – do not ship; real check + `/patient/login` route still missing).
- Styling: Tailwind-first (`tailwind.config.js` tokens: `primary #14b8a6`, `background #f8fafc`). `index.css` is 3 lines; `App.css` is dead. MUI/Emotion installed but prefer Tailwind.

## Reusing the web API client in mobile (vistra-mobile)
**Yes**, the web `api/axios_client.ts` pattern can be reused in `vistra-mobile`, but not copied verbatim — axios works in React Native, but the web file imports Vite- and DOM-specific code that does not exist in Expo:

| Web dependency | Why it breaks in Expo | Mobile replacement |
|---|---|---|
| `import.meta.env.VITE_*` (Vite) | Not defined in Expo | `process.env.EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_IS_PROD` |
| `sessionManager` (localStorage + `syncBus`) | No `localStorage` in RN; `syncBus` is DOM `BroadcastChannel` | `expo-secure-store` (or `AsyncStorage`) token store |
| `api/schema/FastApiValidationResponse` + `api/errors` | Web-only files | Redefine the two small error classes inline in mobile |

**Minimal-change approach:** create `vistra-mobile/src/api/axios_client.ts` mirroring the web file, swapping only:
1. Config: read `EXPO_PUBLIC_API_URL` / `EXPO_PUBLIC_IS_PROD` via `process.env` (baseURL).
2. Token store: a tiny mobile store backed by `expo-secure-store` exposing `getAccessToken()`, `getRefreshToken()`, `setTokens()`, `clear()`.
3. Errors: define `FastAPIValidationError` / `FastAPIConflictError` inline (copy the two small classes).
4. Keep the same `apiClient<T>()` wrapper, request interceptor (Bearer header), and response interceptor (401 → refresh-token retry, 422 → validation error, 409 → conflict error).

Then `npx expo install expo-secure-store` and add `vistra-mobile/.env` with `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000`.

## Verification
- Backend: `uvicorn app.main:app --reload`, check `/docs` and `GET /api/health`.
- Automated API tests are Postman, not pytest: open the two collections with their environments (`base_url=http://localhost:8000`, `api_version=api/v1`) and run them in order. **Admin (43 requests)**: `Health`; `Auth` login (chains `access_token` + `refresh_token`), refresh, cookie session check (cookie-only refresh: no tokens in the body, new httpOnly cookies set); `Staff` list, by-id, create (chains `created_staff_id`), access update, delete; `Patients` create (unique `patient_id` via `beforeRequest`), list, by-id, profile update; `Patient Registration` pending list + review; `Appointments` create (chains `appointment_id`), list, by-id, update, delete; `Dental` create (chains `dental_visit_id`), list, by-id, update, delete; `Medical` create (chains `medical_visit_id`), list, by-id, update, delete; `Overview` stats; `Attachments` upload (201, chains `attachment_id`), list, download, delete; `Audit` logs + record history; `Screening` predict; `OCR` extract (201); `Email` send; `Profile Picture` get patient picture (200 or 404); `teardown` delete patient (the folders above still need `patient_id`) then logout. **Patient (27 requests)**: `Health`; `Auth` pre-register (new `patient_id` each run), login, refresh, cookie session check (cookie-only refresh: no tokens in the body, new httpOnly cookies set); `Profile` my profile, medical-dental summary, medical tab, dental tab, my appointments, registration status; `Attachments` upload (chains `attachment_id`), list, download, delete (patient-owned `DELETE /attachments/patient/{attachment_id}`, added in v5.2.0); `Profile Picture` upload + get; `OCR` public application form; `Vital Signs` create (chains `vital_signs_id`), by-id, own list, latest, update, delete — staff inserts into `VITAL_SIGNS` are blocked by RLS, so these run as the patient; `teardown` logout, then `Cleanup - Login Staff` + `Cleanup - Delete Pre-Registered Patient` (the staff token deletes the row Pre-Register made). Every insert has a delete that removes its row. Order matters: each request's description names the folder that must run first (Auth login for tokens, Patients create for `patient_id`, the create call for `attachment_id` / `vital_signs_id`). The Patient environment logs in as the seeded account `20230847-S`; `patient_password` is its default password (surname plus the last 4 digits of the ID). Before running: run the collections from the repo root so upload requests find `postman/assets/sample.png` and `postman/assets/application-form.pdf` (Postman resolves relative paths against its working directory; if a path does not resolve in Postman, pick the file by hand). Set `test_email` to a real inbox for `Email` send. Tests skip with a clear reason when a prerequisite is missing: no file sent (422), no `attachment_id` for attachment download/delete, `test_email` empty or an example.com address, or `Screening` returns 503 (ML service down). With these skips, a full local run exits 0 with 0 failed assertions. **Still untested**: `POST /internal/emergency/clock-out-all`, `GET /audit/logs/batch/{batch_id}`, `GET /ocr/{document_id}`, `POST /ocr/{document_id}/review`, `GET /patients/profiles/`, `GET /patients/profiles/{patient_id}/`, `POST /patients/confirm-email`, `GET /patients/record/medical/{id}`, `GET /patients/record/dental/{id}`, `GET /patients/record/medical-history/`, `GET /patients/record/family-history/` (the seeded patient has no visits or history), and every negative case (no 401/403/404/409/422 requests). `Screening` needs the ML service (503 without it), `OCR` needs the `vistra-document-intelligence` package (500 without it), and `Overview` asserts keys from the DB view `clinic_overview_stats`. When adding/changing endpoints, add/extend requests + `pm.test()` scripts there, not `backend/tests/`.
- Frontend: `npm run dev`, `npm run build` must pass. `npm run lint` only checks JS – also run `npx tsc --noEmit` for TS changes.
- Mobile: `npx expo start`, `npx tsc --noEmit`, `npx expo lint`. `npx expo-doctor` if native modules misbehave.
- Cross-check: backend route prefix must match `API_ENDPOINTS`; mobile `EXPO_PUBLIC_API_URL` and web `VITE_*_API_URL` must match the running backend port.

# Engineering Architecture Standard: Feature-Based Layered Architecture

## 1. Objective

Follow **Feature-Based Layered Architecture** when designing, implementing, modifying, or refactoring application code.

The architecture must organize the application around business features while maintaining clear separation of responsibilities between presentation, application logic, data access, and infrastructure.

The primary goals are:

- Maintainability
- Scalability
- Separation of concerns
- Reusability
- Testability
- Low coupling
- High cohesion
- Predictable data flow

Apply these principles consistently throughout the project.

Do not introduce unnecessary abstractions or complexity. The architecture should remain proportional to the application's actual requirements.

---

## 2. Core Architectural Principles

### 2.1 Feature-Based Organization

Organize application code around business domains or features rather than grouping the entire application exclusively by technical file type.

Examples:

- Authentication
- Users
- Patients
- Appointments
- Payments
- Notifications
- Reports

Each feature should own its relevant implementation, including its presentation, application logic, data access, and types.

Shared functionality should live in a common shared or core area only when it is genuinely reused or represents an application-wide responsibility.

### 2.2 Layered Separation

Each feature should follow these conceptual layers:

1. **Presentation Layer**
2. **Application Layer**
3. **Data Layer**
4. **Infrastructure Layer**

These layers have distinct responsibilities and must not become interchangeable.

### 2.3 Dependency Direction

Dependencies should flow toward stable abstractions and application rules.

The presentation layer must not directly depend on infrastructure implementation details.

The application layer should coordinate operations without becoming responsible for HTTP transport, database connections, or UI rendering.

The data layer should implement data-access responsibilities without controlling presentation behavior.

Infrastructure should provide technical capabilities such as HTTP communication, storage, logging, and external integrations.

Avoid circular dependencies between features and layers.

### 2.4 Single Responsibility

Every module, class, component, function, and service should have a clear responsibility.

Avoid:

- Components that handle UI, API requests, authentication, and business rules simultaneously.
- Services that manage unrelated features.
- Large files containing multiple unrelated responsibilities.
- Duplicate implementations of the same business operation.

### 2.5 High Cohesion and Low Coupling

Keep related functionality together.

A feature should be understandable without requiring developers to inspect unrelated parts of the application.

Features may communicate through clearly defined interfaces or shared application-level contracts.

Avoid unnecessary cross-feature imports and direct manipulation of another feature's internal implementation.

---

## 3. Layer Responsibilities

### 3.1 Presentation Layer

Responsible for interacting with users and displaying application information.

Contains:

- Screens and pages
- UI components
- Feature-specific presentation hooks
- View models or presentation controllers, where appropriate
- Form presentation
- Loading states
- Error states
- Empty states

Rules:

- Must not directly communicate with databases or external services.
- Must not contain HTTP transport configuration.
- Must not implement infrastructure-specific logic.
- Must not duplicate business rules.
- Should delegate application operations to the application layer.
- Should remain focused on rendering and user interaction.

### 3.2 Application Layer

Responsible for coordinating application operations and implementing application workflows.

Contains:

- Use cases
- Application services
- Feature-specific hooks or controllers
- Command and query orchestration
- Application-level validation
- Workflow coordination

Rules:

- Coordinates operations involving one or more data sources.
- Must not depend on UI components.
- Must not directly manage HTTP transport.
- Must not contain database connection configuration.
- Should depend on clearly defined data-access contracts when those abstractions provide meaningful value.
- Must not introduce unnecessary use cases for trivial operations.

Use cases should be introduced when an operation contains meaningful business orchestration, multiple steps, or reusable application behavior.

Simple operations do not automatically require a dedicated use-case module.

### 3.3 Data Layer

Responsible for retrieving, submitting, transforming, and organizing application data.

Contains:

- API services
- Repositories
- Data transfer objects (DTOs)
- Data mappers
- Query definitions
- Data-access adapters

Rules:

- API services handle communication with external APIs or backend endpoints.
- Repositories provide a consistent interface for accessing feature data.
- DTOs represent external data contracts.
- Mappers transform external representations into application models when needed.
- Data-access implementation must not leak unnecessary infrastructure details into presentation components.
- Do not duplicate caching or state-management responsibilities unnecessarily.

Use the Repository Pattern when it provides a useful abstraction over data sources or data-access behavior. Do not create repositories that merely forward every method without adding meaningful separation.

### 3.4 Infrastructure Layer

Responsible for technical implementations and external system communication.

Contains:

- HTTP clients
- Request and response interceptors
- Database clients
- Secure storage
- File storage
- Logging
- External service integrations
- Environment configuration
- Platform-specific integrations

Rules:

- Infrastructure must not contain presentation logic.
- Shared infrastructure should be configured centrally.
- External dependencies should be isolated behind appropriate interfaces where useful.
- Secrets and sensitive credentials must be handled securely.
- Infrastructure failures should be translated into errors that higher layers can handle consistently.

---

## 4. Feature Module Structure

Use the following as a conceptual reference:

```text
src/
│
├── app/
│   ├── navigation/
│   ├── providers/
│   └── configuration/
│
├── core/
│   ├── infrastructure/
│   ├── api/
│   ├── auth/
│   ├── config/
│   └── utilities/
│
├── features/
│   ├── feature-name/
│   │   ├── presentation/
│   │   │   ├── screens/
│   │   │   ├── components/
│   │   │   └── hooks/
│   │   │
│   │   ├── application/
│   │   │   ├── hooks/
│   │   │   └── use-cases/
│   │   │
│   │   ├── data/
│   │   │   ├── api/
│   │   │   ├── repositories/
│   │   │   ├── mappers/
│   │   │   └── dto/
│   │   │
│   │   ├── domain/
│   │   │   ├── models/
│   │   │   └── contracts/
│   │   │
│   │   └── index.ts
│   │
│   └── another-feature/
│
└── shared/
    ├── components/
    ├── hooks/
    ├── types/
    └── utilities/
```

This structure is a guideline, not a requirement to create every directory.

Create folders only when they contain meaningful implementation.

Small features may use a simpler structure. Larger features may use additional internal modules.

Do not create empty directories or placeholder abstractions merely to make every feature look identical.

---

## 5. Data Flow and Communication Rules

Follow a predictable communication path.

General flow:

```text
User Interaction
      ↓
Presentation Component
      ↓
Application Hook / Use Case
      ↓
Repository
      ↓
API Service
      ↓
HTTP Client
      ↓
External Backend
```

The response travels back through the relevant layers.

Rules:

1. Presentation components request application operations.
2. Application logic coordinates the required operation.
3. Repositories manage feature-level data access.
4. API services handle endpoint communication.
5. Infrastructure handles the actual external communication.
6. Returned data is transformed when necessary.
7. Presentation receives data in a form suitable for rendering.

Do not allow presentation components to bypass these boundaries without a documented architectural reason.

For applications using a server-state library, its caching and synchronization responsibilities must be clearly defined.

---

## 6. Shared Code and Cross-Feature Communication

### Core

Use `core/` for application-wide technical capabilities.

Examples:

- HTTP client configuration
- Authentication infrastructure
- Environment configuration
- Logging
- Global providers
- Shared platform integrations

### Shared

Use `shared/` for genuinely reusable, application-independent functionality.

Examples:

- Generic UI components
- Formatting utilities
- Reusable hooks
- Common types
- Validation helpers

### Cross-feature dependencies

When one feature needs another feature's functionality:

- Prefer a public feature interface.
- Avoid importing another feature's internal files.
- Avoid circular dependencies.
- Keep ownership of business logic within the feature responsible for it.
- Extract functionality into shared modules only when it is truly generic or jointly owned.

Do not turn `shared/` into a dumping ground for unrelated code.

---

## 7. State Management Rules

Separate state according to its purpose.

### Server State

Data originating from external APIs or backend services.

Use an appropriate server-state management solution.

Responsibilities include:

- Fetching
- Caching
- Refetching
- Synchronization
- Mutation handling
- Loading and error states

### Local UI State

Temporary state used by an individual screen or component.

Examples:

- Modal visibility
- Selected tab
- Expanded sections
- Temporary input values

Keep this state local whenever possible.

### Global Client State

Use global state only when multiple unrelated parts of the application genuinely need the same client-side state.

Examples:

- Application-wide preferences
- Shared workflow state
- Global UI configuration

Do not place all application data into one global store.

Do not maintain multiple competing sources of truth.

---

## 8. API and Infrastructure Rules

All external communication must follow centralized infrastructure conventions.

Requirements:

- Use a centralized HTTP client where appropriate.
- Keep endpoint definitions organized by feature.
- Centralize authentication transport and token handling.
- Normalize errors consistently.
- Configure timeouts.
- Avoid hardcoded URLs and credentials.
- Validate external data where necessary.
- Keep API contracts and application models distinguishable.
- Avoid duplicating backend business logic.

Infrastructure implementations should be replaceable without requiring widespread changes to presentation code.

---

## 9. Error Handling

Establish consistent error-handling boundaries.

- Infrastructure handles low-level technical failures.
- Data-access modules translate external failures when appropriate.
- Application logic handles workflow-specific failure conditions.
- Presentation displays appropriate user-facing feedback.

Avoid silently swallowing errors.

Avoid exposing internal stack traces, database details, tokens, or sensitive information to users.

Distinguish validation errors, authentication errors, authorization errors, network failures, and unexpected application errors.

---

## 10. Type Safety and Data Contracts

Use strong typing throughout the application.

Requirements:

- Avoid unnecessary use of `any`.
- Define explicit function inputs and outputs.
- Keep API DTOs separate from application models when their structures differ.
- Use consistent naming conventions.
- Avoid duplicating types across unrelated modules.
- Validate untrusted external input at appropriate boundaries.
- Keep types close to the feature that owns them unless they are genuinely shared.

Where backend schemas can be used to generate frontend types, prefer a reliable generated contract rather than maintaining duplicate definitions manually.

---

## 11. Testing Requirements

Architecture must support testing each layer independently.

Recommended testing boundaries:

| Layer | Testing focus |
|---|---|
| Presentation | Rendering, interactions, states |
| Application | Workflow and orchestration behavior |
| Data | Repository and API service behavior |
| Infrastructure | HTTP, storage, and integration behavior |

Requirements:

- Test important business workflows.
- Test error handling.
- Test validation.
- Test authentication-related operations.
- Mock external dependencies at appropriate boundaries.
- Avoid tests that depend unnecessarily on implementation details.

Prioritize critical application workflows over arbitrary code coverage targets.

---

## 12. Rules for Adding New Features

When implementing a new feature:

1. Identify the business responsibility and ownership of the feature.
2. Inspect existing architectural conventions.
3. Create the feature under the feature directory.
4. Separate presentation, application, data, and infrastructure responsibilities as needed.
5. Reuse existing shared infrastructure.
6. Define clear data contracts.
7. Implement the required data-access operations.
8. Connect the application workflow to presentation.
9. Handle loading, error, empty, and success states.
10. Add appropriate tests.
11. Verify that the feature does not introduce unnecessary dependencies or duplicate functionality.

Do not implement a new global abstraction for a problem that belongs to one feature.

---

## 13. Rules for Modifying Existing Features

Before changing an existing feature:

1. Inspect its current implementation.
2. Understand its existing dependencies.
3. Identify the responsible architectural layer.
4. Check whether similar functionality already exists.
5. Preserve working behavior.
6. Make the smallest appropriate change.
7. Update affected tests and contracts.
8. Verify that the change does not violate existing layer boundaries.

Do not perform unrelated refactoring during feature implementation.

If an architectural problem is discovered, document it separately unless fixing it is necessary for the requested task.

---

## 14. Rules Against Overengineering

The architecture must remain practical.

Do not:

- Create interfaces for every function without a reason.
- Create a repository for every trivial API call automatically.
- Create use cases that only forward arguments.
- Create unnecessary wrapper components.
- Introduce dependency injection frameworks without a clear benefit.
- Create multiple abstractions around the same responsibility.
- Duplicate business models across every layer without a purpose.
- Move files solely to make the folder structure appear more sophisticated.
- Introduce new libraries without evaluating existing dependencies.

Prefer the simplest design that preserves clear responsibilities and allows future change.

---

## 15. Existing Project Compatibility

Before applying this standard, inspect the existing project.

The agent must:

- Identify the existing framework and architecture.
- Understand existing naming and organization conventions.
- Identify reusable implementations.
- Identify existing infrastructure and state-management solutions.
- Avoid replacing working implementations without justification.
- Adapt the architectural principles to the project's actual technology stack.

This standard defines responsibilities and boundaries, not mandatory library choices.

Do not force identical implementations across different platforms.

---

## 16. Completion and Self-Review Checklist

Before considering an implementation complete, verify:

- [ ] Code belongs to the correct feature.
- [ ] Each module has a clear responsibility.
- [ ] Presentation is separated from data access.
- [ ] Infrastructure details are not leaking into UI components.
- [ ] Business logic is not duplicated.
- [ ] Dependencies follow the intended direction.
- [ ] No unnecessary circular dependencies exist.
- [ ] Shared code is genuinely reusable.
- [ ] Types and data contracts are consistent.
- [ ] Errors are handled appropriately.
- [ ] Loading, empty, and success states are handled.
- [ ] Sensitive data is handled securely.
- [ ] Relevant tests have been added or updated.
- [ ] Existing functionality has been preserved.
- [ ] No unnecessary abstractions or dependencies were introduced.

## 17. Final Architectural Principle

**Organize by feature. Separate by responsibility. Depend on abstractions where they provide value. Keep infrastructure isolated. Keep presentation simple.**

The architecture exists to make software easier to understand, maintain, test, and extend.

Follow the principles consistently, but use engineering judgment when deciding how much structure an individual feature actually needs.

Do not sacrifice simplicity for architectural uniformity.
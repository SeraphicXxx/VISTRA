# 02 — Current Architecture

## 1. Pattern

**Layered FastAPI service over PostgREST, with resolver-style authorization dependencies.**

```
Client (React portal / Expo app / ML kiosk)
        │  Bearer <supabase access token>
        ▼
main.py  CORSMiddleware → timing/security-header middleware → slowapi → router
        ▼
routes/*.py            HTTP parsing, dependency wiring, audit calls
        ▼
config/security.py     get_current_user → CurrentUser(id, email, role)
services/access.py     require_module / get_patient_scope / enforce_patient_scope
        ▼
services/*.py          business rules, sagas, email, ML calls, error translation
        ▼
repositories/*.py      PostgREST queries via supabase-py client
        ▼
Supabase (Auth + Postgres with RLS), local disk (attachments, profile pictures), Gmail SMTP, ML service
```

Layer rules as actually implemented:

| Layer | Owns | Observed leakage |
|---|---|---|
| `routes/` | Status/response envelopes, dependency injection, audit calls | Registration payload mangling and email body construction live here (B10); direct `.table()` pre-reads (B05) |
| `services/` | Business rules, compensations, external calls | Some services take `CurrentUser` (fine) and one uses the admin client directly (B06) |
| `repositories/` | PostgREST queries, row mapping | Returns raw dicts; no DTO validation |
| `utils/` | Cross-cutting helpers (`ok`, `or_404`, `handle_service_errors`) | — |

## 2. Request Path

```mermaid
sequenceDiagram
    participant C as Client
    participant M as main.py middleware
    participant R as route handler
    participant D as Depends chain
    participant S as service
    participant P as repository
    participant SB as Supabase/PostgREST

    C->>M: GET /api/v1/patients/profiles/me/
    M->>R: call_next
    R->>D: get_current_user → jwt.decode (JWKS, ES256)
    D->>D: require_module("patient") → STAFF_PERMISSIONS read
    D->>D: get_patient_scope → PATIENT row by auth uid, registration_status check
    R->>S: get_patient_summary_record(supabase, scope)
    S->>P: get_summary_records(patient_id) → view patient_summary
    P->>SB: select * .eq(patient_id).single()
    SB-->>P: row (RLS applies to the caller's JWT)
    P-->>S: dict
    S-->>R: {"success": True, "data": {...}}
    R-->>M: JSON
    M-->>C: + X-Response-Time, security headers
```

**Per-request database roundtrips before the handler runs** (the main performance cost):

| Dependency | Roundtrips | Notes |
|---|---|---|
| `get_current_user` | 0 (local JWKS verify) or 1 (`auth.get_user`) | 1 only when keys are unreachable |
| `require_module(...)` | 1 `STAFF_PERMISSIONS` read | skipped for patient roles |
| `get_patient_scope` | 1 `PATIENT` read by `id = auth.uid()` | skipped for staff |
| `get_audit_batch_id` | 1 (`get_current_user` again, memoized) | — |

So a patient request to a module-gated route costs **2 lookups + the query**, and a staff request **2 lookups** (permissions + none for scope) before the business query.

## 3. Authentication

### Local verification (`config/jwks.py`)

- `PyJWKClient(<supabase>/auth/v1/.well-known/jwks.json)`, `cache_keys=True`, lifespan 600 s, 5 s timeout, guarded by a `threading.Lock`
- `jwt.decode(..., algorithms=["ES256"], audience="authenticated", issuer="<supabase>/auth/v1", leeway=30, require=["exp","sub"])`
- Error split is deliberate and correct:
  - `TokenRejected` (malformed/expired/bad signature/audience) → 401, **no remote retry** (a forged token must not get a second opinion)
  - `JWKSUnavailable` (network) → falls back to `supabase.auth.get_user()`
- `@app.on_event("startup")` prewarms the key set so the first request does not pay the fetch

### Role extraction

`config/security.py` reads `app_metadata.role` from the JWT claims and passes it through `_current_user_from_claims`, which **coerces unknown/legacy roles to `None`** so Pydantic's `Literal` cannot 500 the request; downstream gates then return 403.

### Login (`services/auth/login.py`)

- `sign_in_with_password` with `add_ucc_domain(identifier)` — staff log in with a `@ucc.com` email or bare staff id
- `_resolve_identifier` accepts `identifier`, `email`, `staff_id`, `patient_id` and 422s if all are blank
- Response: `{success, user:{id,user_id,email,role}, access_token, refresh_token}`
- `mark_staff_on_duty` sets `STAFF.is_active = True` through the admin client, best-effort, **one-way** (clearing is owned by the 5 pm cron / `internal` emergency endpoint)

### Logout / refresh

- `logout_user(jwt)` → `admin.auth.admin.sign_out(jwt, scope="local")`, idempotent, errors logged not raised
- `auth_refresh_token(refresh_token)` → `supabase.auth.refresh_session`, 401 on failure

### Token storage

Tokens are returned in the response body. The frontend decides storage (localStorage — see the frontend audit), so the backend contributes no cookie-based session.

## 4. Authorization Model

```mermaid
flowchart TD
    A[Bearer token] --> B{get_current_user}
    B -->|TokenRejected| B401[401]
    B -->|valid| C{role}
    C -->|staff| D[require_role/require_module]
    D -->|STAFF_PERMISSIONS flag false| D403[403]
    D -->|flag true| OK[handler]
    C -->|student/professor/faculty| E[get_patient_scope]
    E -->|no PATIENT row| E403[403]
    E -->|registration_status != approved| E403b[403 not approved]
    E -->|approved| F[enforce_patient_scope path param]
    F -->|path id != scope| F403[403]
    F -->|match| OK
    C -->|None / legacy| G403[403]
```

Documented invariants that the code follows:

- `on_duty` / `STAFF.is_active` is **presence for the UI**, never an authorization input (`require_role` docstring, `mark_staff_on_duty` docstring)
- No super-admin bypass; full access is expressed as all-flags in `STAFF_PERMISSIONS`
- Missing permissions row = denial
- `get_patient_scope` (approved only) vs `get_patient_scope_any_status` (used solely by `GET /patients/registration-status`)

Two places deviate from the model: attachments are gated on `medical` only, and `vital-signs` has no module gate at all (B09). The vital-signs router also called `enforce_patient_scope` **without importing it** (B01) — fixed 2026-12-09.

## 5. Service-Role Boundary

`services/auth/user.py` documents an allowlist for `supabase_admin`:

1. auth provisioning / deletion (`create_auth_user`, `delete_auth_user`)
2. session revocation (`logout_user`)
3. presence writes (`mark_staff_on_duty`, `clock_out_all_staff`)

Enforcement is a CI grep (`.github/workflows/postman.yaml` `guard-service-role`) that excludes `database_client.py`, `services/auth/user.py` and **`services/patient.py`** by name. Consequences:

- `services/patient.py` can import `supabase_admin` directly (line 17) and does, passing it into `_create_personal_records_from_request` / `_create_vital_signs_from_request`
- `routes/patient.py` uses `get_supabase_admin()` for RLS-bypassing **reads** (`list_registrations`, `select("*, PATIENT_PROFILE(*), MEDICAL_HISTORY(*), ...")`) and writes (`review_registration`) — outside the documented allowlist (B06)

## 6. Audit Logging

```mermaid
sequenceDiagram
    participant H as route handler
    participant D as get_audit_batch_id
    participant S as service (mutation)
    participant A as log_audit
    participant DB as audit_logs

    H->>D: Depends(get_audit_batch_id)
    D->>D: uuid4 → request.state.audit_batch_id
    H->>DB: pre-read old row (.single())
    H->>S: mutate
    S-->>H: result
    H->>A: log_audit(table, record_id, action, old, new, changed_by, batch_id)
    A->>DB: INSERT (caller's RLS client)
    H-->>H: return result
```

Properties as implemented:

- `changed_by` is a **business identifier** resolved by `resolve_actor_id` (`STAFF.staff_id` or `PATIENT.patient_id`, falling back to the auth UUID)
- The insert uses the **caller's** client, so it is subject to `audit_logs` RLS
- The insert happens **after** the mutation and **outside** any try/except, so an audit failure converts a committed mutation into a 500 and loses the audit row (B08)
- The audit router docstring says reads are restricted to `changed_by = auth.uid()`, which cannot match business identifiers (B07)

## 7. Data Access

- `BaseRepository` (`repositories/base.py`): `fetch_one`, `fetch_all`, `fetch_page`, `update_by_column`, `delete_by_column`, plus `insert_model` and `fetch_visit_tab` helpers
- `SupabaseQueryBuilder` (`utils/supabase_query_builder.py`): `eq`, `gte`, `lt`, `date_day`, `or_`, `order`, `paginate`; `date_day` implements `>= day AND < day+1`
- Pagination envelope: `PaginatedResponse{items,total,page,page_size,total_pages}` with `total_pages` as a Pydantic computed field
- Views used: `patient_profiles_view`, `patient_summary`, `patient_medical_dental_summary`, `dental_tab`, `medical_tab`, `patient_dental_tab`, `patient_medical_tab`, `dental_record_view`, `medical_record_view`, `clinic_overview_stats`
- Cascade deletes via RPCs: `delete_patient_records`, `delete_dental_visit`
- Search filters are built by **string interpolation** into PostgREST `or_()` expressions (`f"{col}.ilike.%{search}%"`) — B12

## 8. Response Contracts

`schemas/response_dto/responses.py` defines `Response`, `DataResponse`, `SuccessResponse`, `PaginatedResponse`, plus per-domain record models (`StaffRecord`, `AppointmentRecord`, `DentalVisitRecord`, `MedicalVisitRecord`, `VitalSignsRecord`, …). In practice most routers annotate `response_model=DataResponse`, whose `data: Any`, so the OpenAPI document carries no field-level schema for the majority of endpoints (B14). Only `health`, `auth`, `overview`, `email` and a few writes have real models.

## 9. External Integrations

| Integration | Client | Failure behaviour |
|---|---|---|
| Supabase Auth/PostgREST | `supabase`, `supabase_admin` | `APIError` → mapped by `handle_service_errors` |
| Gmail SMTP | `smtplib` (blocking) | `handle_service_errors` → 500; registration emails use `BackgroundTasks` |
| ML service | `httpx.Client(timeout=10)` | 403→500, `ConnectError`→503, HTTP error→mirrored status |
| OCR | `vistra-document-intelligence` | imported in a `try/except` in the router; `None` if unavailable |

## 10. Deployment-Shape Observations

- Uploads are written to **local disk** (`PATIENT_ATTACHMENTS/`, `PROFILE_PICTURES/`) and streamed back with `FileResponse`; there is no bucket/object-storage path. A single-instance host works; autoscaling or ephemeral filesystems lose data.
- CORS allows exactly one origin from env, so previews/staging need an env change.
- No `/metrics`, no structured (JSON) logging config, no request-id propagation beyond `batch_id` for audit.

## 11. Architecture Scorecard

| Aspect | Assessment |
|---|---|
| Pattern | Layered (routes → services → repositories) with resolver authorization |
| Layer discipline | Partially followed — business payload transformation and email copy in routers (B10) |
| Auth | Strong: local JWKS verification, fail-closed |
| Authz | Strong primitives, uneven application (B09) |
| Server state | N/A (no server-side session state; API is stateless) |
| Error handling | Good mapping in services; route-level pre-reads and audit writes bypass it (B05, B08) |
| Contracts | Weak: `Any` payloads (B14) |
| Testability | Poor: no DI seams for Supabase client outside `Depends`, no test harness (B04) |

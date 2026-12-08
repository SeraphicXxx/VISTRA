# 05 — Proposed Architecture

## 1. Design Philosophy

**Harden in place.** The layered structure (routes → services → repositories), the resolver-based authorization dependencies, the JWKS verification and the compensating-transaction pattern are all appropriate for this service and already documented in code comments. Nothing here replaces them.

The changes below exist for three reasons only:

1. **Make failures honest** — 404s stay 404s, audit never masks a commit, lint catches undefined names.
2. **Make the control surface uniform** — every router declares the same kind of gate, every list endpoint validates its paging, every admin-client use is on a written list.
3. **Make the system verifiable** — testable seams, typed response contracts, CI that executes something.

## 2. Target Structure

```text
backend/app/
├── main.py                     # app wiring; lifespan replaces on_event
│
├── api/                        # was routes/ — HTTP only
│   ├── deps.py                 # re-export: current_user, require_staff, require_module, audit_batch_id
│   ├── auth.py
│   ├── staff.py
│   ├── patients.py             # split: protected
│   ├── registration.py         # split: public pre_register + confirm_email + review
│   ├── appointments.py
│   ├── clinical.py             # or keep dental.py + medical.py
│   ├── attachments.py
│   ├── vital_signs.py
│   ├── ocr.py
│   ├── profile_picture.py
│   ├── overview.py
│   └── audit.py
│
├── services/
│   ├── access.py               # unchanged: require_module, scopes
│   ├── audit.py                # log_audit becomes best-effort (B08)
│   ├── registration.py         # NEW: normalise + review + notify (B10)
│   ├── credentials.py          # NEW: random one-time password + reset (B02)
│   ├── notifications.py        # NEW: email templates out of routers
│   ├── patient.py
│   ├── staff.py
│   ├── clinical.py             # optional merge of dental/medical
│   └── ...
│
├── repositories/
│   ├── base.py                 # + snapshot_or_none() replacing route .single() reads
│   └── ...
│
├── schemas/
│   ├── responses/
│   │   ├── envelope.py         # SuccessResponse, MessageResponse, Page[T]
│   │   └── patient.py          # typed out-models per endpoint (B14)
│   └── ...
│
├── config/
│   ├── security.py
│   ├── jwks.py
│   └── settings.py             # pydantic-settings, fail-fast, typed
│
└── testing/                    # NEW: fake repositories + app factory hooks (B04)
    ├── fakes.py
    └── factories.py
```

Directories are added only where they carry code; `api/` is a rename of `routes/` and is optional (the value is the split of `patients.py`, not the name).

## 3. Changes, Mapped to Findings

### 3.1 Make the app constructible for tests (B04)

```python
def create_app(deps: AppDeps | None = None) -> FastAPI: ...
app = create_app()
```

`AppDeps` carries the Supabase client factory, the ML client and the mailer. Routes keep `Depends(get_supabase_for_user)`; tests override it via `app.dependency_overrides`. This is the minimum seam needed for `httpx.ASGITransport` tests — no DI framework, no repository protocol for every class.

### 3.2 One failure path for missing records (B05, B08)

```python
# repositories/base.py
def snapshot_or_none(self, table: str, filters: dict) -> dict | None:
    resp = self.supabase.table(table).select("*").limit(1).execute()
    return resp.data[0] if resp.data else None
```

Routes stop reading tables; services do:

```python
existing = or_404(repo.get_by_id(appointment_id), "Appointment not found")
audit = best_effort(lambda: log_audit(...))   # never changes the response status
```

Result: one read, one 404, and an audit failure that is logged instead of surfacing as 500.

### 3.3 Uniform authorization surface (B09)

Define the gate next to the router, explicitly:

```python
protected_vital_signs_router = APIRouter(
    prefix="/vital-signs",
    dependencies=[Depends(require_staff), Depends(require_module("medical"))],
)
patient_vital_signs_router = APIRouter(   # explicit, documented patient self-service
    prefix="/vital-signs/me",
    dependencies=[Depends(get_current_user)],
)
```

And for attachments, pick a rule and write it down — either "any clinical module" (`require_any_module("medical","dental","appointment")`) or per-endpoint gating based on the owning record.

### 3.4 Credentials (B02)

```python
def issue_initial_password() -> str:
    return secrets.token_urlsafe(12)

# on approval: send a single-use reset link, never the credential
# PATIENT gains must_change_password BOOLEAN DEFAULT TRUE
```

Fallback if the reset flow is out of scope now: random password + "must change on first login" flag + never email the value.

### 3.5 Email boundary (B03, B16, B10)

- `/patients/confirm-email` requires either an authenticated caller or a signed registration token; per-IP `slowapi` limit; `TTLCache` for the cooldown.
- Templates move to `services/notifications.py` with plain functions `approval_email(patient, password)` / `rejection_email(patient, reason)` so copy can be unit-tested.
- Keep `BackgroundTasks` for user-facing paths; the SMTP call stays sync inside a threadpool-bound task.

### 3.6 Typed contracts (B14)

Incremental, highest-value first:

```python
class PatientProfileOut(BaseModel): ...
class Page(BaseModel, Generic[T]): items: list[T]; total: int; page: int; page_size: int

@router.get("/profiles/", response_model=DataResponse[Page[PatientProfileOut]])
```

Then publish `/openapi.json` in CI and generate `frontend/src/api/schema` from it, closing the frontend's manual-sync gap (frontend FINDING-23).

### 3.7 Configuration (B26, B22)

Migrate `Config` to `pydantic-settings` (`BaseSettings`) so every key is typed, listed once, and validated with a readable error; commit `backend/.env.example`; accept a comma-separated `FRONTEND_ORIGINS` for CORS.

### 3.8 Lint and lifecycle (B15, B18, B19)

`ruff` config in `backend/ruff.toml`:

```toml
line-length = 100
[lint]
select = ["E", "F", "I", "B"]
```

Run `ruff check --fix` (10 of 30 findings auto-fix), move `logger =` below the imports in `services/patient.py`, and replace `@app.on_event` with a `lifespan` context manager.

## 4. What Stays Unchanged

Explicitly preserved because it is already correct:

- `config/jwks.py` — local verification, fail-closed on `TokenRejected`, remote fallback only on `JWKSUnavailable`
- `schemas/user.py` canonical roles + `config/security.py` `require_role` / patient-role split
- `utils/service_helpers.py` `ok` / `or_404` / `handle_service_errors` and the PG code map
- `services/auth/user.py` provide/compensate/delete helpers and the saga pattern in `services/patient.py`
- `repositories/base.py` + `utils/supabase_query_builder.py` query style and the `PaginatedResponse` envelope (add typed `data`, do not replace the builder)
- Upload hardening: python-magic allowlist, size caps, `_resolve_path` traversal guard
- `dependencies/audit.py` batch-id correlation
- Stateless API design: tokens in the body, no server session store

## 5. Dependency Direction After the Change

```text
api/*.py            → schemas/*, services/*, dependencies/*
services/*.py       → repositories/*, utils/*, config/*
repositories/*.py   → utils/supabase_query_builder.py
config/*            → settings only
```

Rules to enforce in review:

- `api/` may not call `supabase.table(...)` or `get_supabase_admin()` directly (B06, B05)
- `services/` may call the admin client only through the functions named in the allowlist, and each call site needs a one-line justification comment
- `repositories/` never raises `HTTPException`; it returns `None` / `[]`
- `schemas/` holds no I/O

## 6. Target Verification Model

| Layer | Test type | Example |
|---|---|---|
| `schemas/` | pure unit | `CreatePatientRequest` rejects a blank name, accepts `university_staff` |
| `services/` | unit with fake repositories | `create_patient` rolls back the auth user when the profile insert fails |
| `repositories/` | contract against a disposable schema | `fetch_page` returns `total` and clamps `page_size` |
| `api/` | `httpx.ASGITransport` + `dependency_overrides` | 401 without token, 403 wrong role, 404 missing record, 200 happy path |
| auth flows | integration | login → refresh → logout; JWKS-unavailable fallback |

CI jobs, in order: `ruff check`, `mypy app`, `import app.main`, `pytest`, then the Postman collection against a disposable project.

## 7. Trade-offs Accepted

- **No Clean Architecture ceremony.** No interfaces for repositories, no use-case class per operation. The service layer already holds the rules; adding ports/adapters would triple file count for no testability gain given `dependency_overrides`.
- **No ORM.** PostgREST + explicit repositories stays; RLS is the real boundary and an ORM would hide it.
- **No stateful session.** Keeping tokens client-side means the frontend's storage decision (localStorage) remains the weakest link; moving to httpOnly cookies is a cross-repo decision, tracked in the frontend audit.
- **Incremental typed contracts.** Converting all 72 endpoints at once would be a large, risky diff; convert on touch plus the read endpoints the frontend consumes.

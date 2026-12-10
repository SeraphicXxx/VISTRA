# 01 — Project Overview

## 1. Repository Identification

| Field | Value |
|-------|-------|
| Project | VISTRA — Clinic Management System |
| Backend directory | `../../backend` |
| Entry point | `../../backend/app/main.py` |
| App object | module-level `app = FastAPI(title="VISTRA API", version="5.1.0")` |
| Python | 3.13 (`.venv/Scripts/python.exe`, caches are `cpython-313`) |
| Routers | 16 route modules → 19 `APIRouter` instances → 20 `include_router` mounts (health is mounted twice) → 24 top-level routes, 72 endpoint decorators |
| Code size | 7,416 lines of Python across 84 files in `backend/app` |
| Database | Supabase (cloud) or self-hosted Supabase, switched by `USE_SELFHOSTED_SUPABASE` |

`AGENTS.md` still says version `4.1.0` and "9 routers"; the code is at `5.1.0` with 19 router instances over 16 route modules. That drift is recorded as finding B25.

## 2. Dependency Inventory (`requirements.txt`)

| Dependency | Version | Purpose |
|---|---|---|
| `fastapi` | 0.141.1 | HTTP framework |
| `starlette` | 1.6.0 | ASGI toolkit under FastAPI |
| `uvicorn` | 0.52.1 | ASGI server |
| `pydantic` | 2.13.4 | Request validation / serialization |
| `pydantic-settings` | 2.15.0 | Installed, but settings use `os.getenv` (unused dependency) |
| `supabase` | 2.31.0 | Auth + PostgREST client |
| `postgrest` | 2.31.0 | Query builder (`APIError` used for PG error codes) |
| `storage3`, `supabase-auth`, `supabase-functions`, `realtime` | 2.31.0 | Supabase SDK sub-packages |
| `PyJWT` | 2.13.0 | Local access-token verification |
| `httpx` | 0.28.1 | ML service client |
| `cachetools` | 5.5.0 | `TTLCache` for overview stats |
| `slowapi` | 0.1.9 | Rate limiting (login only) |
| `python-multipart` | 0.0.32 | Multipart uploads |
| `python-magic` / `python-magic-bin` | 0.4.27 / 0.4.14 | Server-side MIME sniffing |
| `python-dotenv` | 1.2.2 | `.env` loading |
| `PyYAML` | 6.0.2 | Postman environment handling |
| `cryptography`, `cffi`, `pynacl`-free stack | — | JWT/ES256 support |
| `ruff` | 0.9.0 | Lint (dev) |
| `mypy` | 1.13.0 | Typecheck (dev) |
| `vistra-document-intelligence` | git `@main` | OCR extraction (optional import) |

**No test dependency is installed** (no `pytest`, `pytest-asyncio`, `httpx.ASGITransport` tests, no `faker`). `tests/` contains only manual scripts.

## 3. Configuration

### `config/settings.py`

Plain class with `os.getenv` at import time, `load_dotenv()`, and `Config.validate()` executed **at import**. Required keys differ per mode:

```
USE_SELFHOSTED_SUPABASE=false →
  SUPABASE_URL, SUPABASE_KEY
USE_SELFHOSTED_SUPABASE=true  →
  SELFHOSTED_SUPABASE_URL, SELFHOSTED_SUPABASE_KEY
```

Other settings: `SUPABASE_PRIVILEGE_KEY` / `SELFHOSTED_PRIVILEGE_KEY` (service role), `IS_PROD`, `LOCAL_FRONTEND_URL`, `PROD_FRONTEND_URL`, `ML_SERVICE_URL` (default `http://127.0.0.1:8001`), `ML_SERVICE_API_KEY`, `GMAIL_ADDRESS`, `GMAIL_APP_PASSWORD`.

`Config.frontend_url()` raises if the URL for the active environment is missing; `Config.validate()` calls it, so a missing frontend URL is a hard startup failure.

### `backend/.env` (names only — never values)

`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_PRIVILEGE_KEY`, `LOCAL_FRONTEND_URL`, `PROD_FRONTEND_URL`, `IS_PROD`, `SELFHOSTED_SUPABASE_URL`, `SELFHOSTED_SUPABASE_KEY`, `SELFHOSTED_PRIVILEGE_KEY`, `USE_SELFHOSTED_SUPABASE`, `GMAIL_ADDRESS`, `GMAIL_APP_PASSWORD`.

`.env` is correctly **ignored by git** (`git check-ignore` → `.gitignore:20`). There is no `.env.example`, and `AGENTS.md` does not document `GMAIL_*` or `ML_SERVICE_*` (finding B26).

### `main.py` middleware and lifecycle

- `CORSMiddleware` with `allow_origins=[Config.frontend_url()]`, credentials on, all methods/headers (one origin only — B23)
- Custom `@app.middleware("http")` that logs `method/path/status/duration_ms`, sets `X-Response-Time`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and HSTS when `IS_PROD`
- `slowapi` limiter attached as `app.state.limiter` with a 429 handler
- **Deprecated** `@app.on_event("startup")` prewarms the JWKS client (B20)

### Mounting

All client routers are v1-only (`/api/v1`). Health is double-mounted:

```
/api/health, /api/v1/health          health
/api/v1/auth                        auth (login limited to 5/minute)
/api/v1/staff                       staff
/api/v1/patients                    patient (protected + public routers)
/api/v1/appointments                appointment
/api/v1/dental                      dental
/api/v1/medical                     medical
/api/v1/overview                    overview
/api/v1/internal                    internal
/api/v1/screening                   screening
/api/v1/attachments, /attachments/patient   attachments (staff + patient)
/api/v1/vital-signs                 vital signs
/api/v1/ocr                         document OCR (staff + public)
/api/v1/email                       email
/api/v1/profile-picture             profile picture
/api/v1/audit                       audit
```

## 4. Directory Tree with Line Counts

```
backend/
├── app/
│   ├── main.py                            97   app wiring, middleware, router mounts
│   ├── clients/
│   │   └── ml_client.py                   45   httpx client → ML service
│   ├── config/
│   │   ├── settings.py                    98   env + mode switch
│   │   ├── security.py                   121   get_current_user, require_role/staff/patient
│   │   └── jwks.py                        87   local ES256 verification + fallback
│   ├── database/
│   │   └── database_client.py             44   supabase, supabase_admin, get_supabase_for_user
│   ├── dependencies/
│   │   └── audit.py                       82   per-request batch_id (auth + public variants)
│   ├── enums/                             ~190 course, department, sex, civil_status, ...
│   ├── repositories/                      ~1100  PostgREST queries + BaseRepository
│   │   ├── base.py                       154   fetch_one/fetch_all/fetch_page, insert_model
│   │   ├── patient_repositories.py       141
│   │   ├── staff_repositories.py          77
│   │   ├── appointment_repositories.py   160
│   │   ├── dental_repositories.py        165
│   │   ├── medical_repositories.py        85
│   │   ├── attachments_repositories.py   127
│   │   ├── vital_signs_repository.py      81
│   │   └── overview_repositories.py        8
│   ├── routes/                            ~1850
│   │   ├── patient.py                    529   ← largest router
│   │   ├── attachments.py                235
│   │   ├── vital_signs.py                139
│   │   ├── profile_picture.py            135
│   │   ├── appointment.py                124
│   │   ├── dental.py                     114
│   │   ├── medical.py                    114
│   │   ├── document_ocr.py                99
│   │   ├── staff.py                       96
│   │   ├── audit.py                       88
│   │   ├── auth.py                        41
│   │   ├── internal.py                    26
│   │   ├── email.py                       25
│   │   ├── overview.py                    18
│   │   ├── health.py                      15
│   │   └── screening.py                   13
│   ├── schemas/                           ~1050
│   │   ├── patient.py                    308
│   │   ├── response_dto/responses.py     195
│   │   ├── dental.py 106, medical.py 61, staff.py 61, vital_signs.py 70
│   │   ├── appointments.py 50, query.py 39, auth.py 28, user.py 66
│   │   ├── user.py                        66   Role, CurrentUser, classification map
│   │   └── ...
│   ├── services/                          ~2200
│   │   ├── patient.py                    535   ← create saga, default password, rollback
│   │   ├── attachments.py                273
│   │   ├── staff.py                      173
│   │   ├── access.py                     154   require_module, patient scope
│   │   ├── audit.py                      150   log_audit, list/history queries
│   │   ├── vital_signs.py                149
│   │   ├── dental.py                     147
│   │   ├── document_ocr_service.py       281
│   │   ├── auth/ user.py 141, login.py 109, staff.py 38, session.py 28
│   │   ├── email.py                       96   Gmail SMTP + HTML template
│   │   └── ...
│   └── utils/
│       ├── service_helpers.py            119   ok/or_404/handle_service_errors
│       ├── supabase_query_builder.py      86   eq/gte/lt/date_day/or_/paginate
│       ├── screening_utils.py             27
│       ├── name_utils.py                  26
│       ├── email_utils.py                 20   @ucc.com add/remove, staff_id_format
│       └── validator/common.py            47
├── tests/                                  225   4 manual scripts, live creds required
│   ├── demo.py 53, model_dump_test.py 89, test_login.py 35, test_signup.py 48
├── versioning plan                              X.0.0 / 0.X.0 / 0.0.X rules
├── OCR_SETUP.md
├── requirements.txt
├── PATIENT_ATTACHMENTS/                         local upload storage (runtime)
└── PROFILE_PICTURES/                            local upload storage (runtime)
```

`app/models/` does **not** exist (AGENTS.md describes it as "EMPTY, do not use" — it is simply absent). `app/schemas/response_dto/responses.py` is spelled correctly (AGENTS.md says `reponses.py`).

## 5. Endpoint Inventory (by router)

| Router | Endpoints | Auth model |
|---|---|---|
| `health` | `GET /` | public |
| `auth` | `POST /login/`, `/refresh/`, `/logout/` | public, public, authenticated |
| `staff` | `GET /`, `POST /`, `GET /{id}/`, `DELETE /{id}/`, `PATCH /{id}/access` | `require_staff` + `require_module("staff")` on mutations |
| `patients` (protected) | list, create, registration-status, profiles, medical/dental tabs + records, medical/family history, summary, `profiles/me`, delete, patch, registrations, review | `require_module("patient")` router-wide; `require_staff` on writes; patient scope on self-reads |
| `patients` (public) | `POST /pre_register`, `POST /confirm-email` | none |
| `appointments` | list, `me`, create, by id, patch, delete | `require_module("appointment")`; staff on writes; patient scope on reads |
| `dental` / `medical` | list, by id, create, patch, delete | `require_staff` + `require_module(...)` |
| `overview` | `GET /stats/` | `require_staff` |
| `internal` | `POST /emergency/clock-out-all` | `require_staff` |
| `screening` | `POST /predict` | authenticated |
| `attachments` (staff) | upload, list by patient, download, delete | `require_staff` + `require_module("medical")` |
| `attachments/patient` | `GET /me`, `GET /download/{id}`, `POST /upload` | authenticated + patient scope |
| `vital-signs` | create, by patient, latest, by id, patch, delete | authenticated + patient scope (no module gate) |
| `ocr` | `POST /extract`, `GET /{id}`, `POST /{id}/review` | staff + `require_module("medical")` |
| `ocr` (public) | `POST /application-form` | none |
| `email` | `POST /send/` | authenticated |
| `profile-picture` | `POST /upload`, `GET /me`, `GET /patient/{id}` | authenticated + patient scope (staff for the last) |
| `audit` | `GET /logs`, `/logs/record/...`, `/logs/batch/...` | authenticated (RLS-scoped) |

## 6. Build & Tooling Reality Check

| Tool | Configured? | Evidence |
|---|---|---|
| `ruff` | Installed, **no config file**; `F821` is now a CI gate | `ruff check app` → **28 errors** (17 E402, 8 F401, 2 F841, 1 F811) after B01 was fixed; `ruff check app --select F821` is clean |
| `mypy` | Installed, no config, not in CI | `.mypy_cache/` present; no `mypy.ini`/`pyproject.toml` |
| `pytest` | **Not installed** | absent from `requirements.txt`, no `pytest.ini`/`conftest.py` |
| CI | Two active jobs | `.github/workflows/postman.yaml` → `guard-service-role` and `lint-undefined-names` (`ruff check app --select F821`); the mypy and API-test steps are still commented out |
| Typecheck gate | none | `app.main` imports cleanly (`24 routes`, version `5.1.0`), but import success does not exercise route bodies — hence B01 slipped through |

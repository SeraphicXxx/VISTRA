# 03 — Detailed Findings

26 findings (B01–B26), each with the implementation as observed, the problem, the consequence, and evidence. Line references were verified against the source at audit time. Two findings are annotated **confirm at runtime** because they depend on behaviour that needs live Supabase credentials.

**Verification tools used:** direct file reads, `ruff 0.9.0` (`ruff check app` → 30 errors), `import app.main` (24 routes, version `5.1.0`), `git check-ignore`, and `.github/workflows/postman.yaml` inspection.

**Status update (2026-12-09):** B01 is **fixed**. A CI gate for `ruff F821` now runs on every push. See the B01 entry and the status note in `04-RISK-ASSESSMENT.md`.

---

## 3.1 Correctness

### B01: `enforce_patient_scope` is used but never imported in the vital-signs router

**Severity:** HIGH · **Category:** Correctness · **Affected:** `backend/app/routes/vital_signs.py`

**Observed:** The router imports `get_patient_scope` only (line 16) but calls `enforce_patient_scope(scope, patient_id)` in two handlers — the patient list route at line 60 and the latest-reading route at line 71.

**Problem:** At call time the name does not exist, so the handler raises `NameError`. `ruff` reports it as `F821 Undefined name 'enforce_patient_scope'` at both lines.

**Consequence:** `GET /api/v1/vital-signs/patient/{patient_id}` and `GET /api/v1/vital-signs/patient/{patient_id}/latest` return 500 for every caller, staff or patient. The frontend `usePatientLatestVitalSignsQuery` path therefore cannot work. Because the module imports cleanly, neither `import app.main` nor a build check catches this — only a lint rule (`F821`) or a request to the endpoint does.

**Recommended:** Import `enforce_patient_scope` from `app.services.access` and add a smoke request per route to CI.

**Priority:** HIGH · **Complexity:** LOW

**Status: FIXED (2026-12-09).**

- `backend/app/routes/vital_signs.py:16` now reads `from app.services.access import enforce_patient_scope, get_patient_scope`.
- Verified: `ruff check app --select F821` → `All checks passed!`. Both handlers were called with a mismatched `scope` and now raise HTTP 403 instead of `NameError`.
- Guard added: a new CI job `lint-undefined-names` in `.github/workflows/postman.yaml` runs `ruff check app --select F821` (ruff pinned to `0.9.0`, no `continue-on-error`). Any future undefined name fails the push.
- Still open: no request in the Postman collection hits the two routes yet (roadmap Task 1.1), so a successful 200 read is not covered by an automated test.

---

### B02: Default patient password is derived from the surname and patient ID, then emailed in plaintext

**Severity:** HIGH · **Category:** Security · **Affected:** `backend/app/services/patient.py`, `backend/app/routes/patient.py`

**Observed:** `default_password(patient_id, last_name)` (line 41) returns `f"{last_name}{last_four_digits}"` — documented example: patient `20230847-S`, surname `Chua` → `chua0847`. `_generate_default_password` (line 53) uses it whenever the request supplies no password, which is the normal self-registration path. On approval, `_approved_password` reads the surname and `_notify_registration_review` emails the value verbatim:

```
Sign in to the VISTRA patient portal with:
ID number: {patient_id}
Password: {password}
```

**Problem:** Student IDs follow a visible pattern (`YYYYNNNN-[SFA]`) and are known to classmates; surnames are often known too. The password is therefore derivable for a large share of accounts, and it is never rotated because nothing forces a change after first login.

**Consequence:** Account takeover of any self-registered patient whose ID and surname are known, granting access to that patient's medical/dental records (the RLS boundary is that account).

**Recommended:** Generate a random one-time secret (`secrets.token_urlsafe`), store it only as a Supabase Auth password, mark the account as "must change password", and send a single-use reset link instead of the credential itself.

**Priority:** HIGH · **Complexity:** MEDIUM (touches registration, approval email, and patient login UX)

---

### B03: Unauthenticated email endpoint sends arbitrary mail with only an in-process cooldown

**Severity:** HIGH · **Category:** Security · **Affected:** `backend/app/routes/patient.py`

**Observed:** `public_patient_router.post("/confirm-email")` (handler at line 510) takes `email: str = Form(...)` and calls `send_email_service(...)`. Throttling is a module-level dict `_email_cooldowns: dict[str, float] = {}` (line 506) keyed by the recipient with a 60 s window. There is no authentication, no captcha, and no rate limit decorator.

**Problem:** Three separate issues:
1. Anyone can make the clinic's Gmail account send arbitrary-volume mail to arbitrary recipients (a spam/phishing relay branded "VISTRA Clinic").
2. The cooldown is per recipient, so N distinct addresses bypass it entirely.
3. The dict grows without bound and is per worker process, so it neither throttles horizontally nor frees memory.

Plus `_notify_registration_review` sends synchronous SMTP from a background task, and `POST /patients/pre_register` (public) triggers the same SMTP stack.

**Consequence:** Sender reputation damage and blocklisting of the clinic's Gmail account, which would also break approval notifications. Unbounded dict growth on a public endpoint is a slow memory leak.

**Recommended:** Authenticate the endpoint (or delete it and confirm email during registration), require a registration token tied to the email, apply `slowapi` per-IP limits, and replace the dict with a `TTLCache`.

**Priority:** HIGH · **Complexity:** LOW

---

### B04: No automated tests, and the CI jobs that would run them are commented out

**Severity:** HIGH · **Category:** Testing · **Affected:** `backend/tests/`, `.github/workflows/postman.yaml`

**Observed:**
- `backend/tests/` contains 4 scripts (`demo.py`, `model_dump_test.py`, `test_login.py`, `test_signup.py`, 225 lines total) that call a **live** Supabase project with hardcoded credentials and contain no assertions.
- `requirements.txt` has no test dependency; there is no `pytest.ini`, `conftest.py`, or `tests/test_*.py` using pytest fixtures.
- At audit time `.github/workflows/postman.yaml` had exactly one active job, `guard-service-role`. A second job, `lint-undefined-names`, now runs `ruff check app --select F821`. The `automated-api-tests` job (install deps, `ruff check`, `mypy`, start uvicorn, run Postman collections) is entirely commented out.

**Problem:** Nothing executes the 72 endpoint bodies in CI. The only automated check is a grep for `supabase_admin`.

**Consequence:** B01 shipped despite `ruff` detecting it in one command; regressions in auth scopes or cascade deletes cannot be caught before deployment; refactoring has no safety net.

**Recommended:** Add `pytest` + `pytest-asyncio` + `httpx.ASGITransport` with the Supabase client overridden by a fake repository layer; add one happy-path and one authz-denial test per router; re-enable a CI job that at minimum runs `ruff check --select F821,E9` and `python -c "import app.main"`.

**Partial fix (2026-12-09):** the F821 half of that recommendation is live. A CI job `lint-undefined-names` in `.github/workflows/postman.yaml` runs `ruff check app --select F821` and fails the build on any undefined name. Endpoint bodies are still not executed in CI, so B04 stays open.

**Priority:** HIGH · **Complexity:** MEDIUM

---

## 3.2 Reliability and Error Handling

### B05: Route-level `.single()` pre-reads turn "not found" into 500

**Severity:** MEDIUM · **Category:** Reliability · **Affected:** `routes/staff.py`, `routes/patient.py`, `routes/appointment.py`, `routes/dental.py`, `routes/medical.py`, `routes/vital_signs.py`, `routes/attachments.py` · **confirm at runtime**

**Observed:** Update/delete handlers snapshot the old row *before* calling the service, using `.single()`:

```python
old = supabase.table("APPOINTMENT").select("*").eq("id", appointment_id).single().execute()
```

Examples: `routes/staff.py` (delete staff, update access), `routes/patient.py` lines 236 and 251 (delete/update patient), `routes/appointment.py` (patch, delete), `routes/dental.py` (delete, patch), `routes/medical.py` (delete, patch), `routes/vital_signs.py` (patch, delete), `routes/attachments.py` (delete).

**Problem:** postgrest-py's `.single()` requests `application/vnd.pgrst.object+json`; when zero rows match, PostgREST answers `406` and the SDK raises `APIError`. That call sits in the route, **outside** `handle_service_errors`, so the exception escapes as an unhandled 500 — the service's `or_404(...)` never runs.

**Consequence:** Repeated delete / stale-id update returns 500 instead of 404, which is exactly what the Postman "deleted-check" and "not found" assertions expect. It also forces a second read: the route reads the row, then the service reads it again to produce its own 404.

**Recommended:** Move the snapshot into the service/repository (`get_by_id` returning `None` → `or_404`), or wrap the pre-read in `try/except APIError` and map `PGRST116`/406 to 404. One read, one 404 path.

**Priority:** MEDIUM · **Complexity:** MEDIUM

---

### B06: Service-role client reaches beyond its documented allowlist

**Severity:** MEDIUM · **Category:** Security / Architecture · **Affected:** `routes/patient.py`, `services/patient.py`, `.github/workflows/postman.yaml`

**Observed:** `services/auth/user.py` defines an allowlist of admin operations (auth provisioning/deletion, session revocation, presence writes) and states that direct `supabase_admin` imports outside `database_client.py`/`user.py` fail CI. The CI grep excludes `backend/app/services/patient.py` by name, and:

- `services/patient.py` line 17 imports `supabase_admin` directly and passes it into `_create_personal_records_from_request` (medical history, family history, results) and `_create_vital_signs_from_request`.
- `routes/patient.py` calls `get_supabase_admin()` at line 333 (`list_registrations`, doing `select("*, PATIENT_PROFILE(*), MEDICAL_HISTORY(*), FAMILY_MEDICAL_HISTORY(*), RESULTS(*), VITAL_SIGNS(*)")`) and at line 457 (`review_registration`, updating `registration_status`/`approved_at`/`rejection_reason`).

**Problem:** These are data-plane reads and writes over patient tables that bypass RLS entirely, and they are not on the allowlist. The guard is filename-based, so it cannot express "this file may provision auth users but must not read patient rows as service role".

**Consequence:** A bug in the surrounding authorization (or a future route) that reaches these code paths exposes all patients' registration data regardless of RLS. The documented invariant no longer describes the system.

**Recommended:** Either widen the allowlist documentation to include "pre-registration review" with an explicit RLS-policy rationale, or perform registration review with the caller's client and add the required staff policies. Replace the grep with a narrow allowlist of *functions* (e.g. `get_supabase_admin()` call sites).

**Priority:** MEDIUM · **Complexity:** MEDIUM

---

### B07: Audit `changed_by` holds a business ID while audit RLS is documented against `auth.uid()`

**Severity:** MEDIUM · **Category:** Security / Audit · **Affected:** `services/audit.py`, `routes/audit.py` · **confirm against migration**

**Observed:** `resolve_actor_id` returns `STAFF.staff_id` (e.g. `STF-001`) or `PATIENT.patient_id` (e.g. `19630555-F`), falling back to the auth UUID, and `log_audit` writes that into `changed_by`. Meanwhile `routes/audit.py` states the opposite contract in its module docstring and in every handler docstring: "RLS on `audit_logs` ensures authenticated users only see rows where `changed_by = auth.uid()`".

**Problem:** The two statements cannot both hold. If the policy compares to `auth.uid()`, no row ever matches (business IDs are not UUIDs) and every user's audit view is empty. If the policy compares against the business ID, it cannot use `auth.uid()` and needs a join to `STAFF`/`PATIENT`.

**Consequence:** Either silently empty audit history for staff/patients, or an audit table that is unreadable through the API while still being written. Compliance/debugging value of the audit trail is lost either way.

**Recommended:** Decide one identity for `changed_by` (recommendation: store the auth UUID in `changed_by` and denormalise the display ID into `changed_by_label`), then align the policy, the docs and `resolve_actor_id`. Add an integration test asserting a user can read the row they wrote.

**Priority:** MEDIUM · **Complexity:** MEDIUM

---

### B08: A failed audit write converts a committed mutation into a 500

**Severity:** MEDIUM · **Category:** Reliability · **Affected:** `services/audit.py`, all mutating route handlers

**Observed:** Every mutating handler follows the same shape (e.g. `routes/patient.py:252-264`):

```python
result = update_patient_profile_service(...)   # commits
actor_id = resolve_actor_id(supabase, current_user)
log_audit(...)                                  # plain INSERT, no try/except
return result
```

`log_audit` (`services/audit.py:71-88`) performs an unguarded `.insert().execute()`.

**Problem:** The mutation has already committed when the audit insert runs. If the insert fails (RLS denial, constraint, transient error), the client receives 500 and will typically retry — but the data change is already applied. The audit row is lost with no compensating action.

**Consequence:** Double-applied mutations on retry, an incomplete audit trail, and "the save failed" messages for writes that actually succeeded.

**Recommended:** Treat audit as best-effort and colocated: wrap `log_audit` in try/except that logs and continues, or move the write into the same transaction via an RPC. Never let audit failure change the mutation's HTTP status.

**Priority:** MEDIUM · **Complexity:** LOW

---

## 3.3 Authorization

### B09: Module gates are inconsistent — attachments require only `medical`, vital signs require none

**Severity:** MEDIUM · **Category:** Authorization · **Affected:** `routes/attachments.py`, `routes/vital_signs.py`, `routes/document_ocr.py`

**Observed:**

| Router | Gate |
|---|---|
| staff, patient, appointment, dental, medical | per-domain `require_module(...)` |
| `attachments` (staff) | `require_staff` + `require_module("medical")` (line 29) |
| `ocr` (staff) | `require_staff` + `require_module("medical")` (line 29) |
| `vital-signs` | **none** — only `get_patient_scope` / authenticated |
| `email` | authenticated only |
| `audit` | authenticated only |

**Problem:** Attachments belong to appointments, dental and medical visits alike, yet the whole staff surface is gated on the medical flag. Conversely, vitals (clinical data entered by staff) can be created, updated and deleted by any authenticated staff member regardless of permissions, and the create route has no `require_staff`, so patients can also create their own vitals.

**Consequence:** A dental-only staff account can read every attachment; a staff account with no clinical modules can still write vitals and send mail. Permissions therefore do not mean what the `STAFF_PERMISSIONS` UI implies.

**Recommended:** Derive the attachment gate from the attachment's owning context (or require any one clinical module), gate `vital-signs` writes on `require_module("medical")`, and decide explicitly whether patients may create their own vitals (if yes, document it; if no, add `require_staff`).

**Priority:** MEDIUM · **Complexity:** LOW

---

### B10: Registration business logic and email copy live in the router

**Severity:** MEDIUM · **Category:** Architecture · **Affected:** `routes/patient.py`

**Observed:** `register_patient` (line 273) performs all of this inside the HTTP handler:

- JSON parse of a multipart `data` field
- forced `registration_status = "pending"`, `created_by = None`
- full name assembly from `first_name`/`middle_name`/`last_name`
- default `classification`
- `year` → `school_year` remapping
- flattening a nested `medical_history` dict into top-level fields
- reading the application form and an arbitrary list of result attachments into memory
- constructing `CreatePatientRequest` and converting any exception to 422

`_notify_registration_review` (same file) builds the approval/rejection subject lines and full email bodies, and `_approved_password` reads `PATIENT_PROFILE.last_name` for the credential.

**Problem:** The layer boundary that the rest of the codebase follows (routes → services → repositories) is broken here: payload normalisation, credential derivation and messaging are business rules, not transport. `routes/patient.py` is 529 lines, the largest module in `app/`.

**Consequence:** Untestable without HTTP; the same normalisation cannot be reused by an admin-created patient (`POST /patients/` takes a strict `CreatePatientRequest` and rejects the looser frontend payload the public path accepts); email changes require touching a router.

**Recommended:** Extract `services/registration.py` with `normalize_pre_registration(payload)`, `review_registration()` and `notify_review_outcome()`, leaving the router to parse the multipart body and delegate.

**Priority:** MEDIUM · **Complexity:** MEDIUM

---

## 3.4 Input Handling

### B11: Public upload endpoints read unbounded request bodies into memory

**Severity:** MEDIUM · **Category:** Reliability / DoS · **Affected:** `routes/document_ocr.py`, `routes/patient.py`

**Observed:** The protected OCR extract route reads an explicit cap (`10 * 1024 * 1024 + 1`). The **public** OCR route (`extract_application_form_route`, tagged "Public OCR router for self-registration (no auth)") calls `content = await file.read()` with no limit and forwards the bytes to the OCR pipeline. `register_patient` (public) likewise reads every `application_form` and `result_attachments` file fully with `await fa.read()`, with no count limit on `result_attachments`.

**Problem:** Two unauthenticated endpoints accept body sizes bounded only by the ASGI server's limits, then hold the bytes in memory and hand them to a CPU-heavy extractor.

**Consequence:** A handful of concurrent large uploads can exhaust worker memory or stall the OCR library; disk growth in `PATIENT_ATTACHMENTS/` for pre-registrations that are never reviewed.

**Recommended:** Read with a cap (`MAX + 1`), reject 413 on overflow (as attachments already do), cap `result_attachments` count, and rate-limit both endpoints.

**Priority:** MEDIUM · **Complexity:** LOW

---

### B12: PostgREST filter strings are built by interpolating user search input

**Severity:** MEDIUM · **Category:** Security / Data access · **Affected:** `utils/supabase_query_builder.py`, `repositories/patient_repositories.py`, `repositories/base.py`, `repositories/dental_repositories.py`, `repositories/medical_repositories.py`

**Observed:** `SupabaseQueryBuilder.or_` joins raw strings and passes them to `.or_()`. Callers interpolate the search term directly:

```python
like = f"%{filters.search}%"
query.or_(f"patient_id.ilike.{like},first_name.ilike.{like},last_name.ilike.{like}")
```

(`patient_repositories.get_profiles`, `base.fetch_visit_tab`, `dental_repositories.get_patient_dental_tab`, `medical_repositories.get_patient_medical_tab`).

**Problem:** `or_()` accepts a PostgREST filter *expression*, where `,` separates clauses and `.` separates column/operator/value. A search value containing `,` or `.` injects additional filter terms; reserved characters can also make the request fail with a 400 rather than returning results.

**Consequence:** Filter manipulation (bounded by RLS to rows the caller may already select) and broken search for legitimate inputs such as "Doe, John". Today the blast radius is small; it becomes significant if a view or policy ever widens.

**Recommended:** Escape/strip `,()"` and `.` sequences from search terms (or use `.ilike()` per column without `or_()` composition), and add a unit test for comma-containing names.

**Priority:** MEDIUM · **Complexity:** LOW

---

### B13: `GET /patients/` accepts unbounded `page_size`

**Severity:** MEDIUM · **Category:** Reliability · **Affected:** `routes/patient.py`

**Observed:** `get_patients(page: int = 1, page_size: int = 10, ...)` takes raw ints. Other list endpoints take validated filters inheriting `PaginationParams` (`schemas/query.py`), which enforces `page >= 1` and `1 <= page_size <= 100`.

**Problem:** `page_size=100000` (or `0`, or a negative `page`) is passed straight into `SupabaseQueryBuilder.paginate`, producing a query PostgREST will either truncate or reject.

**Consequence:** Inconsistent behaviour between list endpoints, a cheap way to force large payloads, and client-visible 500s on bad input instead of 422.

**Recommended:** Use `filters: PaginationParams = Depends()` (or a dedicated `FilterPatientList`) on this route.

**Priority:** MEDIUM · **Complexity:** LOW

---

## 3.5 API Contracts and Types

### B14: Most responses are `data: Any`, so the OpenAPI spec is not a usable contract

**Severity:** MEDIUM · **Category:** API design · **Affected:** `schemas/response_dto/responses.py` + nearly all routers

**Observed:** `DataResponse`, `Response`, `PatientRecordResponse`, `OverviewStatsResponse` and `CreateResponse` all declare `data: Any = None`. The routers that annotate `response_model=DataResponse` include patients, staff, appointments, dental, medical, vital signs, attachments, OCR, audit and email. Typed record models exist (`StaffRecord`, `AppointmentRecord`, `DentalVisitRecord`, `MedicalVisitRecord`, `VitalSignsRecord`) but are used only by a minority of endpoints.

**Problem:** The generated OpenAPI document cannot describe payload fields, so:
- the frontend hand-writes its interfaces (`frontend/src/api/schema/*.ts`) and must stay in sync manually — the frontend audit's FINDING-23;
- wrong field names/types are only discovered at runtime;
- validation and serialisation are not enforced on the way out.

**Consequence:** No reliable generated client or type contract, which is the root cause of the frontend's manual-sync risk.

**Recommended:** Introduce typed envelopes (`DataResponse[PatientProfileOut]`) per endpoint, starting with the read endpoints the frontend consumes, and export the OpenAPI document to generate frontend types.

**Priority:** MEDIUM · **Complexity:** MEDIUM (incremental per router)

---

### B15: `services/patient.py` violates import ordering and carries unused helpers

**Severity:** LOW · **Category:** Maintainability · **Affected:** `services/patient.py`, `schemas/` , `dependencies/audit.py`

**Observed:** `ruff` reports **17 × E402** in `services/patient.py` — `logger = logging.getLogger(__name__)` (line 8) precedes the remaining imports, so everything after it is "module level import not at top of file". Eight unused imports are reported across the package, e.g. `routes/patient.py` `json` (also F811, B19), `routes/attachments.py` `enforce_patient_scope`, `routes/audit.py` `require_staff`, `dependencies/audit.py` `Client` and `get_supabase_for_user`, `services/audit.py` `List`, `services/patient.py` `CreateVitalSignsRequest`, `routes/profile_picture.py` `handle_service_errors`.

**Problem:** Cosmetic in isolation, but the E402 block hides real import-order bugs and makes the module's dependency list hard to scan; the unused `Client`/`get_supabase_for_user` imports in `dependencies/audit.py` suggest a refactor that was not finished.

**Recommended:** Run `ruff check --fix` (10 of the 30 findings are auto-fixable), then add a minimal `ruff` config with `E,F` selected to CI.

**Priority:** LOW · **Complexity:** LOW

---

### B16: Only `/auth/login/` is rate-limited

**Severity:** MEDIUM · **Category:** Security · **Affected:** `routes/auth.py`, `routes/patient.py`, `routes/document_ocr.py`, `routes/email.py`

**Observed:** `slowapi` is applied to exactly one endpoint: `@limiter.limit("5/minute")` on `POST /auth/login/`. `/auth/refresh/`, `/patients/pre_register`, `/patients/confirm-email`, `/ocr/application-form`, `/ocr/extract` and `/email/send/` have no limiter.

**Problem:** The expensive or abusable endpoints — auth-user creation, SMTP sends, OCR extraction — are unthrottled, while the one that already requires valid credentials is throttled.

**Consequence:** Registration and OCR are cheap denial-of-service targets; the email endpoint is a spam amplifier (B03).

**Recommended:** Per-IP limits on registration/OCR/email, and a per-account limit on refresh. slowapi is already installed and wired in `main.py`.

**Priority:** MEDIUM · **Complexity:** LOW

---

### B17: Dead repository methods, and a table name in the wrong case

**Severity:** LOW · **Category:** Maintainability · **Affected:** `repositories/attachments_repositories.py`, `services/patient.py`

**Observed:** No callers exist for `AttachmentRepository.file_exists`, `get_by_medical_visit` or `get_by_appointment`, nor for `services/patient.create_personal_records` (line 526). `get_by_medical_visit` is also the only place that queries the lowercase name:

```python
self.supabase.table("patient_attachments")   # line 81
```

while every other call uses `"PATIENT_ATTACHMENTS"`. The same file returns `list[dict]` from one method and `Optional[dict]` from another with no consistency in empty-result semantics.

**Problem:** Two spellings of one table in one repository is a latent runtime error (PostgREST resolves identifiers case-sensitively for quoted names) and an invitation to use the wrong one. Unused methods imply functionality that does not exist.

**Recommended:** Delete the unused methods; if they are meant to be used, standardise on `"PATIENT_ATTACHMENTS"`.

**Priority:** LOW · **Complexity:** LOW

---

### B18: Leftover locals and a redundant re-import

**Severity:** LOW · **Category:** Maintainability · **Affected:** `services/attachments.py`, `services/patient.py`, `routes/patient.py`

**Observed:** `ruff` F841 at `services/attachments.py:248` (`attachment = or_404(...)`, value unused — `or_404` is used only for its raise) and `services/patient.py:178` (`except Exception as e` with `e` unused, then a bare `raise`). `routes/patient.py:281` re-imports `json` inside `register_patient` while it is already imported at line 1 (F811).

**Problem:** Each is a small signal that the code was edited without a lint pass; the inner `import json` also shadows the module import, which is why the outer import shows as unused.

**Recommended:** Covered by the B15 lint pass.

**Priority:** LOW · **Complexity:** LOW

---

## 3.6 Architecture and Lifecycle

### B19: Deprecated startup event

**Severity:** LOW · **Category:** Architecture · **Affected:** `main.py`

**Observed:** `@app.on_event("startup")` (line 63) prewarms the JWKS client.

**Problem:** `on_event` is deprecated in favour of the lifespan context in current FastAPI/Starlette; `starlette` is pinned at `1.6.0` here.

**Consequence:** Future framework upgrades will start warning and eventual removal breaks the prewarm (which only costs latency, not correctness).

**Recommended:** Move the prewarm into `FastAPI(lifespan=...)`.

**Priority:** LOW · **Complexity:** LOW

---

### B20: Process-global overview cache keyed by a constant

**Severity:** LOW · **Category:** Performance · **Affected:** `services/overview.py`

**Observed:** `_overview_cache: TTLCache = TTLCache(maxsize=128, ttl=60)` (line 8), keyed by the literal `"overview_stats"` (line 14). The cache never varies by caller, and it is per worker process.

**Problem:** Correct today only because `clinic_overview_stats` is clinic-wide. Any future per-role or per-course statistic would be served from another user's cache entry. Multi-worker deployments give N different 60 s windows.

**Consequence:** Latent cross-tenant leak if the stat ever becomes scoped; statistic staleness differs per worker.

**Recommended:** Key by the scoping inputs explicitly (`(scope_role,)`), or document the invariant next to the cache and assert the payload has no user-specific fields.

**Priority:** LOW · **Complexity:** LOW

---

### B21: `FilterMedical` is an alias of `FilterDental`

**Severity:** LOW · **Category:** Type safety · **Affected:** `schemas/query.py`

**Observed:** `FilterMedical = FilterDental` (line 44) with a comment explaining the intent. `FilterAppointment` adds `patient_id` and `order_by`, but no repository implements `order_by`.

**Problem:** Aliasing means FastAPI documents medical filters with the dental class name, and future divergence requires touching every import. `order_by` is accepted and silently ignored.

**Consequence:** Confusing OpenAPI output and a filter parameter that does nothing.

**Recommended:** Declare a real subclass (even if empty) and remove or implement `order_by`.

**Priority:** LOW · **Complexity:** LOW

---

### B22: CORS allows exactly one origin

**Severity:** LOW · **Category:** Configuration · **Affected:** `main.py`

**Observed:** `allow_origins=[Config.frontend_url()]` (line 31), resolving to `PROD_FRONTEND_URL` when `IS_PROD` else `LOCAL_FRONTEND_URL`.

**Problem:** Staging, Vercel preview deployments and the Expo web target cannot be added without changing env values; a typo in the URL surfaces as browser-side CORS failures rather than a clear server error.

**Recommended:** Accept a comma-separated list from env and document the expected origins.

**Priority:** LOW · **Complexity:** LOW

---

### B23: Profile-picture responses set a wildcard `Access-Control-Allow-Origin`

**Severity:** LOW · **Category:** Configuration · **Affected:** `routes/profile_picture.py`

**Observed:** All three branches return `FileResponse` with `"Access-Control-Allow-Origin": "*"` and `Cross-Origin-Resource-Policy: cross-origin`, in addition to `Cache-Control: no-cache`.

**Problem:** This contradicts the app-level CORS policy (single origin) and opts out of the module-level security headers' intent. The endpoints are still auth-gated, so the exposure is limited to browsers that already hold a valid token, but the header communicates "any origin may read this".

**Recommended:** Drop the per-response CORS header and let `CORSMiddleware` decide; keep `Cross-Origin-Resource-Policy` only if a documented consumer needs it.

**Priority:** LOW · **Complexity:** LOW

---

### B24: Hardcoded credentials in `tests/test_login.py`

**Severity:** LOW · **Category:** Security hygiene · **Affected:** `tests/test_login.py`

**Observed:** The script contains a literal account email and password (`email = "20249573-S@UCC.com"`, `password = "TestPassword123!"`) and signs in against the live project using `SUPABASE_KEY`.

**Problem:** Committed credentials — even test ones — establish a pattern of real secrets in the repository and can be valid in a shared Supabase project.

**Consequence:** If that account exists in any environment, it is a known-credential entry point; a new developer may reuse the pattern with a real account.

**Recommended:** Read from environment variables, and rotate/remove the account if it exists.

**Priority:** LOW · **Complexity:** LOW

---

## 3.7 Documentation and Environment

### B25: `AGENTS.md` no longer matches the backend

**Severity:** LOW · **Category:** Documentation · **Affected:** `AGENTS.md`, `docs/`

**Observed drift:**

| AGENTS.md says | Actual |
|---|---|
| version `4.1.0` | `5.1.0` (`main.py`) |
| registers 9 routers | 19 `APIRouter` instances over 16 route modules, 20 mounts, 72 endpoint decorators |
| `schemas/response_dto/reponses.py` (typo) | `schemas/response_dto/responses.py` |
| `app/models/` exists and is empty | the directory does not exist |
| "Known bug: `schemas/patient.py` references `confirm_birthday`/`confirm_age` but does not import them" | **fixed** — imported at `schemas/patient.py:11`, used at lines 168/228 |
| routes dual-mounted (legacy unversioned + v1) | legacy mounts removed in 5.0.0; v1-only except health |
| `backend/tests/` manual scripts | still true — 4 scripts, but `AGENTS.md` calls them "manual debug scripts", correct |

**Problem:** New contributors (and agents) are pointed at a file that describes a different version of the service; the "known bug" entry sends them to fix something already fixed.

**Recommended:** Update the version, router count, file path, remove the stale known-bug entry, and note the v1-only mounts.

**Priority:** LOW · **Complexity:** LOW

---

### B26: No `.env.example`, and several env vars are undocumented

**Severity:** LOW · **Category:** Developer experience · **Affected:** `backend/`, `AGENTS.md`

**Observed:** `.env` is correctly gitignored, but there is no `.env.example`. `AGENTS.md` lists `SUPABASE_*`, `LOCAL_FRONTEND_URL`, `PROD_FRONTEND_URL`, `IS_PROD` and the self-hosted pair, but not `GMAIL_ADDRESS`, `GMAIL_APP_PASSWORD`, `ML_SERVICE_URL`, `ML_SERVICE_API_KEY`, `PROFILE_PICTURE_ROOT`-related paths, or that `Config.validate()` runs at import and will abort startup.

**Problem:** A fresh clone fails at import with `Missing required environment variables` and no template to fill; email and ML features fail later at request time with a 500.

**Recommended:** Commit `backend/.env.example` with placeholder values for every key read by `settings.py`.

**Priority:** LOW · **Complexity:** LOW

---

## 3.8 Strengths (verified)

| # | Strength | Evidence |
|---|---|---|
| S1 | Fail-closed local JWT verification with a bounded fallback | `config/jwks.py` — `TokenRejected` never retries remotely; only `JWKSUnavailable` falls back; ES256 + audience + issuer + 30 s leeway; key cache keyed by URL under a lock |
| S2 | Presence deliberately excluded from authorization | `config/security.py` `require_role` docstring, `services/auth/login.py` `mark_staff_on_duty`, `services/auth/session.py` — none of `is_active`/`on_duty` appear in a gate |
| S3 | Consistent PG-error → HTTP translation | `utils/service_helpers.py` `_PG_ERROR_MAP` (23503→409, 23505→422), `ValueError`→422, unexpected→500 with a generic detail (no stack leakage) |
| S4 | Compensating rollbacks around auth + DB sagas | `services/auth/user.py` `provision_auth_or_raise` / `compensate_auth_user` / `delete_auth_or_500`; `services/patient.py` `create_patient` deletes the cascade and the auth user on failure |
| S5 | Upload hardening | `services/attachments.py` — python-magic MIME sniff, per-category allowlist, 10 MB cap, `413`/`415`; `repositories/attachments_repositories.py` `_resolve_path` rejects absolute paths, `..`, and anything outside the root |
| S6 | Canonical role model with graceful degradation of legacy roles | `schemas/user.py` (`Role`, `PATIENT_ROLES`, `CLASSIFICATION_ROLE_MAP`), `_current_user_from_claims` coerces unknown roles to `None` instead of 500-ing a `Literal` |
| S7 | Per-request audit correlation and a read-only audit surface with bounded pagination | `dependencies/audit.py` (`batch_id` on `request.state`, public variant with `changed_by=None`), `routes/audit.py` (`limit` 1–200, `offset >= 0`) |

---

## Scoring Summary

| Category | Score | Evidence |
|---|---|---|
| Project organization | 3 | Clear layers; dead code, E402 block, lint debt |
| Layering discipline | 3 | Strong elsewhere, broken in `routes/patient.py` (B10) |
| Correctness | 2 | B01 breaks two endpoints; B05 turns 404s into 500s |
| Authentication | 4 | JWKS verification, canonical roles, correct fallback |
| Authorization | 3 | Good primitives; uneven module gates (B09) |
| Data access | 4 | Consistent repositories and pagination envelope |
| Error handling | 3 | Good mapping in services; route pre-reads and audit writes escape it |
| API contracts | 2 | `data: Any` dominates (B14) |
| Type safety | 2 | No mypy config, 30 ruff findings |
| Performance | 3 | 2 permission/scope lookups per request, blocking SMTP |
| Security | 2 | Default passwords (B02), open email relay (B03), admin overreach (B06) |
| Testing | 1 | 4 manual scripts, CI test job commented out (B04) |
| Maintainability | 3 | Well commented; drift in `AGENTS.md` (B25) |

**Overall: 2.7/5** (mean of the 13 scores).

# 04 — Risk Assessment

This document re-groups the 26 findings from `03-DETAILED-FINDINGS.md` by severity. Every ID below exists in `03`; every finding in `03` appears below exactly once. Severity is assigned once, in this file, and mirrored in `03`'s heading for each finding.

## Severity Definitions

| Severity | Definition |
|---|---|
| **CRITICAL** | Active compromise of the whole system or unrecoverable data loss, reachable by an unauthenticated caller |
| **HIGH** | Broken core functionality, exploitable credential/authorization weakness, or total absence of regression safety |
| **MEDIUM** | Incorrect behaviour in edge paths, bypass of an intended control, or a contract that blocks safe change |
| **LOW** | Consistency, hygiene, configuration flexibility and documentation drift |

---

## CRITICAL Findings

**None.** No finding permits an unauthenticated caller to read or modify patient data beyond what the API intentionally exposes: RLS remains the data boundary, and the admin client is reached only from authenticated, role-gated routes.

The two closest candidates were considered and downgraded with reasons:

- **B02 (predictable default password)** — the credential is derivable from public information, but exploitation requires knowing the patient ID and surname and still authenticates through Supabase Auth; it is not an unauthenticated bypass. **HIGH.**
- **B06 (service-role data access)** — bypasses RLS, but the call sites are behind `require_staff` + `require_module("patient")`. **MEDIUM.**

---

## HIGH Findings (4)

Severity here is the severity **as found**. One finding, B01, is now fixed; the counts below keep its original severity so they still match `03`. See the status note at the end of the section.

### B01 — Vital-signs endpoints raise `NameError` (both patient read routes return 500) — **FIXED**

**ID:** B01 · **Category:** Correctness · **Affected:** `routes/vital_signs.py`
**Problem:** `enforce_patient_scope` is called at lines 60 and 71 but only `get_patient_scope` is imported (line 16).
**Impact:** `GET /api/v1/vital-signs/patient/{id}` and `/latest` are always 500 for every caller. The patient portal's latest-vitals panel cannot load. This is a live functional outage for a documented feature.
**Evidence:** `ruff check app` → `F821 Undefined name 'enforce_patient_scope'` ×2 at those lines. `import app.main` succeeds, so only lint or a real request catches it.
**Confirm at runtime?** No — the `NameError` is guaranteed once the handler executes.
**Priority:** HIGH · **Complexity:** LOW
**Status:** **FIXED (2026-12-09).** `routes/vital_signs.py:16` imports `enforce_patient_scope`; `ruff check app --select F821` is clean; both handlers return 403 on a scope mismatch instead of raising `NameError`.
**Residual risk:** no automated request covers a successful 200 read of either route (roadmap Task 1.1). B04 remains open, so regressions in route bodies are still not caught beyond the F821 gate.

### B01 status note — new CI gate

A CI job `lint-undefined-names` in `.github/workflows/postman.yaml` now runs `ruff check app --select F821` on every push, with ruff pinned to `0.9.0` and no `continue-on-error`. This class of defect (undefined name in a handler) can no longer reach `main` unnoticed. It does not replace B04: endpoint bodies are still not executed in CI.

### B02 — Patient default password is surname + last 4 digits of the patient ID

**ID:** B02 · **Category:** Security · **Affected:** `services/patient.py:41`, `routes/patient.py` (`_approved_password`, `_notify_registration_review`)
**Problem:** The generated credential is deterministic from semi-public data and is emailed in plaintext with no forced rotation.
**Impact:** Account takeover for any self-registered patient whose student ID and surname are known, exposing that patient's medical/dental records and profile.
**Evidence:** `default_password` docstring example `20230847-S` + `Chua` → `chua0847`; approval email body includes `Password: {password}`.
**Priority:** HIGH · **Complexity:** MEDIUM

### B03 — Unauthenticated `/patients/confirm-email` is an open email relay

**ID:** B03 · **Category:** Security · **Affected:** `routes/patient.py:506-530`
**Problem:** Any caller can trigger an SMTP send to any address; the only guard is a per-recipient, per-process dict cooldown that is unbounded in size.
**Impact:** The clinic's Gmail account can be used to send branded spam/phishing, risking blocklisting that would also break approval and registration emails; the dict is a slow memory leak on a public endpoint.
**Evidence:** `public_patient_router.post("/confirm-email")` with `email: str = Form(...)`, `_email_cooldowns: dict[str, float] = {}`.
**Priority:** HIGH · **Complexity:** LOW

### B04 — No automated tests and the CI test job is commented out

**ID:** B04 · **Category:** Testing · **Affected:** `backend/tests/`, `.github/workflows/postman.yaml`
**Problem:** 72 endpoints have no executed assertions; `tests/` holds four live-credential scripts; the only active CI job greps for `supabase_admin`.
**Impact:** Every change ships unverified. B01 is the proof: a two-line lint rule would have prevented it. Auth-scope regressions and cascade-delete mistakes have no detector.
**Evidence:** `tests/` = 225 lines across 4 scripts, no `pytest` in `requirements.txt`, `automated-api-tests` job fully commented out.
**Priority:** HIGH · **Complexity:** MEDIUM

---

## MEDIUM Findings (11)

### B05 — Route `.single()` pre-reads return 500 instead of 404 *(confirm at runtime)*

**ID:** B05 · **Category:** Reliability · **Affected:** seven routers (staff, patient, appointment, dental, medical, vital signs, attachments)
**Problem:** Old-row snapshots run in the handler, outside `handle_service_errors`; postgrest raises on a zero-row `.single()`, and the service's `or_404` never executes.
**Impact:** Repeat deletes and stale-id updates answer 500, contradicting the documented 404 contract and the Postman "not found"/"deleted-check" assertions. Each mutation also reads the row twice.
**Evidence:** e.g. `routes/patient.py:236`, `routes/patient.py:251`, `routes/appointment.py` (patch/delete), `routes/vital_signs.py` (patch/delete).
**Why "confirm at runtime":** the mapping from a zero-row `.single()` to a 406/`APIError` depends on the deployed PostgREST version; the code path is unambiguously unguarded either way.
**Priority:** MEDIUM · **Complexity:** MEDIUM

### B06 — Service-role client used for RLS-scoped patient reads and writes

**ID:** B06 · **Category:** Security / Architecture · **Affected:** `routes/patient.py:333,457`, `services/patient.py:17`
**Problem:** `get_supabase_admin()` reads the full registration graph (`*`, `PATIENT_PROFILE`, `MEDICAL_HISTORY`, …) and updates registration status; `services/patient.py` imports `supabase_admin` directly. Neither is on the documented allowlist, and CI's grep excludes that file by name.
**Impact:** RLS is bypassed for these paths; the documented invariant ("no user-JWT data-plane reads/writes through this client") is false, so a future authorization bug here leaks all patients' registration data.
**Priority:** MEDIUM · **Complexity:** MEDIUM

### B07 — Audit `changed_by` identity contradicts the documented RLS policy *(confirm against migration)*

**ID:** B07 · **Category:** Security / Audit · **Affected:** `services/audit.py` `resolve_actor_id`, `routes/audit.py`
**Problem:** Rows are written with business IDs (`STF-001`, `19630555-F`) while every audit docstring states reads are limited to `changed_by = auth.uid()`.
**Impact:** Either audit history is empty for everyone (policy uses `auth.uid()`) or the policy is not what the docs say; both leave the trail unusable for its stated purpose.
**Why "confirm":** the policy text lives in the Supabase migrations, which were not audited here.
**Priority:** MEDIUM · **Complexity:** MEDIUM

### B08 — Audit insert failure turns a committed mutation into a 500

**ID:** B08 · **Category:** Reliability · **Affected:** all mutating handlers via `services/audit.py:71`
**Problem:** `log_audit` runs after the service commits, unguarded. A failed insert escapes as a 500 while the data change is already applied.
**Impact:** Clients retry successful writes (duplicate state), and audit rows are silently lost.
**Priority:** MEDIUM · **Complexity:** LOW

### B09 — Inconsistent module gates (`attachments` = medical only; `vital-signs` = none)

**ID:** B09 · **Category:** Authorization · **Affected:** `routes/attachments.py:29`, `routes/vital_signs.py`
**Problem:** Attachment access is gated on the medical flag although attachments belong to appointments/dental too; vital signs have no module gate at all and the create route has no `require_staff`.
**Impact:** `STAFF_PERMISSIONS` does not mean what the UI promises — a dental-only account can read all attachments, and a staff account with no clinical flags can write vitals (as can patients).
**Priority:** MEDIUM · **Complexity:** LOW

### B10 — Registration normalisation and email copy live in the router

**ID:** B10 · **Category:** Architecture · **Affected:** `routes/patient.py:273` and helpers
**Problem:** JSON parsing, name assembly, field remapping, nested-history flattening, attachment reading, plus the approval/rejection email bodies and credential lookup, all in HTTP handlers (529-line router).
**Impact:** Untestable without HTTP, unreusable by the admin create path, and the reason `routes/` is the largest layer.
**Priority:** MEDIUM · **Complexity:** MEDIUM

### B11 — Public upload endpoints read unbounded bodies

**ID:** B11 · **Category:** Reliability / DoS · **Affected:** `routes/document_ocr.py` (public application-form), `routes/patient.py` `register_patient`
**Problem:** `await file.read()` with no cap on unauthenticated routes, plus an uncapped list of result attachments, all forwarded to the OCR pipeline.
**Impact:** Memory exhaustion and disk growth from unauthenticated traffic; the protected OCR route already shows the correct pattern (`MAX + 1`).
**Priority:** MEDIUM · **Complexity:** LOW

### B12 — PostgREST filter expressions built from user input

**ID:** B12 · **Category:** Security / Data access · **Affected:** `utils/supabase_query_builder.py` `or_()`, and its four repository callers
**Problem:** `f"%{search}%"` is interpolated into a comma/dot-delimited filter expression.
**Impact:** A search containing `,` or `.` alters the filter (bounded by RLS) or breaks the request; legitimate comma-containing names fail.
**Priority:** MEDIUM · **Complexity:** LOW

### B13 — `GET /patients/` accepts unbounded `page_size`

**ID:** B13 · **Category:** Reliability · **Affected:** `routes/patient.py` `get_patients`
**Problem:** Raw ints are passed to `paginate`, unlike every other list endpoint which uses `PaginationParams` (`1…100`).
**Impact:** Cheap large-payload requests and 500s on `page_size=0`/negative values instead of 422.
**Priority:** MEDIUM · **Complexity:** LOW

### B14 — `data: Any` response envelopes make the OpenAPI spec non-contractual

**ID:** B14 · **Category:** API design · **Affected:** `schemas/response_dto/responses.py` and most routers
**Problem:** Typed record models exist but are rarely used; `DataResponse.data` is `Any`.
**Impact:** The frontend must hand-maintain its interfaces (frontend audit FINDING-23), field mismatches surface at runtime, and generated clients are impossible.
**Priority:** MEDIUM · **Complexity:** MEDIUM

### B16 — Only `/auth/login/` is rate-limited

**ID:** B16 · **Category:** Security · **Affected:** `routes/auth.py` (single `@limiter.limit`), public registration/OCR/email routes
**Problem:** slowapi is installed and wired, but applied to one endpoint; the expensive and abusable endpoints are unthrottled.
**Impact:** Registration and OCR are cheap DoS targets; the email endpoint is an amplifier (B03).
**Priority:** MEDIUM · **Complexity:** LOW

---

## LOW Findings (11)

### B15 — 30 lint findings, including 17 × E402 in `services/patient.py`

**ID:** B15 · **Category:** Maintainability · **Affected:** `services/patient.py`, plus 8 unused imports across the package
**Problem:** Imports continue after `logger = ...`; unused imports suggest unfinished refactors (e.g. `Client`/`get_supabase_for_user` in `dependencies/audit.py`).
**Impact:** Noisy module headers, and lint cannot be made a CI gate without a cleanup pass first.
**Evidence:** `ruff check app` → 30 errors at audit time (17 E402, 8 F401, 2 F821, 2 F841, 1 F811); 10 auto-fixable. Now 28 after the B01 fix.
**Priority:** LOW · **Complexity:** LOW

### B17 — Dead repository methods and one lowercase table name

**ID:** B17 · **Category:** Maintainability · **Affected:** `repositories/attachments_repositories.py`
**Problem:** `file_exists`, `get_by_medical_visit`, `get_by_appointment` and `services/patient.create_personal_records` have no callers; `get_by_medical_visit` queries `"patient_attachments"` while the rest use `"PATIENT_ATTACHMENTS"`.
**Impact:** Two spellings of one table is a latent runtime failure for the first caller; unused methods imply missing features.
**Priority:** LOW · **Complexity:** LOW

### B18 — Unused locals and a shadowing re-import

**ID:** B18 · **Category:** Maintainability · **Affected:** `services/attachments.py:248`, `services/patient.py:178`, `routes/patient.py:281`
**Problem:** `attachment = or_404(...)` unused, `except Exception as e` unused, and `import json` re-declared inside a handler (F811).
**Impact:** Cosmetic; each is a lint-would-have-caught signal.
**Priority:** LOW · **Complexity:** LOW

### B19 — Deprecated `@app.on_event("startup")`

**ID:** B19 · **Category:** Architecture · **Affected:** `main.py:63`
**Problem:** Startup hooks are being replaced by the lifespan API in current FastAPI/Starlette.
**Impact:** Future upgrade friction for the JWKS prewarm (latency only).
**Priority:** LOW · **Complexity:** LOW

### B20 — Overview cache keyed by a constant, per worker

**ID:** B20 · **Category:** Performance · **Affected:** `services/overview.py:8,14`
**Problem:** One `"overview_stats"` key regardless of caller; a process-global `TTLCache`.
**Impact:** Latent cross-scope leak if the statistic ever becomes caller-scoped; inconsistent staleness across workers.
**Priority:** LOW · **Complexity:** LOW

### B21 — `FilterMedical` aliases `FilterDental`; `order_by` is ignored

**ID:** B21 · **Category:** Type safety · **Affected:** `schemas/query.py:44`, `FilterAppointment.order_by`
**Problem:** An alias instead of a subclass, and a documented parameter no repository implements.
**Impact:** Misleading OpenAPI filter names and a no-op parameter.
**Priority:** LOW · **Complexity:** LOW

### B22 — Single-origin CORS

**ID:** B22 · **Category:** Configuration · **Affected:** `main.py:31`
**Problem:** `allow_origins=[Config.frontend_url()]`.
**Impact:** Previews/staging/locally served Expo web are blocked without an env change; failures appear in the browser, not the server log.
**Priority:** LOW · **Complexity:** LOW

### B23 — Wildcard `Access-Control-Allow-Origin` on profile-picture responses

**ID:** B23 · **Category:** Configuration · **Affected:** `routes/profile_picture.py`
**Problem:** Every `FileResponse` sets `ACAO: *` and `Cross-Origin-Resource-Policy: cross-origin`, contradicting the app CORS policy.
**Impact:** Communicates any-origin readability for patient images; endpoints remain token-gated, so exposure is limited to already-authenticated browsers.
**Priority:** LOW · **Complexity:** LOW

### B24 — Hardcoded test credentials in `tests/test_login.py`

**ID:** B24 · **Category:** Security hygiene · **Affected:** `tests/test_login.py`
**Problem:** Literal email/password (`20249573-S@UCC.com` / `TestPassword123!`) committed alongside live `SUPABASE_KEY` usage.
**Impact:** Known-credential entry point if that account exists in any environment; sets a bad pattern.
**Priority:** LOW · **Complexity:** LOW

### B25 — `AGENTS.md` describes an older backend

**ID:** B25 · **Category:** Documentation · **Affected:** `AGENTS.md`
**Problem:** Version `4.1.0` vs actual `5.1.0`; "9 routers" vs 19 router instances over 16 modules; `reponses.py` vs `responses.py`; nonexistent `app/models/`; a "known bug" (`confirm_birthday` not imported) that is already fixed at `schemas/patient.py:11`; legacy dual-mounts that no longer exist.
**Impact:** Contributors fix already-fixed bugs and miss the real ones (B01).
**Priority:** LOW · **Complexity:** LOW

### B26 — No `.env.example`; email/ML env vars undocumented

**ID:** B26 · **Category:** Developer experience · **Affected:** `backend/`, `AGENTS.md`
**Problem:** `Config.validate()` runs at import, so a fresh clone fails immediately; `GMAIL_*` and `ML_SERVICE_*` are read by code but absent from documentation.
**Impact:** Onboarding friction; email/ML features fail at request time with a 500 instead of at startup with a clear message.
**Priority:** LOW · **Complexity:** LOW

---

## Severity Distribution

| Severity | Count | Findings |
|---|---|---|
| CRITICAL | 0 | — |
| HIGH | 4 | B01, B02, B03, B04 |
| MEDIUM | 11 | B05, B06, B07, B08, B09, B10, B11, B12, B13, B14, B16 |
| LOW | 11 | B15, B17, B18, B19, B20, B21, B22, B23, B24, B25, B26 |
| **Total** | **26** | B01–B26 |

## Top 5 Risks by Impact

1. ~~**B01** — a shipped feature (patient vital-sign readings) is down for every user~~ — fixed 2026-12-09; a new `ruff F821` CI gate covers this defect class
2. **B02** — derivable patient credentials put medical records one guess away for anyone who knows a student ID and surname
3. **B03** — the clinic's mail account can be weaponised by an anonymous caller
4. **B04** — no regression safety net for 72 endpoints, which is why 1–3 are possible
5. **B05 + B08** — inconsistent failure semantics (500 instead of 404; 500 after a successful commit) that make the API unreliable to integrate against

# 06 — Migration Roadmap

Four phases. Each task names the findings it closes, the files it touches, the risk of making the change, and how "done" is proven. No application source files were modified by this audit.

Ordering rule: **anything that is currently broken or exploitable goes first**; structural work waits until there is a way to prove it did not break anything.

---

## Phase 1 — Stop the Bleeding (days)

### Task 1.1 — Fix the vital-signs `NameError` — **DONE (2026-12-09)**

**Closes:** B01
**Files:** `backend/app/routes/vital_signs.py`
**Change:** Add `enforce_patient_scope` to the `app.services.access` import (line 16).
**Dependencies:** none
**Risk:** LOW — one import; the handlers already assume the function exists.
**Acceptance criteria:**
- [x] `ruff check app --select F821` reports zero findings
- [x] Both handlers raise HTTP 403 on a patient-scope mismatch (checked by calling them directly)
- [ ] `GET /api/v1/vital-signs/patient/{id}` and `/latest` return 200 for an approved patient (needs a live session)
- [ ] The two routes now have at least one request each in the Postman collection

**Done:** the import was added at `routes/vital_signs.py:16`. Two acceptance items remain open and are carried into Task 1.4 / Postman work.

---

### Task 1.2 — Replace the derived default patient password

**Closes:** B02
**Files:** `backend/app/services/patient.py` (`default_password`, `_generate_default_password`), `backend/app/routes/patient.py` (`_approved_password`, `_notify_registration_review`), approval email template
**Change:** Generate the credential with `secrets.token_urlsafe(12)` (or a 12-character mixed alphabet); stop putting it in the email body. Minimum viable version: random password + `must_change_password` flag + "your password was set at the front desk / use the reset link" copy instead of the value. Full version: single-use Supabase reset link.
**Dependencies:** none for the random-password half; a reset-link flow needs Supabase email templates.
**Risk:** MEDIUM — every new patient account is affected, and existing accounts keep their old passwords unless rotated.
**Acceptance criteria:**
- Two pre-registrations with the same surname and different IDs receive unrelated passwords
- The approval email contains no password value
- First login with the generated password forces a change (if the flag is implemented)
- Existing `default_password` call sites are gone or documented as legacy-only

---

### Task 1.3 — Close the open email relay

**Closes:** B03 (with B16)
**Files:** `backend/app/routes/patient.py` (`confirm_email`, `_email_cooldowns`), `backend/app/main.py` (limiter already wired)
**Change:** Require authentication or a signed registration token for `/patients/confirm-email`; add `@limiter.limit(...)` per IP; swap the dict for `TTLCache(maxsize=1024, ttl=60)`. Add per-IP limits to `/patients/pre_register`, `/ocr/application-form`, `/ocr/extract`, `/email/send/`.
**Dependencies:** none
**Risk:** LOW — the endpoint's current callers are the frontend register flow (needs the token plumbed) and tests.
**Acceptance criteria:**
- Anonymous call with an arbitrary `email` is rejected (401/403) or heavily throttled
- 6 rapid calls to the same route from one IP produce a 429
- The cooldown store has a fixed maximum size
- Frontend register flow updated in the same PR if the contract changes

---

### Task 1.4 — Turn the lint/import checks on — **PARTLY DONE (2026-12-09)**

**Closes:** B04 (first slice), B15, B18
**Files:** `backend/ruff.toml` (new), `backend/app/services/patient.py`, `.github/workflows/postman.yaml`
**Change:** `ruff check --fix` (10 auto-fixable), then move `logger = logging.getLogger(__name__)` below the imports in `services/patient.py` to clear the 17 E402s, remove the 8 unused imports and the shadowing `import json`. Add a CI job: `ruff check app --select E,F`, `python -c "import app.main"`.
**Dependencies:** none
**Risk:** LOW — the fixes are mechanical; the CI job must not require secrets.
**Acceptance criteria:**
- `ruff check app` → 0 findings with `select = ["E","F"]`
- CI fails on a deliberately introduced `F821`
- CI succeeds on `main`

**Progress — new `ruff F821` CI gate.** The first slice of the CI job is live. `.github/workflows/postman.yaml` has a second job, `lint-undefined-names`, that installs `ruff==0.9.0` and runs `ruff check app --select F821` in `backend/`, with no `continue-on-error`. It fails the push on any undefined name, so B01 cannot recur. This slice does not need secrets and does not touch source.
**Still to do:** add `backend/ruff.toml`, clear the remaining 28 findings (17 E402, 8 F401, 2 F841, 1 F811), then widen the CI selector to `--select E,F` and add `python -c "import app.main"`.

---

## Phase 2 — One Failure Path, One Gate (1–2 weeks)

### Task 2.1 — Move record snapshots out of the routers

**Closes:** B05
**Files:** `repositories/base.py` (`snapshot_or_none`), `services/{staff,patient,appointment,dental,medical,vital_signs,attachments}.py`, the seven routers
**Change:** Services read the row, `or_404` on `None`, and pass `old_data` back to the router (or log the audit themselves — see Task 2.2). Delete every `supabase.table(...).single()` from `routes/`.
**Dependencies:** Task 1.4 (so the diff is lint-clean)
**Risk:** MEDIUM — touches every mutating endpoint; requires re-running the full Postman collection.
**Acceptance criteria:**
- No `supabase.table(` occurrence in `app/routes/`
- Deleting a non-existent record returns 404 (not 500) for appointments, dental, medical, staff, patients, vitals and attachments
- Each mutation performs exactly one pre-read
- Postman "not found" and "deleted-check" requests pass

---

### Task 2.2 — Make audit writes non-fatal and consistent

**Closes:** B08, B07
**Files:** `services/audit.py`, all mutating routers, `routes/audit.py` docstrings, `supabase/supabase/migrations/*` (policy)
**Change:** Wrap `log_audit` in a best-effort helper that logs on failure; decide the identity contract — recommended `changed_by = auth.uid()` plus a `changed_by_label` column (or a join in the read path) — and align `resolve_actor_id`, the policy and every docstring to that decision.
**Dependencies:** a migration; read access to the project's policy definitions
**Risk:** MEDIUM — an identity change affects existing rows; needs a backfill or a documented cutover.
**Acceptance criteria:**
- An induced audit-insert failure returns the original success response and logs a warning
- A staff user can read the audit row they just wrote via `GET /api/v1/audit/logs`
- `changed_by` contents and the policy comparison match, verified by an integration test

---

### Task 2.3 — Decide and enforce the module gates

**Closes:** B09
**Files:** `routes/attachments.py`, `routes/vital_signs.py`, `services/access.py` (add `require_any_module` if chosen)
**Change:** Attachments: gate on the owning context or any clinical module, per the chosen rule. Vital signs: `require_staff` + `require_module("medical")` for staff writes, with an explicit patient self-service router if patients are meant to record their own vitals.
**Dependencies:** none
**Risk:** LOW–MEDIUM — changes who can call what; a decision is needed on patient-created vitals.
**Acceptance criteria:**
- A staff account with only `dental_module` cannot read medical-only attachments under the chosen rule (or the rule is written down and tested)
- A staff account with no clinical flags receives 403 on `POST /vital-signs/`
- Patient self-service (if allowed) is a separate, documented path

---

### Task 2.4 — Bound every input

**Closes:** B11, B13, B12
**Files:** `routes/patient.py` (`get_patients`, `register_patient`), `routes/document_ocr.py`, `utils/supabase_query_builder.py`
**Change:** `get_patients` takes `PaginationParams`; both public upload paths read `MAX + 1` and 413 on overflow, with a cap on attachment count; add a `sanitize_search()` that strips `,` `(` `)` `"` and collapses `.`-based clause separators before `or_()`.
**Dependencies:** none
**Risk:** LOW
**Acceptance criteria:**
- `GET /patients/?page_size=100000` → 422
- An 11 MB upload to the public OCR route → 413
- Search for `Doe, John` returns matches instead of a 400
- A search containing `,status.eq.rejected` returns the same rows as the plain term

---

## Phase 3 — Contracts and Credentials Plumbing (2–4 weeks)

### Task 3.1 — Typed response envelopes

**Closes:** B14, B21
**Files:** `schemas/response_dto/` → `schemas/responses/`, most routers, `schemas/query.py`
**Change:** Introduce `DataResponse[T]` and per-endpoint out-models; start with the read endpoints the frontend consumes (patient profile/summary, appointments, dental/medical tabs, vitals, attachments). Replace the `FilterMedical = FilterDental` alias with a subclass; delete or implement `order_by`.
**Dependencies:** Task 1.4
**Risk:** MEDIUM — response shapes become enforced; a missed field turns a working endpoint into a 500.
**Acceptance criteria:**
- `/openapi.json` contains field-level schemas for the converted endpoints
- Frontend types for those endpoints are generated from the spec (closing frontend FINDING-23 for the covered surface)
- No endpoint's JSON changes shape for existing clients (verify with Postman snapshot comparison)

---

### Task 3.2 — Extract registration and notifications

**Closes:** B10
**Files:** new `services/registration.py`, `services/notifications.py`, slim `routes/patient.py`
**Change:** Move payload normalisation, review workflow and email composition out of the router; the router parses multipart, calls the service, returns the envelope.
**Dependencies:** Task 1.2 (the credential flow is part of this code)
**Risk:** MEDIUM — registration is a user-facing flow with file uploads.
**Acceptance criteria:**
- `routes/patient.py` under ~250 lines
- Normalisation unit-tested without HTTP (`year`→`school_year`, name assembly, nested history flattening)
- Approval/rejection email bodies unit-tested
- `POST /patients/pre_register` still creates PATIENT, PATIENT_PROFILE, histories, vitals and attachments, and still rolls back the auth user on any failure

---

### Task 3.3 — Config and admin-client boundaries

**Closes:** B06, B26, B22
**Files:** `config/settings.py`, `backend/.env.example` (new), `services/auth/user.py` (allowlist doc), `routes/patient.py`, `services/patient.py`
**Change:** Migrate settings to `pydantic-settings` with every key declared; commit `.env.example`; accept `FRONTEND_ORIGINS` as a list; either bring registration review onto the caller's client (with policies) or add it to the allowlist with a justification, and narrow the CI grep to `get_supabase_admin()` call sites plus an explicit per-file reason.
**Dependencies:** none
**Risk:** LOW–MEDIUM — settings migration can break startup; test with both self-hosted and cloud envs.
**Acceptance criteria:**
- A fresh clone with only `.env.example` copied starts and reports exactly which keys are missing
- `guard-service-role` still passes, and lists every admin-client call site with its justification
- No direct `supabase_admin` import outside `database_client.py` and `services/auth/user.py`

---

## Phase 4 — Verification and Hygiene (ongoing)

### Task 4.1 — Test harness and per-router coverage

**Closes:** B04
**Files:** new `tests/` (pytest), `app/main.py` (app factory or dependency overrides), `requirements.txt` (+`pytest`, `pytest-asyncio`, `httpx`)
**Change:** `create_app(deps)` seam; fake repositories under `app/testing/`; per router: one happy path, one 401, one 403 (wrong role / wrong patient scope), one 404. Integration tests for login → refresh → logout and for the JWKS-unavailable fallback.
**Dependencies:** Task 2.1 (so 404s are testable end-to-end)
**Risk:** MEDIUM — build/test infrastructure work, no production behaviour change.
**Acceptance criteria:**
- `pytest` runs with no live network access
- Every router has ≥1 authz-denial test and ≥1 happy-path test
- CI blocks merge on failure
- Re-enable the commented Postman job (or replace it with the pytest suite plus a nightly Postman run)

---

### Task 4.2 — Documentation and cleanup

**Closes:** B17, B19, B20, B23, B24, B25
**Files:** `AGENTS.md`, `main.py` (lifespan), `services/overview.py`, `routes/profile_picture.py`, `repositories/attachments_repositories.py`, `tests/*`
**Change:** Correct version/router count/file paths and remove the stale `confirm_birthday` "known bug"; move startup to lifespan; key the overview cache or document the invariant; drop the per-response CORS header; delete the dead repository methods and the lowercase table name; move test credentials to env vars.
**Dependencies:** none
**Risk:** LOW
**Acceptance criteria:**
- `AGENTS.md` matches `main.py` (version, router list, mounts)
- No deprecation warning on startup
- `ruff check app --select B` (bugbear) clean for the touched files
- `tests/` contains no literal credentials

---

## Implementation Order Summary

| Phase | Task | Closes | Risk | Complexity |
|---|---|---|---|---|
| 1 | 1.1 Vital-signs import | B01 | LOW | LOW |
| 1 | 1.2 Random initial password | B02 | MEDIUM | MEDIUM |
| 1 | 1.3 Close email relay + rate limits | B03, B16 | LOW | LOW |
| 1 | 1.4 Lint/import CI gate | B04, B15, B18 | LOW | LOW |
| 2 | 2.1 Snapshots into services | B05 | MEDIUM | MEDIUM |
| 2 | 2.2 Best-effort audit + identity | B07, B08 | MEDIUM | MEDIUM |
| 2 | 2.3 Module gates | B09 | LOW | LOW |
| 2 | 2.4 Bound inputs | B11, B12, B13 | LOW | LOW |
| 3 | 3.1 Typed contracts | B14, B21 | MEDIUM | MEDIUM |
| 3 | 3.2 Registration/notifications extraction | B10 | MEDIUM | MEDIUM |
| 3 | 3.3 Settings + admin boundaries | B06, B22, B26 | MEDIUM | MEDIUM |
| 4 | 4.1 Test harness + coverage | B04 | MEDIUM | MEDIUM |
| 4 | 4.2 Docs and cleanup | B17, B19, B20, B23, B24, B25 | LOW | LOW |

## Not Recommended: Rewrite

The layered structure, the JWKS verification, the resolver authorization and the compensating transactions are already the right design for this service. The 26 findings are concentrated in **verification** (no tests, lint not wired), **boundary consistency** (admin client, module gates, route-level reads) and **credential/email handling** — all of which are fixable in place, and all of which a rewrite would reproduce unless those habits change.

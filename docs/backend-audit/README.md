# VISTRA Backend Architecture Audit

## Executive Summary

### Current Architecture

The VISTRA API is a **layered FastAPI service over Supabase/PostgREST**:

- **FastAPI 0.141** (Python 3.13), version `5.1.0`, single module-level `app` (no factory)
- **Supabase only** — no ORM. Per-request RLS-scoped client (`get_supabase_for_user`) plus a service-role client for a small allowlisted set of operations
- **Three layers**: `routes/` (HTTP + audit calls) → `services/` (business rules) → `repositories/` (PostgREST queries)
- **Auth**: Supabase Auth JWTs verified locally via JWKS (`config/jwks.py`, ES256, 30 s leeway), with a remote `auth.get_user()` fallback only when the key set is unreachable
- **Authorization**: canonical roles (`staff`, `student`, `professor`, `faculty`) from `app_metadata.role`, enforced by `require_role` / `require_module` / patient-scope dependencies
- **Pydantic v2** schemas for input validation; response envelopes (`ok()`, `DataResponse`, `PaginatedResponse`)
- **Audit**: application-level `audit_logs` writes correlated per request by a `batch_id` dependency

### Overall Condition

**Score: 2.7/5 (Needs improvement)**

The skeleton is good and clearly deliberate: the layer boundaries are real, the JWKS verification is well designed, the service-role client is allowlisted, uploads are MIME-sniffed with size caps, and multi-step auth+DB writes have compensating rollbacks. What holds the score down is **verification and consistency**, not design:

1. **Zero automated tests** — 72 endpoint decorators, 4 ad-hoc scripts requiring live credentials, and the CI API-test job is commented out
2. **Two endpoints are broken at runtime** — `GET /vital-signs/patient/{id}` and `.../latest` raise `NameError` (undefined `enforce_patient_scope`)
3. **Predictable patient credentials** — the default password is surname + last 4 digits of the patient ID, then emailed in plain text
4. **Unauthenticated email relay** — `POST /patients/confirm-email` sends mail to any address with only an in-process cooldown
5. **Response contracts are `Any`** — most endpoints return `DataResponse` with `data: Any`, so the OpenAPI spec cannot carry real types

### Major Strengths

| Strength | Evidence |
|---|---|
| Local JWT verification with fail-closed fallback | `config/jwks.py` — `TokenRejected` never retries remotely; `JWKSUnavailable` falls back to `auth.get_user()` |
| Canonical role model, presence kept out of authz | `schemas/user.py` (`Role`, `PATIENT_ROLES`), `config/security.py` `require_role` docstring, `services/access.py` |
| Consistent error translation | `utils/service_helpers.py` — `handle_service_errors` maps PG `23503`→409, `23505`→422, `ValueError`→422 |
| Saga compensation for auth + DB writes | `services/auth/user.py` — `provision_auth_or_raise`, `compensate_auth_user`, `delete_auth_or_500` |
| Upload hardening | `services/attachments.py` (python-magic sniff + allowlist + 10 MB cap), `repositories/attachments_repositories.py` `_resolve_path` blocks traversal |
| Per-request audit correlation | `dependencies/audit.py` + `services/audit.py` `log_audit` |
| Service-role containment | `.github/workflows/postman.yaml` `guard-service-role` grep gate over `backend/app` |

### Critical Weaknesses

| Weakness | Severity | Finding |
|---|---|---|
| `NameError` in vital-signs routes (both patient endpoints 500) — **fixed 2026-12-09**, now gated in CI by `ruff F821` | HIGH | B01 |
| Predictable default patient password, emailed in plaintext | HIGH | B02 |
| Unauthenticated, unthrottled email send endpoint | HIGH | B03 |
| No automated tests; CI test/lint jobs disabled | HIGH | B04 |
| Route pre-read with `.single()` turns "not found" into 500 | MEDIUM | B05 |
| Service-role client used for RLS-scoped data reads/writes | MEDIUM | B06 |
| Audit `changed_by` identity does not match documented RLS policy | MEDIUM | B07 |
| Module gates inconsistent (attachments = medical only, vitals = none) | MEDIUM | B09 |

### Most Important Recommendations

1. **Fix B01 and add the missing import**, then add a CI job that imports the app and runs `ruff` with `F821` as an error (Phase 1)
2. **Replace the generated default password** with a random one-time secret and a forced first-login reset (Phase 1)
3. **Authenticate or delete `/patients/confirm-email`** and rate-limit public registration/OCR endpoints (Phase 1)
4. **Move the `.single()` pre-reads into the services/repositories** so missing rows return 404 through `or_404` (Phase 2)
5. **Replace `data: Any` response envelopes with typed models** so the OpenAPI spec becomes a real contract (Phase 2)
6. **Stand up pytest + a disposable Supabase schema**, then re-enable the commented CI jobs (Phase 3)

### Recommended Direction

**Incremental hardening, not a rewrite.** The routes→services→repositories split, the resolver-based authorization and the compensating-transaction pattern are all appropriate and already documented in code comments. The roadmap in `06-MIGRATION-ROADMAP.md` fixes the correctness and security defects first, then the contract/tooling gaps that make those defects hard to catch.

No application source files were modified during this audit. Every finding cites a real file and either a verified line reference or a named symbol.

---

## Audit Deliverables

| File | Description |
|---|---|
| `README.md` | This executive summary |
| `01-PROJECT-OVERVIEW.md` | Dependencies, configuration, directory tree, endpoint inventory |
| `02-CURRENT-ARCHITECTURE.md` | Layer map, request/auth flows, audit flow, diagrams |
| `03-DETAILED-FINDINGS.md` | All 26 findings (B01–B26) with evidence |
| `04-RISK-ASSESSMENT.md` | Same 26 findings re-grouped by severity, with impact |
| `05-PROPOSED-ARCHITECTURE.md` | Target structure and the specific changes |
| `06-MIGRATION-ROADMAP.md` | 4-phase plan with acceptance criteria |

## Scoring Summary

| Category | Score | Meaning |
|---|---|---|
| Project organization | 3/5 | Acceptable — clear layers, but dead code and lint debt |
| Layering discipline | 3/5 | Acceptable — some business logic sits in routers |
| Correctness | 2/5 | Needs improvement — one broken feature, 500-instead-of-404 paths |
| Authentication | 4/5 | Good — JWKS verification, canonical roles |
| Authorization | 3/5 | Acceptable — strong dependencies, inconsistent module gates |
| Data access | 4/5 | Good — consistent PostgREST repositories |
| Error handling | 3/5 | Acceptable — good mapping, but audit writes and pre-reads escape it |
| API contracts | 2/5 | Needs improvement — `Any` payloads, no generated types |
| Type safety | 2/5 | Needs improvement — no mypy config, 30 ruff findings |
| Performance | 3/5 | Acceptable — per-request permission/scope lookups, blocking SMTP |
| Security | 2/5 | Needs improvement — default passwords, open email relay |
| Testing | 1/5 | Poor — no automated tests run in CI |
| Maintainability | 3/5 | Acceptable — well commented, but ~30 lint findings and duplicated route pre-reads |

**Overall: 2.7/5** — the mean of the 13 categories. All categories were assessed from source; none are `NOT VERIFIED`. B07 and B05 are marked "confirm at runtime" because both depend on behaviour (RLS policy text, postgrest `406` on `.single()`) that cannot be executed without live Supabase credentials.

## Areas Requiring Additional Investigation

1. **RLS policy text** — the `audit_logs` SELECT policy vs `changed_by` contents (B07), and whether `PATIENT`/`STAFF` policies assume `auth.uid()`.
2. **`supabase/supabase/migrations`** (116 SQL files) — cascade RPCs, `staff_id` FKs and trigger ownership of `is_active` are referenced by code comments but were not audited here.
3. **PostgREST behaviour on `.single()` with zero rows** — whether it surfaces as 406/`APIError` (B05) in the deployed version.
4. **Deployment topology** — `PROFILE_PICTURES/` and `PATIENT_ATTACHMENTS/` are written to local disk, so multi-instance or ephemeral-filesystem hosting would lose uploads.

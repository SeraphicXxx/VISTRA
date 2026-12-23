# VISTRA Frontend Architecture Audit

## Executive Summary

### Current Architecture

VISTRA's frontend uses a **Layered Frontend Architecture with domain-scoped API modules**:

- **React 19** + **Vite** + **TypeScript** + **Tailwind CSS**
- **React Router** for client-side routing with role-based guards (staff vs patient portals)
- **Axios** as the HTTP client (`withCredentials: true`) with automatic cookie-based token refresh on 401 and error mapping (422→validation error, 409→conflict); tokens live in `HttpOnly` cookies set by the backend
- **TanStack Query v5** for server state management with custom hook factories (`visitQuery.ts`)
- **React Hook Form + Zod** (stated convention, though login forms use manual validation)
- **React Context** for auth state and table/pagination state

### Overall Architectural Condition

**Score: 3/5 (Acceptable)**

The frontend has a sound foundational architecture with clear separation between the data access layer (Axios → domain API modules → React Query hooks → components) and the presentation layer. The Axios client with token refresh deduplication and the React Query setup are particular strengths. However, the codebase suffers from:

1. **No automated testing** — zero test coverage, making every change a manual verification risk
2. ~~**localStorage token storage** — XSS vulnerability that could lead to full account compromise~~ — **FIXED**: tokens moved to `HttpOnly` cookies set by the backend (FINDING-H2 / FINDING-14)
3. **Hybrid .ts/.js language mix** with inconsistent lint coverage
4. **Manual frontend-backend type synchronization** — runtime type mismatch risk
5. **Duplicate login logic** across staff and patient portals

### Major Strengths

| Strength | Evidence |
|----------|----------|
| Centralized Axios client with interceptors | `src/api/axios_client.ts` — `withCredentials: true` cookie auth, 401 cookie refresh with deduplication, 422/409 error mapping |
| React Query v5 for server state | `src/hooks/query/` — domain-specific hooks with factories (`visitQuery.ts`) |
| Role-based route guards | `src/routes/` — ProtectedRoute, ProtectedPatientRoute, RequireModule |
| Clean API endpoint configuration | `src/config/ApiConfig.ts` — all `/api/v1` endpoints centralized |
| Cross-tab sync | `src/utils/syncBus.ts` — BroadcastChannel + storage event fallback |

### Critical Weaknesses

| Weakness | Severity | Finding ID |
|----------|----------|------------|
| No automated testing framework | HIGH | H1 |
| Tokens stored in localStorage (XSS risk) — **FIXED** via httpOnly cookies | HIGH (fixed) | H2 |
| Duplicate login logic (staff vs patient) — **FIXED** via shared `useAuthLogin` hook | MEDIUM (fixed) | M1 |
| Hybrid .ts/.js with inconsistent linting | MEDIUM | M2 |
| Inconsistent API abstraction usage — **FIXED** via `resource.ts` helpers; direct `apiClient` only for multipart uploads and blob downloads | MEDIUM (fixed) | M3 |
| Weak typing (`any`, `Record<string, unknown>`) — **FIXED** for history responses and `TableContext` (now `unknown` at the context boundary) | MEDIUM (fixed) | M4, L2 |
| Role inference from ID pattern — **FIXED** with explicit patient roles and guard updates | MEDIUM (fixed) | M5 |
| Overview query combines 3 API calls | MEDIUM | M6 |

### Most Important Recommendations

1. **Add Vitest + React Testing Library + Playwright** (Phase 1, HIGH priority)
2. ~~**Migrate token storage away from localStorage**~~ **Done** — tokens are now `HttpOnly` cookies (FINDING-H2 fixed); a strict CSP remains a follow-up hardening step
3. ~~**Consolidate login logic** into a single shared hook~~ **Done** — `useAuthLogin` is shared by both login hooks (M1 fixed)
4. ~~**Standardize API data access** on one convention (resource.ts helpers OR apiClient)~~ **Done** — all API calls use `resource.ts` helpers; direct `apiClient` only for multipart uploads and blob downloads (M3 fixed)
5. **Eliminate `any` types** and define proper interfaces (Phase 2)
6. **Reorganize into feature-based structure** (Phase 3, MEDIUM priority)

### Recommended Architectural Direction

**Incremental improvement, not rewrite.** The existing pattern (Axios → domain API → React Query → components) is appropriate for VISTRA's scale. The target architecture adds:

- `features/` directory for domain-scoped modules (API, hooks, types, components, pages per feature)
- `components/ui/` for shared UI primitives
- `lib/api/` for the centralized data access layer
- Consolidated authentication hook
- Testing infrastructure throughout

No application source files were modified during this audit. All findings are evidence-based, referencing actual file paths and code.

---

## Audit Deliverables

| File | Description |
|------|-------------|
| `README.md` | This executive summary |
| `01-PROJECT-OVERVIEW.md` | Repository discovery — dependencies, config, directory tree |
| `02-CURRENT-ARCHITECTURE.md` | Architecture mapping — data flow, auth flow, routing, diagrams |
| `03-DETAILED-FINDINGS.md` | All 23 findings organized by audit category with evidence |
| `04-RISK-ASSESSMENT.md` | Severity-classified findings (2 HIGH, 13 MEDIUM, 9 LOW; 9 fixed) |
| `05-PROPOSED-ARCHITECTURE.md` | Target folder structure and architectural changes |
| `06-MIGRATION-ROADMAP.md` | 5-phase implementation plan with tasks, risks, acceptance criteria |

## Scoring Summary

| Category | Score | Meaning |
|----------|-------|---------|
| Project organization | 3/5 | Acceptable |
| Component architecture | 3/5 | Acceptable |
| Feature separation | 3/5 | Acceptable |
| API integration | 4/5 | Good |
| State management | 4/5 | Good |
| Authentication and authorization | 2/5 | Needs significant improvement (FINDING-H2 localStorage tokens fixed via httpOnly cookies; rescore on re-audit) |
| Routing | 4/5 | Good |
| Type safety | 3/5 | Acceptable |
| Error handling | 4/5 | Good |
| Performance | 3/5 | Acceptable |
| Testing | 1/5 | Poor |
| Maintainability | 3/5 | Acceptable |

**No overall score is calculated** because all categories are verified — no `NOT VERIFIED` entries are present.

## Areas Requiring Additional Investigation

1. **Backend/OpenAPI type generation:** Verify the backend `/docs` endpoint provides a complete OpenAPI spec that could be used to auto-generate frontend TypeScript types.
2. **httpOnly cookie feasibility (RESOLVED):** Implemented. The backend sets `access_token` and `refresh_token` as `HttpOnly` cookies on `/auth/login/` and `/auth/refresh/`, clears them on `/auth/logout/`, and reads Bearer first then the cookie. Web responses omit body tokens; Bearer stays for Postman/mobile. A CSRF `Origin` check guards unsafe methods, and the frontend stores only the non-secret `user` profile.
3. **CSP configuration:** Review whether a Content Security Policy is deployed to mitigate XSS risks regardless of token storage mechanism.
4. **Production deployment:** The `.env` references `VITE_PROD_API_URL="https://vistra-m5it.vercel.app"` — verify this matches the actual production backend.

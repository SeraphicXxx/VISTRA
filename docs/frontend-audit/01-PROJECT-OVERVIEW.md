# 01 — Project Overview

## 1. Repository Identification

| Field | Value |
|-------|-------|
| Project | VISTRA — Clinic Management System |
| Frontend directory | `../../frontend` |
| Entry point | `../../frontend/src/main.jsx` |
| App root | `../../frontend/src/App.tsx` |
| Package name | `vistra` |
| Version | `0.0.0` (private) |

## 2. Dependency Inventory (from `package.json`)

### Runtime Dependencies

| Dependency | Version | Purpose |
|------------|---------|---------|
| `react` | `^19.2.7` | UI framework |
| `react-dom` | `^19.2.7` | React DOM renderer |
| `react-router-dom` | `^7.18.1` | Client-side routing |
| `@tanstack/react-query` | `^5.102.8` | Server state management |
| `axios` | `^1.20.0` | HTTP client |
| `react-hook-form` | `^7.81.0` | Form management |
| `zod` | `^4.4.3` | Schema validation |
| `lucide-react` | `^1.28.0` | Icon library |
| `react-icons` | `^5.7.0` | Additional icon library |
| `@phosphor-icons/react` | `^2.1.10` | Additional icon library |
| `framer-motion` | `^12.42.2` | Animations |
| `motion` | `^13.2.0` | Animations |
| `react-toastify` | `^11.1.0` | Toast notifications |
| `recharts` | `^3.9.2` | Charts |
| `@react-pdf/renderer` | `^4.9.0` | PDF generation |
| `jspdf` | `^4.2.1` | PDF generation |
| `cornerstone-core` | `^2.6.1` | Medical image viewing |
| `cornerstone-tools` | `^6.0.10` | Medical image tools |
| `dcmjs` | `^0.52.0` | DICOM parsing |
| `dicomweb-client` | `^0.11.3` | DICOMweb client |

### Dev Dependencies

| Dependency | Version | Purpose |
|------------|---------|---------|
| `vite` | `^8.1.1` | Build tool / dev server |
| `@vitejs/plugin-react` | `^6.0.3` | React plugin for Vite |
| `typescript` | `^7.0.2` | TypeScript compiler |
| `tailwindcss` | `^3.4.19` | CSS framework |
| `autoprefixer` | `^10.6.1` | PostCSS plugin |
| `postcss` | `^8.5.29` | CSS processor |
| `eslint` | `^10.6.0` | Linter |
| `@eslint/js` | `^10.0.1` | ESLint JS config |
| `eslint-plugin-react-hooks` | `^7.1.1` | React hooks linting |
| `eslint-plugin-react-refresh` | `^0.5.3` | Fast refresh linting |
| `globals` | `^17.7.0` | Global identifiers |
| `@types/node` | `^26.3.0` | Node.js types |
| `@types/react` | `^19.2.17` | React types |
| `@types/react-dom` | `^19.2.3` | React DOM types |

**Note:** No dedicated testing framework (no Jest, Vitest, Playwright, Cypress) is listed in `devDependencies`.

## 3. Build & Tooling Configuration

### Vite (`vite.config.js`)
- Plugin: `@vitejs/plugin-react`
- Alias: `/@/` → `./src` (path-based absolute imports)
- No proxy configuration for API (CORS handled by backend)

### TypeScript (`tsconfig.json`)
- Target: ES2022
- Strict mode: enabled
- Module resolution: Bundler
- `isolatedModules`: true
- Path mapping: `/@/*` → `./src/*`
- `skipLibCheck`: true
- `noEmit`: true (typecheck only via `tsc --noEmit`)

### Tailwind (`tailwind.config.js`)
- Custom color tokens: `primary #14b8a6`, `background #f0fdf4`, status colors
- Content paths: `./index.html`, `./src/**/*.{js,jsx,ts,tsx}`

### ESLint (`eslint.config.js`)
- Only lints `*.js` and `*.jsx` files (TypeScript files are NOT linted by ESLint)
- TypeScript type checking done separately via `tsc --noEmit`

### Environment Variables (`.env`)
```
VITE_LOCAL_API_URL="http://127.0.0.1:8000"
VITE_PROD_API_URL="https://vistra-m5it.vercel.app"
VITE_USE_DUMMY_MEDICAL=false
VITE_IS_PROD=false
```

### NPM Scripts
| Script | Command |
|--------|---------|
| `dev` | `vite` |
| `build` | `vite build` |
| `lint` | `eslint .` (JS/JSX only) |
| `typecheck` | `tsc --noEmit` |
| `preview` | `vite preview` |

## 4. Directory Tree (`../../frontend/src`)

```
src/
├── main.jsx                      # Entry point: providers + App
├── App.tsx                       # ErrorBoundary + AppRoutes
├── index.css
├── vite-env.d.ts
├── api/
│   ├── axios_client.ts           # Axios instance + auth interceptor + token refresh
│   ├── resource.ts               # listResource, getResource, sendResource helpers
│   ├── errors.ts                 # FastAPIValidationError, FastAPIConflictError
│   ├── auth.api.ts               # login, logout
│   ├── patient.api.ts            # patient CRUD, profiles, medical/dental tabs, attachments, OCR
│   ├── staff.api.ts              # staff CRUD, access control
│   ├── appointments.api.ts       # appointment CRUD
│   ├── dental.api.ts             # dental visit CRUD
│   ├── medical.api.ts            # medical visit CRUD
│   ├── overview.api.ts           # overview stats
│   ├── screening.api.ts          # ML screening prediction
│   ├── email.api.ts              # email send
│   ├── attachments.api.ts        # file upload/download
│   ├── audit.api.ts              # audit logs
│   └── schema/                   # TypeScript interfaces for API contracts
│       ├── ApiResponseSchema.ts
│       ├── FastApiValidationResponse.ts
│       ├── AuthSchema.ts
│       ├── PatientSchema.ts
│       ├── StaffSchema.ts
│       ├── AppointmentSchema.ts
│       ├── DentalSchema.ts
│       ├── MedicalSchema.ts
│       ├── OverviewSchema.ts
│       ├── ScreeningSchema.ts
│       ├── PatientMedicalTabSchema.ts
│       ├── PatientDentalTabSchema.ts
│       ├── FilterSchemaCollection.ts
│       ├── ActivityLogSchema.ts
│       └── AuditSchema.ts
├── config/
│   ├── ApiConfig.ts              # API endpoint definitions (/api/v1 prefix)
│   ├── RoutePaths.ts             # Frontend route path constants
│   ├── PatientRoutes.ts          # Patient navigation config
│   └── Routes.js                 # Admin navigation config
├── context/
│   ├── AuthContext.tsx           # Auth provider (user, isAuthenticated, isStaff, logout)
│   ├── CreatePaginatedContext.tsx# Factory for typed paginated contexts
│   ├── PaginatedContext.ts       # 6 typed contexts (Patient, Appointment, Dental, Medical, etc.)
│   └── TableContext.tsx          # Reusable table pagination/filtering context
├── hooks/
│   ├── UseLogin.ts               # Staff login hook + form validation
│   ├── UsePatientLogin.ts        # Patient login hook + form validation
│   ├── UseLogout.ts              # Session logout
│   ├── UseSidebar.ts             # Sidebar state
│   ├── SavePatient.ts            # Patient save logic
│   ├── StaffInfo.tsx             # Staff info query hook
│   ├── DentalForms.tsx           # Dental form logic
│   ├── Form.ts                   # Generic form helpers
│   ├── Modal.tsx                 # Modal state
│   ├── Debouncer.ts              # useDebounce hook
│   └── query/                    # React Query hooks per domain
│       ├── PatientQuery.ts       # Patient list/detail/mutation hooks
│       ├── StaffQuery.ts         # Staff list/mutation hooks
│       ├── AppointmentQuery.ts   # Appointment hooks
│       ├── DentalQuery.ts        # Dental hooks
│       ├── MedicalQuery.ts       # Medical hooks
│       ├── OverviewQuery.ts      # Overview dashboard hooks
│       ├── ScreeningQuery.ts     # ML screening hook
│       └── visitQuery.ts         # Hook factory functions (createListQueryHook, etc.)
├── repository/                   # View models (API response → UI model)
│   ├── StaffModel.ts
│   ├── PatientModel.ts
│   ├── AppointmentModel.ts
│   ├── DentalModel.ts
│   ├── MedicalModel.ts
│   ├── PatientDentalModel.ts
│   ├── PatientMedicalModel.ts
│   ├── PatientMedicalDentalModel.ts
│   ├── ScreeningModel.ts
│   └── OverviewModel.ts
├── routes/
│   ├── AppRoutes.tsx             # All route definitions (staff + patient + public)
│   ├── ProtectedRoute.tsx        # Staff route guard
│   ├── ProtectedPatientRoute.tsx # Patient route guard + registration status check
│   ├── GuestRoute.tsx            # Redirect authenticated users away from login
│   ├── PublicRoute.tsx           # Redirect unauthenticated users away from public
│   └── RequireModule.tsx         # Staff module permission gate
├── pages/
│   ├── public/                   # Landing page, PageNotFound
│   ├── admin/                    # Staff portal pages
│   │   ├── home, login, overview/
│   │   ├── medical/, dental/, appointments/
│   │   ├── patients/, user_management/
│   │   └── sidebar, navbar
│   └── patient/                  # Patient portal pages
│       ├── login, register, pending/
│       ├── dashboard/, appointments/, medical/, dental/, profile/
│       └── sidebar
├── components/                   # Shared UI components
│   ├── appointments/, dental/, legal/, login/, medical/, notifications/
│   ├── patients/, register/, table/
│   ├── Button.tsx, Card.tsx, Modal.jsx, Filters.tsx, etc.
├── layouts/
│   ├── AdminLayout.tsx           # Staff portal layout (sidebar + header)
│   ├── PatientLayout.tsx         # Patient portal layout (sidebar + header)
│   └── PublicLayout.jsx          # Public landing layout
├── utils/
│   ├── SessionManager.ts         # non-secret user profile state (tokens are httpOnly cookies)
│   ├── syncBus.ts                # Cross-tab sync (BroadcastChannel + storage events)
│   ├── ApiHelper.ts, DateUtils.ts, Formatters.ts, etc.
│   ├── NewPatientUtils.jsx, NewPatientValidation.jsx
│   └── useEditableRows.js, EditableRowsTable.jsx
├── types/
│   ├── Appointment.ts, Dental.ts, Medical.ts, table.ts, types.ts
├── assets/
│   └── images/
└── vite-env.d.ts
```

## 5. Key Architectural Observations

1. **Hybrid language**: Mix of `.tsx`, `.ts`, `.jsx`, `.js` files. ESLint only covers `.js`/`.jsx`; TypeScript files rely on `tsc --noEmit`.
2. **No dedicated test runner**: No Jest, Vitest, or Playwright in `devDependencies`.
3. **No state management library beyond React Query**: No Redux, Zustand, or Context for global UI state (aside from AuthContext and TableContext).
4. **Axios is the HTTP client**: Centralized in `axios_client.ts` (`withCredentials: true`) with automatic cookie-based token refresh on 401 and error mapping (422/409).
5. **React Query v5**: Used for all server state with custom hook factories in `visitQuery.ts`.
6. **Dual portal**: Staff portal (`/staff/*`) and Patient portal (`/patient/*`) with separate layouts and route guards.
7. **Cookie-based authentication (FINDING-H2 fixed)**: Access and refresh tokens are `HttpOnly` cookies set, refreshed and cleared by the backend; page JavaScript never reads them. `SessionManager` persists only the non-secret user profile in localStorage. Bearer auth remains for Postman/mobile.
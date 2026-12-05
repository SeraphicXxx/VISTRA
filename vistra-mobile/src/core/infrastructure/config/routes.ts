// Centralized route definitions, mirroring API_ENDPOINTS pattern.
// All navigation targets should be imported from here rather than using
// hardcoded path strings, so route changes happen in one place.

// [CONSUMED] auth routes
// [CONSUMED] onboarding routes
// [CONSUMED] patient tab routes
// [PLANNED] staff routes not yet implemented

export const ROUTES = {
  // Public / auth routes
  public: {
    index: "/",
    login: "/login",
  },

  // Patient tab group routes
  patient: {
    overview: "/(patient)/overview",
    appointments: "/(patient)/appointments",
    records: "/(patient)/records",
    profile: "/(patient)/profile",
    profileWithVitalsScan: "/(patient)/profile?tab=vitals&scan=true",
  },

  // Dynamic record routes (parameterized)
  record: {
    vitalsPreview: "/record/VitalsPreviewScreen",
    detail: (id: string) => `/record/${id}`,
    dentalDetail: (id: string) => `/dental-record/${id}`,
  },

  // Dynamic appointment routes (parameterized)
  appointment: {
    detail: (id: string) => `/appointment/${id}`,
  },
} as const;

export type RouteKey = keyof typeof ROUTES;

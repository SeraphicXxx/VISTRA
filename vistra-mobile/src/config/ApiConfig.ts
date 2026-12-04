// Backward-compatibility bridge: re-exports from core/infrastructure/config/apiConfig.
// New code should import directly from @/core/infrastructure/config/apiConfig.
export {
    getApiUrl,
    isApiConfigured,
    API_ENDPOINTS,
} from "@/core/infrastructure/config/apiConfig";

// Backward-compatibility bridge: re-exports from core/infrastructure.
// New code should import directly from @/core/infrastructure/*.
export {
    apiClient,
    default as axiosClient,
} from "@/core/infrastructure/http/axiosClient";

export {
    type ValidationError,
    type FastAPIErrorResponse,
    FastAPIValidationError,
    FastAPIConflictError,
} from "@/core/infrastructure/serviceHelpers";

export {
    setTokens,
    clearTokens,
    getStoredAccessToken,
    setUserId,
    getStoredUserId,
    setStoredRole,
    getStoredRole,
    getStoredRefreshToken,
    TOKEN_KEYS,
} from "@/core/infrastructure/storage/secureTokenStore";

export { apiConfigError } from "./configBridge";

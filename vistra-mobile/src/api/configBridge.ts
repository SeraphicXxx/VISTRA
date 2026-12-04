// Backward-compatibility bridge for apiConfigError.
// New code should import isApiConfigured() from @/core/infrastructure/config/apiConfig.
import { getApiUrl } from "@/core/infrastructure/config/apiConfig";

let apiConfigError: Error | null = null;

try {
    getApiUrl();
} catch (error) {
    apiConfigError = error as Error;
}

export { apiConfigError };

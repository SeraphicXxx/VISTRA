// Backward-compatibility bridge: re-exports from core/infrastructure/serviceHelpers.
// New code should import directly from @/core/infrastructure/serviceHelpers.
export {
    ok,
    fail,
    ServiceError,
    normalizeError,
    handleServiceErrors,
} from "@/core/infrastructure/serviceHelpers";

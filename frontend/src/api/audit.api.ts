import { API_ENDPOINTS } from "/@/config/ApiConfig";
import { listResource } from "/@/api/resource";
import { AuditLogResponse, AuditLogFilters } from "/@/api/schema/AuditSchema";

export function fetchAuditLogs(
    filters?: AuditLogFilters,
    signal?: AbortSignal
) {
    return listResource<AuditLogResponse>(
        API_ENDPOINTS.audit.get_logs,
        filters,
        signal,
    );
}

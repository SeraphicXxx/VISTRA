import {ApiResponse} from "/@/api/schema/ApiResponseSchema";
import {getResource} from "/@/api/resource";
import {API_ENDPOINTS} from "/@/config/ApiConfig";
import {OverviewStatsSchema} from "/@/api/schema/OverviewSchema";

export function getOverviewStats(signal?: AbortSignal) {
    return getResource<ApiResponse<OverviewStatsSchema>>(
        API_ENDPOINTS.overview.get_stats,
        signal,
    );
}

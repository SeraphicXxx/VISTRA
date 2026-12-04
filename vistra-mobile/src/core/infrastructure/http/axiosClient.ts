import axios, {
    AxiosError,
    AxiosInstance,
    AxiosRequestConfig,
} from "axios";
import {
    getStoredAccessToken,
    getStoredRefreshToken,
    setTokens,
    clearTokens,
} from "@/core/infrastructure/storage/secureTokenStore";
import {
    API_ENDPOINTS,
    getApiUrl,
} from "@/core/infrastructure/config/apiConfig";
import {
    FastAPIValidationError,
    FastAPIConflictError,
    type ValidationError,
    type FastAPIErrorResponse,
} from "@/core/infrastructure/serviceHelpers";

let refreshPromise: Promise<string> | null = null;

const refreshAccessToken = async (): Promise<string> => {
    if (refreshPromise) {
        return refreshPromise;
    }

    refreshPromise = (async () => {
        const apiUrl = getApiUrl();
        const refreshToken = await getStoredRefreshToken();

        if (!refreshToken) {
            throw new Error("No refresh token available");
        }

        try {
            const response = await axios.post(
                `${apiUrl}${API_ENDPOINTS.auth.refresh_token}`,
                {
                    refresh_token: refreshToken,
                }
            );

            const { access_token, refresh_token } = response.data;

            await setTokens(access_token, refresh_token);

            return access_token;
        } catch {
            await clearTokens();
            throw new Error("Session expired");
        }
    })();

    try {
        return await refreshPromise;
    } finally {
        refreshPromise = null;
    }
};

// ---------------------------------------------------------------------------
// Axios instance
// ---------------------------------------------------------------------------

const axiosClient: AxiosInstance = axios.create({
    headers: {
        "Content-Type": "application/json",
    },
    timeout: 10000,
});

axiosClient.interceptors.request.use(
    async (config) => {
        // Resolved lazily so a missing EXPO_PUBLIC_API_URL shows the
        // configuration screen instead of crashing at module import.
        config.baseURL = config.baseURL || getApiUrl();

        const accessToken = await getStoredAccessToken();

        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// ---------------------------------------------------------------------------
// Response interceptor
// ---------------------------------------------------------------------------

axiosClient.interceptors.response.use(
    (response) => response,

    async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & {
            _retry?: boolean;
        };

        if (
            error.response?.status === 401 &&
            !originalRequest._retry &&
            originalRequest.url !== API_ENDPOINTS.auth.login
        ) {
            originalRequest._retry = true;

            try {
                const accessToken = await refreshAccessToken();

                originalRequest.headers = {
                    ...originalRequest.headers,
                    Authorization: `Bearer ${accessToken}`,
                };

                return axiosClient(originalRequest);
            } catch {
                await clearTokens();
                throw error;
            }
        }

        if (error.response?.status === 422) {
            const data = error.response.data as FastAPIErrorResponse;
            throw new FastAPIValidationError(data);
        }

        if (error.response?.status === 409) {
            const data = error.response.data as { detail: string };
            throw new FastAPIConflictError(data.detail || "Conflict");
        }

        if (error.response?.status === 429) {
            const retryAfter = error.response.headers?.["retry-after"];
            const message = retryAfter
                ? `Too many requests. Please wait ${retryAfter}s before trying again.`
                : "Too many requests. Please try again later.";
            throw new Error(message);
        }

        throw error;
    }
);

// ---------------------------------------------------------------------------
// Public wrapper
// ---------------------------------------------------------------------------

export async function apiClient<T = unknown>(
    endpoint: string,
    options: AxiosRequestConfig = {}
): Promise<{
    response: Awaited<ReturnType<typeof axiosClient>>;
    data: T;
}> {
    const response = await axiosClient({
        url: endpoint,
        ...options,
    });

    return {
        response,
        data: response.data as T,
    };
}

export default axiosClient;

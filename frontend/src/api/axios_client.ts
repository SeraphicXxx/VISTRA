import axios, {AxiosError, AxiosInstance, AxiosRequestConfig,} from "axios";

import {sessionManager} from "/@/utils/SessionManager";
import {API_ENDPOINTS, getApiUrl} from "/@/config/ApiConfig";
import {FastAPIErrorResponse} from "/@/api/schema/FastApiValidationResponse";
import {FastAPIConflictError, FastAPIValidationError} from "/@/api/errors";

const API_URL = getApiUrl();

let refreshPromise: Promise<void> | null = null;

const refreshSession = async (): Promise<void> => {
    if (refreshPromise) {
        return refreshPromise;
    }

    refreshPromise = (async () => {
        try {
            // Access and refresh tokens are httpOnly cookies; the browser
            // sends and rotates them. Nothing to read or store here.
            await axios.post(
                `${API_URL}${API_ENDPOINTS.auth.refresh_token}`,
                undefined,
                {withCredentials: true}
            );
        } catch {
            sessionManager.logout();
            throw new Error("Session expired");
        }
    })();

    try {
        await refreshPromise;
    } finally {
        refreshPromise = null;
    }
};

const axiosClient: AxiosInstance = axios.create({
    baseURL: API_URL,
    // Send the auth cookies on every request.
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
        // Tells the backend this is the browser app: tokens stay in
        // httpOnly cookies and never come back in a response body.
        "X-Auth-Transport": "cookie",
    },
});

/*
 * Response interceptor
 */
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

            await refreshSession();
            return axiosClient(originalRequest);
        }

        if (error.response?.status === 422) {
            const data = error.response.data as FastAPIErrorResponse;
            throw new FastAPIValidationError(data);
        }


        if (error.response?.status === 409) {
            const data = error.response.data as { detail: string };

            throw new FastAPIConflictError(
                data.detail || "Conflict"
            );
        }

        throw error;
    }
);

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

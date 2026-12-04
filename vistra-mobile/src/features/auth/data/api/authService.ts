import { apiClient } from "@/core/infrastructure/http/axiosClient";
import { API_ENDPOINTS } from "@/core/infrastructure/config/apiConfig";
import { handleServiceErrors, ok } from "@/core/infrastructure/serviceHelpers";
import type { LoginResponse } from "@/features/auth/data/dto/LoginResponse.dto";
import type { RefreshResponse } from "@/features/auth/data/dto/RefreshResponse.dto";

export type LogoutResponse = unknown;

export const authService = {
  login: handleServiceErrors<[string, string], LoginResponse>(
    async (identifier: string, password: string) => {
      const { data } = await apiClient<LoginResponse>(
        API_ENDPOINTS.auth.login,
        {
          method: "POST",
          data: { identifier, password },
        }
      );
      return data;
    }
  ),

  refresh: handleServiceErrors<[string], RefreshResponse>(
    async (refreshToken: string) => {
      const { data } = await apiClient<RefreshResponse>(
        API_ENDPOINTS.auth.refresh_token,
        {
          method: "POST",
          data: { refresh_token: refreshToken },
        }
      );
      return data;
    }
  ),

  logout: handleServiceErrors<[], LogoutResponse>(async () => {
    const { data } = await apiClient<LogoutResponse>(
      API_ENDPOINTS.auth.logout,
      {
        method: "POST",
      }
    );
    return data;
  }),
};

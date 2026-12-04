import { useMutation } from "@tanstack/react-query";
import { authService } from "@/features/auth/data/api/authService";
import type { LoginResponse } from "@/features/auth/data/dto/LoginResponse.dto";
import {
  setTokens,
  setUserId,
  setStoredRole,
} from "@/core/infrastructure/storage/secureTokenStore";
import { ServiceError } from "@/core/infrastructure/serviceHelpers";

export function useLogin() {
  return useMutation<LoginResponse, ServiceError, { identifier: string; password: string }>({
    mutationFn: async ({ identifier, password }) => {
      const result = await authService.login(identifier, password);

      if (!result.success) {
        throw new ServiceError(
          result.message,
          result.code,
          result.fieldErrors
        );
      }

      const data = (result as { success: true; data: LoginResponse }).data;
      setTokens(data.access_token, data.refresh_token);

      // Store patient_id (user_id) for fetching patient-scoped data.
      if (data.user?.user_id) {
        await setUserId(data.user.user_id);
      }

      // Store role for role-based navigation.
      if (data.user?.role) {
        await setStoredRole(data.user.role);
      }

      return data;
    },
  });
}

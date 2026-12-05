import { useMutation } from "@tanstack/react-query";
import { authService } from "@/features/auth/data/api/authService";
import { clearTokens } from "@/core/infrastructure/storage/secureTokenStore";
import { queryClient } from "@/app/_layout";
import { router } from "expo-router";
import { ROUTES } from "@/core/infrastructure/config/routes";
import { ServiceError } from "@/core/infrastructure/serviceHelpers";

/**
 * Logout hook.
 *
 * Calls the backend /auth/logout/ endpoint, then unconditionally clears
 * local tokens, clears the React Query cache, and navigates to /login.
 *
 * Even if the backend logout call fails, local session data is still
 * purged so a stranded token can never remain after logout.
 */
export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      const result = await authService.logout();

      if (!result.success) {
        throw new ServiceError(result.message, result.code);
      }

      return result;
    },
    onSuccess: async () => {
      await clearTokens();
      queryClient.clear();
      router.replace(ROUTES.public.login);
    },
    onError: async () => {
      // Backend logout failed — still clear everything locally so the
      // session cannot remain stranded.
      await clearTokens();
      queryClient.clear();
      router.replace(ROUTES.public.login);
    },
  });
}

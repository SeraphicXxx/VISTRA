import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_ENDPOINTS, getApiUrl } from "@/core/infrastructure/config/apiConfig";
import { getStoredAccessToken } from "@/core/infrastructure/storage/secureTokenStore";
import {
  patientService,
  type ProfilePictureUpload,
} from "@/features/patient/data/api/patientService";
import { assertSuccess } from "@/features/patient/application/assertSuccess";

export type ProfilePictureSource = {
  uri: string;
  headers: Record<string, string>;
};

/**
 * The image endpoint requires the bearer token, so the header is handed to
 * the image component rather than fetched through the axios client.
 */
export function useProfilePictureSource() {
  return useQuery({
    queryKey: ["patient", "profile-picture", "source"],
    queryFn: async (): Promise<ProfilePictureSource | null> => {
      const token = await getStoredAccessToken();
      if (!token) return null;

      // The version keeps every avatar using this hook in sync after an
      // upload: invalidating the query yields a new URI, so the image reloads
      // instead of being served from the image cache.
      return {
        uri: `${getApiUrl()}${API_ENDPOINTS.profilePicture.get_me}?v=${Date.now()}`,
        headers: { Authorization: `Bearer ${token}` },
      };
    },
  });
}

export function useUploadProfilePicture() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (uri: string) => {
      const result = await patientService.uploadProfilePicture(uri);
      return assertSuccess<ProfilePictureUpload>(result as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient", "profile-picture"] });
    },
  });
}

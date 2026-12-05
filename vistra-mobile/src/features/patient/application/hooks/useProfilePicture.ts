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
  /** Bumped after an upload so mounted avatars reload the image. */
  version: number;
};

// Kept outside the query cache so refetches (to pick up a refreshed token)
// retain the version that invalidates the image cache.
let pictureVersion = 0;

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

      return {
        uri: `${getApiUrl()}${API_ENDPOINTS.profilePicture.get_me}`,
        headers: { Authorization: `Bearer ${token}` },
        version: pictureVersion,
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
      pictureVersion += 1;
      queryClient.invalidateQueries({ queryKey: ["patient", "profile-picture"] });
    },
  });
}

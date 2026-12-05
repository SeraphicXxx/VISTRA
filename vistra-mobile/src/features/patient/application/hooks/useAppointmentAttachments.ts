import { useMutation, useQuery } from "@tanstack/react-query";
import { API_ENDPOINTS, getApiUrl } from "@/core/infrastructure/config/apiConfig";
import { ServiceError } from "@/core/infrastructure/serviceHelpers";
import { getStoredAccessToken } from "@/core/infrastructure/storage/secureTokenStore";
import {
  attachmentService,
  type AttachmentRecord,
} from "@/features/patient/data/api/attachmentService";
import { assertSuccess } from "@/features/patient/application/assertSuccess";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export function useAppointmentAttachments(appointmentId?: string) {
  return useQuery({
    queryKey: ["patient", "attachments", appointmentId],
    enabled: Boolean(appointmentId),
    queryFn: async () => {
      const numericId = Number(appointmentId);
      if (!Number.isFinite(numericId)) return [];

      const result = await attachmentService.getAppointmentAttachments(numericId);
      return assertSuccess<AttachmentRecord[]>(result as any);
    },
  });
}

/**
 * The download endpoint is authenticated, so the file is fetched with the
 * bearer token and then handed to the system share/open sheet.
 */
export function useDownloadAttachment() {
  return useMutation({
    mutationFn: async (attachment: AttachmentRecord) => {
      const token = await getStoredAccessToken();
      if (!token) throw new ServiceError("Please sign in again.");

      if (!(await Sharing.isAvailableAsync())) {
        throw new ServiceError("Opening files is not available on this device.");
      }

      // A cache file per attachment id keeps names unique and safe.
      const fileName = attachment.file_name.replace(/[^\w.-]+/g, "_");
      const file = await File.downloadFileAsync(
        `${getApiUrl()}${API_ENDPOINTS.attachment.download(attachment.id)}`,
        new File(Paths.cache, `${attachment.id}-${fileName}`),
        {
          headers: { Authorization: `Bearer ${token}` },
          idempotent: true,
        }
      );

      await Sharing.shareAsync(file.uri, {
        mimeType: attachment.mime_type,
        dialogTitle: attachment.file_name,
      });
    },
  });
}

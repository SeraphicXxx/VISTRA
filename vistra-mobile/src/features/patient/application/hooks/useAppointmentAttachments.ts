import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { API_ENDPOINTS, getApiUrl } from "@/core/infrastructure/config/apiConfig";
import { ServiceError } from "@/core/infrastructure/serviceHelpers";
import { getStoredAccessToken } from "@/core/infrastructure/storage/secureTokenStore";
import {
  attachmentService,
  type AttachmentRecord,
} from "@/features/patient/data/api/attachmentService";
import type { AppointmentAttachmentDraft } from "@/features/patient/domain/models/appointment";
import { assertSuccess } from "@/features/patient/application/assertSuccess";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export function usePatientAttachments() {
  return useQuery({
    queryKey: ["patient", "attachments"],
    queryFn: async () => {
      const result = await attachmentService.getMyAttachments();
      return assertSuccess<AttachmentRecord[]>(result as any);
    },
  });
}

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
 * Uploads files to an existing appointment. Each failure is collected so the
 * caller can keep the file for a retry instead of losing it.
 */
export function useUploadAppointmentAttachments(appointmentId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (files: AppointmentAttachmentDraft[]) => {
      const numericId = Number(appointmentId);
      if (!Number.isFinite(numericId)) {
        throw new ServiceError("Appointment not found.");
      }

      const failed: AppointmentAttachmentDraft[] = [];
      for (const file of files) {
        const result = await attachmentService.uploadAppointmentAttachment({
          ...file,
          appointmentId: numericId,
        });
        if (!result.success) failed.push(file);
      }

      return failed;
    },
    onSuccess: () => {
      // Prefix key: refreshes the appointment list and the results tab.
      void queryClient.invalidateQueries({
        queryKey: ["patient", "attachments"],
      });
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

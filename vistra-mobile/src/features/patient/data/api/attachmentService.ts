import { apiClient } from "@/core/infrastructure/http/axiosClient";
import { API_ENDPOINTS } from "@/core/infrastructure/config/apiConfig";
import { handleServiceErrors } from "@/core/infrastructure/serviceHelpers";
import type { AppointmentAttachmentDraft } from "@/features/patient/domain/models/appointment";

/**
 * Row from PATIENT_ATTACHMENTS.
 */
export type AttachmentRecord = {
  id: string;
  patient_id: string;
  appointment_id: number | null;
  uploaded_by: string;
  category: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  created_at: string;
};

export type UploadAppointmentAttachmentInput = AppointmentAttachmentDraft & {
  appointmentId: number;
};

export const attachmentService = {
  getMyAttachments: handleServiceErrors<[], AttachmentRecord[]>(async () => {
    const { data } = await apiClient<{
      success: boolean;
      data: AttachmentRecord[];
    }>(API_ENDPOINTS.attachment.get_my);
    return data.data;
  }),

  getAppointmentAttachments: handleServiceErrors<[number], AttachmentRecord[]>(
    async (appointmentId) => {
      const { data } = await apiClient<{
        success: boolean;
        data: AttachmentRecord[];
      }>(
        `${API_ENDPOINTS.attachment.get_my}?appointment_id=${appointmentId}`
      );
      return data.data;
    }
  ),

  uploadAppointmentAttachment: handleServiceErrors<
    [UploadAppointmentAttachmentInput],
    AttachmentRecord
  >(async ({ appointmentId, uri, name, mimeType }) => {
    const formData = new FormData();
    // Laboratory result accepts images and PDFs, which matches what the
    // Fit to Work booking flow allows patients to attach.
    formData.append("category", "laboratory_result");
    formData.append("file", { uri, name, type: mimeType } as unknown as Blob);
    formData.append("appointment_id", String(appointmentId));

    const { data } = await apiClient<{
      success: boolean;
      data: AttachmentRecord;
    }>(API_ENDPOINTS.attachment.patient_upload, {
      method: "POST",
      data: formData,
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
    });

    return data.data;
  }),
};

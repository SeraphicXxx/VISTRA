import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  patientService,
  mapBackendAppointment,
  type BackendAppointment,
  type BackendVitalSigns,
  type DentalRecordDetail,
  type DentalTabVisit,
  type MedicalRecordDetail,
  type MedicalTabVisit,
} from "@/features/patient/data/api/patientService";
import { mapBackendVitalSignsToVitalSigns } from "@/features/patient/data/api/vitalsService";
import { ServiceError } from "@/core/infrastructure/serviceHelpers";
import { getStoredUserId } from "@/core/infrastructure/storage/secureTokenStore";
import { assertSuccess } from "@/features/patient/application/assertSuccess";
import { toScheduledRange } from "@/features/patient/application/appointmentSchedule";
import { attachmentService } from "@/features/patient/data/api/attachmentService";
import { stagePendingAttachments } from "@/features/patient/application/pendingAttachments";
import type {
  AppointmentAttachmentDraft,
  AppointmentDraft,
} from "@/features/patient/domain/models/appointment";
export function usePatientAppointments() {
  return useQuery({
    queryKey: ["patient", "appointments"],
    queryFn: async () => {
      const result = await patientService.getMyAppointments();
      const data = assertSuccess<BackendAppointment[]>(result as any);
      return data.map(mapBackendAppointment);
    },
  });
}

export function usePatientAppointment(appointmentId: string) {
  return useQuery({
    queryKey: ["patient", "appointment", appointmentId],
    queryFn: async () => {
      const result = await patientService.getAppointmentById(appointmentId);
      return mapBackendAppointment(assertSuccess<BackendAppointment>(result as any));
    },
    enabled: Boolean(appointmentId),
  });
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: AppointmentDraft) => {
      const patientId = await getStoredUserId();
      if (!patientId) {
        throw new ServiceError(
          "Patient session not found. Please sign in again."
        );
      }

      const range = toScheduledRange(draft.dayIso, draft.time);
      const result = await patientService.createAppointment({
        patient_id: patientId,
        ...range,
        reason: draft.reason,
        location: "Clinic",
      });

      const appointment = assertSuccess<BackendAppointment>(result as any);

      // Attachments need the appointment id, so they follow the create.
      // A failed upload must not lose the appointment that was just booked.
      const failedAttachments: string[] = [];
      const failedDrafts: AppointmentAttachmentDraft[] = [];
      for (const file of draft.attachments ?? []) {
        const uploadResult = await attachmentService.uploadAppointmentAttachment({
          ...file,
          appointmentId: appointment.id,
        });
        if (!uploadResult.success) {
          failedAttachments.push(file.name);
          failedDrafts.push(file);
        }
      }

      // Keep the files so the detail screen can offer a retry after the toast.
      try {
        await stagePendingAttachments(appointment.id, failedDrafts);
      } catch {
        // Losing a retry copy must not fail a booking that already exists.
      }

      return { appointment, failedAttachments };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patient", "appointments"] });
    },
  });
}

export function usePatientLatestVitalSigns() {
  return useQuery({
    queryKey: ["patient", "latest-vital-signs"],
    queryFn: async () => {
      const result = await patientService.getLatestVitalSigns();
      if (!result.success) {
        return null;
      }
      const data = (result as { success: true; data: BackendVitalSigns }).data;
      return mapBackendVitalSignsToVitalSigns(data);
    },
    refetchOnWindowFocus: false,
  });
}

export type RecentVisit = {
  id: string;
  complaint: string;
  doctor: string;
  date: string;
  treatmentType: string;
};

export function usePatientMedicalDentalSummary() {
  return useQuery({
    queryKey: ["patient", "medical-dental-summary"],
    queryFn: async () => {
      const result = await patientService.getMedicalDentalSummary();
      const data = assertSuccess<{
        medical: {
          id: number | string;
          date: string;
          title: string;
          notes?: string | null;
          provider?: string | null;
        }[];
        dental: {
          id: number | string;
          date: string;
          title: string;
          notes?: string | null;
          provider?: string | null;
        }[];
      }>(result as any);

      const medical: RecentVisit[] = (data.medical ?? []).map((m) => ({
        id: String(m.id),
        complaint: m.title,
        doctor: m.provider ?? "Clinic",
        date: m.date,
        treatmentType: "Medical",
      }));

      const dental: RecentVisit[] = (data.dental ?? []).map((d) => ({
        id: String(d.id),
        complaint: d.title,
        doctor: d.provider ?? "Clinic",
        date: d.date,
        treatmentType: "Dental",
      }));

      return [...medical, ...dental]
        .sort(
          (a, b) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
        )
        .slice(0, 6);
    },
  });
}

export function usePatientMedicalTab() {
  return useQuery({
    queryKey: ["patient", "medical-tab"],
    queryFn: async () => {
      const result = await patientService.getMedicalTab();
      return assertSuccess<MedicalTabVisit[]>(result as any);
    },
  });
}

export function usePatientDentalTab() {
  return useQuery({
    queryKey: ["patient", "dental-tab"],
    queryFn: async () => {
      const result = await patientService.getDentalTab();
      return assertSuccess<DentalTabVisit[]>(result as any);
    },
  });
}

export function usePatientMedicalRecord(medicalId: string) {
  return useQuery({
    queryKey: ["patient", "medical-record", medicalId],
    queryFn: async () => {
      const result = await patientService.getMedicalRecord(medicalId);
      return assertSuccess<MedicalRecordDetail>(result as any);
    },
    enabled: Boolean(medicalId),
  });
}

export function usePatientDentalRecord(dentalId: string) {
  return useQuery({
    queryKey: ["patient", "dental-record", dentalId],
    queryFn: async () => {
      const result = await patientService.getDentalRecord(dentalId);
      return assertSuccess<DentalRecordDetail>(result as any);
    },
    enabled: Boolean(dentalId),
  });
}

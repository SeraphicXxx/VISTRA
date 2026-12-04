import { apiClient } from "@/core/infrastructure/http/axiosClient";
import { getStoredUserId } from "@/core/infrastructure/storage/secureTokenStore";
import { API_ENDPOINTS } from "@/core/infrastructure/config/apiConfig";
import { handleServiceErrors, ok } from "@/core/infrastructure/serviceHelpers";

export interface CreateVitalSignsRequest {
  patient_id: string;
  height?: number;
  weight?: number;
  temperature?: number;
  heart_rate?: number;
  spo2?: number;
  recorded_at?: string;
}

export interface BackendVitalSigns extends CreateVitalSignsRequest {
  id: number;
  recorded_at: string;
}
/**
 * Shape returned by the patient_summary view (GET /patients/profiles/{id}/).
 * Columns depend on the DB view; fields are optional with safe fallbacks.
 */
export type PatientProfileSummary = {
  patient_id: string;
  first_name?: string;
  last_name?: string;
  age?: number;
  sex?: string;
  civil_status?: string;
  course?: string;
  medical_status?: string;
  dental_status?: string;
  [key: string]: unknown;
};

/**
 * Shape returned by the patient_medical_dental_summary view.
 */
export type MedicalDentalSummary = {
  patient_id: string;
  medical: Array<{
    id: number;
    date: string;
    title: string;
    notes?: string | null;
    staff_id?: string | null;
    provider?: string | null;
  }>;
  dental: Array<{
    id: number;
    date: string;
    title: string;
    notes?: string | null;
    staff_id?: string | null;
    provider?: string | null;
  }>;
  [key: string]: unknown;
};

/**
 * Backend paginated appointment response (GET /appointments/).
 */
export type BackendAppointmentResponse = {
  items: BackendAppointment[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
};

/**
 * Backend appointment row (GET /appointments/ items[]).
 */
export type BackendAppointment = {
  id: number;
  patient_id: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string;
  reason?: string | null;
  location?: string | null;
  staff_id?: string | null;
  notes?: string | null;
};

/**
 * Mobile-friendly appointment used by overview/appointments screens.
 */
export type MobileAppointment = {
  id: string;
  type: string;
  doctor: string;
  date: string;
  time: string;
  status: "pending" | "upcoming" | "completed" | "declined";
  reason?: string;
};

export const patientService = {
  getProfile: handleServiceErrors<[], PatientProfileSummary>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: PatientProfileSummary;
      }>(API_ENDPOINTS.patient.get_my_profile);
      return data.data;
    }
  ),

  getAppointments: handleServiceErrors<[], BackendAppointment[]>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: BackendAppointmentResponse;
      }>(API_ENDPOINTS.appointment.get_appointment);
      return data.data.items;
    }
  ),

  getMyAppointments: handleServiceErrors<[], BackendAppointment[]>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: BackendAppointmentResponse;
      }>(API_ENDPOINTS.appointment.get_appointment_me);
      return data.data.items;
    }
  ),

  getMedicalDentalSummary: handleServiceErrors<[], MedicalDentalSummary>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: MedicalDentalSummary;
      }>(API_ENDPOINTS.patient.get_medical_dental_summary);
      return data.data;
    }
  ),

  createVitalSigns: handleServiceErrors<
      [CreateVitalSignsRequest],
      BackendVitalSigns
  >(async (payload) => {
    const { data } = await apiClient<{
      success: boolean;
      data: BackendVitalSigns;
    }>(API_ENDPOINTS.vitalSigns.create, {
      method: "POST",
      data: payload,
    });

    return data.data;
  }),

  getLatestVitalSigns: handleServiceErrors<[], BackendVitalSigns | null>(
    async () => {
      const patientId = await getStoredUserId();
      if (!patientId) throw new Error("No patient ID stored");
      const { data } = await apiClient<{
        success: boolean;
        data: BackendVitalSigns;
      }>(API_ENDPOINTS.vitalSigns.get_latest(patientId));
      return data.data;
    }
  ),
};

/**
 * Map a backend appointment row to the mobile appointment shape.
 */
export function mapBackendAppointment(
  a: BackendAppointment
): MobileAppointment {
  const start = new Date(a.scheduled_start);
  const statusMap: Record<string, MobileAppointment["status"]> = {
    pending: "pending",
    confirmed: "upcoming",
    upcoming: "upcoming",
    completed: "completed",
    declined: "declined",
  };

  return {
    id: String(a.id),
    type: a.reason || "Medical check-up",
    doctor: "Clinic",
    date: start.toISOString(),
    time: start.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    status: statusMap[a.status] ?? "pending",
    reason: a.reason ?? undefined,
  };
}

export { ok };

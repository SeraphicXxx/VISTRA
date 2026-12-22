import { apiClient } from "@/core/infrastructure/http/axiosClient";
import { getStoredUserId } from "@/core/infrastructure/storage/secureTokenStore";
import { API_ENDPOINTS } from "@/core/infrastructure/config/apiConfig";
import { handleServiceErrors } from "@/core/infrastructure/serviceHelpers";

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

export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
};

/**
 * Shape returned by the patient_summary view (GET /patients/profiles/me/).
 * Columns depend on the DB view; fields are optional with safe fallbacks.
 */
export type PatientProfileSummary = {
  patient_id: string;
  patient_name?: string;
  first_name?: string;
  last_name?: string;
  birthday?: string;
  age?: number;
  sex?: string;
  civil_status?: string;
  mobile_number?: string;
  address?: string;
  barangay?: string;
  course?: string;
  school_year?: string;
  section?: string;
  department?: string;
  position?: string;
  medical_status?: string;
  dental_status?: string;
  [key: string]: unknown;
};

/**
 * Shape returned by the patient_medical_dental_summary view.
 */
export type MedicalDentalSummary = {
  patient_id: string;
  medical: {
    id: number;
    date: string;
    title: string;
    notes?: string | null;
    staff_id?: string | null;
    provider?: string | null;
  }[];
  dental: {
    id: number;
    date: string;
    title: string;
    notes?: string | null;
    staff_id?: string | null;
    provider?: string | null;
  }[];
  [key: string]: unknown;
};

/**
 * Row from the MEDICAL_HISTORY table (GET /patients/record/medical-history/).
 */
export type MedicalHistoryRecord = {
  id?: number;
  patient_id?: string;
  hospitalization_operation?: string | null;
  hospitalization_year?: string | number | null;
  diagnosis?: string | null;
  allergy_medicine?: string | null;
  allergy_food?: string | null;
  smoking?: boolean | null;
  vaping?: boolean | null;
  alcohol_intake?: boolean | null;
  last_menstrual_period?: string | null;
  family_planning_method?: string | null;
};

/**
 * Row from the FAMILY_MEDICAL_HISTORY table
 * (GET /patients/record/family-history/). The live table stores the list
 * of conditions in one jsonb column, conditions.
 */
export type FamilyHistoryRecord = {
  conditions?: string[] | null;
};

/**
 * Row from the patient_medical_tab view.
 */
export type MedicalTabVisit = {
  id: number;
  patient_id: string;
  patient_name: string;
  course: string | null;
  visit_date: string;
  staff_id: string | null;
  doctor: string | null;
  status: string;
  treatment_type: string | null;
  complaint: string;
  treatment: string;
};

/**
 * Row from the patient_dental_tab view.
 */
export type MedicalRecordDetail = {
  medical_visit_id: string;
  patient_name: string;
  patient_id: string;
  age?: string | null;
  sex?: string | null;
  course?: string | null;
  type?: string | null;
  status: string;
  visit_date: string;
  complaint?: string | null;
  treatment?: string | null;
  treatment_type?: string | null;
  staff_name?: string | null;
};

export type DentalToothRecord = {
  id: number;
  tooth_number: number;
  dentition: "permanent" | "temporary" | null;
  condition: string;
  notes?: string | null;
};

export type DentalRecordDetail = {
  dental_visit_id: string;
  patient_name: string;
  patient_id: string;
  status: string;
  dental_visit_date: string;
  floss?: string | null;
  brush_frequency?: string | null;
  calculus?: string | null;
  medication?: string | null;
  notes?: string | null;
  tooth_records: DentalToothRecord[];
};

export type DentalTabVisit = {
  id: number;
  patient_id: string;
  patient_name: string;
  course: string | null;
  visit_date: string;
  staff_id: string | null;
  dentist: string | null;
  status: string;
  calculus: string | null;
  medication: string | null;
  notes: string | null;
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
 * Payload for POST /appointments/.
 */
export type CreateAppointmentPayload = {
  patient_id: string;
  scheduled_start: string;
  scheduled_end: string;
  reason?: string;
  location?: string;
  notes?: string;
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

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export type ProfilePictureUpload = { path: string };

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

  getMedicalHistory: handleServiceErrors<[], MedicalHistoryRecord>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: MedicalHistoryRecord;
      }>(API_ENDPOINTS.patient.get_patient_medical_history);
      return data.data;
    }
  ),

  getFamilyHistory: handleServiceErrors<[], FamilyHistoryRecord>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: FamilyHistoryRecord;
      }>(API_ENDPOINTS.patient.get_patient_family_history);
      return data.data;
    }
  ),

  getMyAppointments: handleServiceErrors<[], BackendAppointment[]>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: PaginatedResponse<BackendAppointment>;
      }>(API_ENDPOINTS.appointment.get_appointment_me);
      return data.data.items;
    }
  ),

  getAppointmentById: handleServiceErrors<[string], BackendAppointment>(
    async (appointmentId) => {
      const patientId = await getStoredUserId();
      if (!patientId) throw new Error("No patient ID stored");
      const { data } = await apiClient<{
        success: boolean;
        data: BackendAppointment;
      }>(
        API_ENDPOINTS.appointment.get_appointment_by_id(
          patientId,
          appointmentId
        )
      );
      return data.data;
    }
  ),

  createAppointment: handleServiceErrors<
    [CreateAppointmentPayload],
    BackendAppointment
  >(async (payload) => {
    const { data } = await apiClient<{
      success: boolean;
      data: BackendAppointment;
    }>(API_ENDPOINTS.appointment.create_appointment, {
      method: "POST",
      data: payload,
    });
    return data.data;
  }),

  getMedicalDentalSummary: handleServiceErrors<[], MedicalDentalSummary>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: MedicalDentalSummary;
      }>(API_ENDPOINTS.patient.get_medical_dental_summary);
      return data.data;
    }
  ),

  getMedicalTab: handleServiceErrors<[], MedicalTabVisit[]>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: PaginatedResponse<MedicalTabVisit>;
      }>(API_ENDPOINTS.patient.get_patient_medical_tab);
      return data.data.items;
    }
  ),

  getMedicalRecord: handleServiceErrors<[string], MedicalRecordDetail>(
    async (medicalId) => {
      const { data } = await apiClient<{
        success: boolean;
        data: MedicalRecordDetail;
      }>(API_ENDPOINTS.patient.get_patient_medical_record(medicalId));
      return data.data;
    }
  ),

  getDentalRecord: handleServiceErrors<[string], DentalRecordDetail>(
    async (dentalId) => {
      const { data } = await apiClient<{
        success: boolean;
        data: DentalRecordDetail;
      }>(API_ENDPOINTS.patient.get_patient_dental_record(dentalId));
      return data.data;
    }
  ),

  getDentalTab: handleServiceErrors<[], DentalTabVisit[]>(
    async () => {
      const { data } = await apiClient<{
        success: boolean;
        data: PaginatedResponse<DentalTabVisit>;
      }>(API_ENDPOINTS.patient.get_patient_dental_tab);
      return data.data.items;
    }
  ),

  createVitalSigns: handleServiceErrors<
      [CreateVitalSignsRequest],
      BackendVitalSigns
  >(async (payload) => {
    const { data } = await apiClient<{
      success: boolean;
      data: BackendVitalSigns;
    }>(API_ENDPOINTS.vitals.create, {
      method: "POST",
      data: payload,
    });

    return data.data;
  }),

  uploadProfilePicture: handleServiceErrors<[string], ProfilePictureUpload>(
    async (uri) => {
      const extension = uri.split(".").pop()?.toLowerCase() ?? "jpg";
      const formData = new FormData();
      formData.append("file", {
        uri,
        name: `profile.${extension}`,
        type: MIME_BY_EXTENSION[extension] ?? "image/jpeg",
      } as unknown as Blob);

      const { data } = await apiClient<{
        success: boolean;
        data: ProfilePictureUpload;
      }>(API_ENDPOINTS.profilePicture.upload, {
        method: "POST",
        data: formData,
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      });

      return data.data;
    }
  ),

  getLatestVitalSigns: handleServiceErrors<[], BackendVitalSigns | null>(
    async () => {
      const patientId = await getStoredUserId();
      if (!patientId) throw new Error("No patient ID stored");
      const { data } = await apiClient<{
        success: boolean;
        data: BackendVitalSigns;
      }>(API_ENDPOINTS.vitals.get_latest(patientId));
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

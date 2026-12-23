import type {components} from "/@/api/schema/generated";

export type Sex = components["schemas"]["Sex"];
export type CivilStatus = components["schemas"]["CivilStatus"];
export type CreatePatientRequest = components["schemas"]["CreatePatientRequest"];

export interface PatientProfile {
    id: string
    patient_id: string
    created_at: string
    first_name: string
    middle_name?: string
    last_name: string
    birthday: string
    age: number
    sex: string
    complete_address: string
    barangay: string
    civil_status: string
    course?: string
    contact_no?: string
    school_year?: string
    department?: string
    section?: string
    person_type: string
    last_visit: string
}

export interface PatientRecord {
    id: number;
    date: string;
    title: string;
    notes: string | null;
    staff_id: string;
    provider: string;
}

export type UpdatePatientProfileRequest = components["schemas"]["UpdatePatientProfileRequest"];
export type RegistrationReviewRequest = components["schemas"]["RegistrationReviewRequest"];

export interface PatientInfo {
    patient_id: string;
    patient_name: string;
    course?: string;
    department?: string;
    school_year?: string;
    birthday?: string;
    age?: number;
    sex?: string;
    civil_status?: string;
    mobile_number?: string;
    barangay?: string;
    address?: string;
    emergency_name?: string;
    emergency_relation?: string;
    emergency_phone?: string;
    appointment: PatientRecord[];
    medical: PatientRecord[];
    dental: PatientRecord[];
}

// Row from GET /patients/registrations. Its supabase relations
// (PATIENT_PROFILE, MEDICAL_HISTORY, ...) are covered by the index signature.
export interface PatientRegistration {
    patient_id: string;
    registration_status: string;
    [key: string]: unknown;
}

// Row from GET /patients/registration-status for the signed-in patient.
export interface RegistrationStatus {
    registration_status?: string;
    rejection_reason?: string | null;
}

// Row from GET /patients/record/medical-history/ (MEDICAL_HISTORY table).
export interface MedicalHistory {
    hospitalization_operation: string | null;
    hospitalization_year: string | null;
    diagnosis: string | null;
    allergy_medicine: string | null;
    allergy_food: string | null;
    smoking: boolean | null;
    vaping: boolean | null;
    alcohol_intake: boolean | null;
    last_menstrual_period: string | null;
    family_planning_method: string | null;
}

// Row from GET /patients/record/family-history/. The live table has one
// jsonb column, conditions, that holds the list of conditions.
export interface FamilyHistory {
    conditions: string[] | null;
}

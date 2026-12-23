export interface MedicalVisitSchema {
    id: number;
    patient_id: string;
    patient_name: string;
    course: string;
    visit_date: string;
    staff_id: string;
    status: string;
    type: string;
}

export interface MedicalRecordDetailSchema {
    medical_visit_id: string;
    patient_name: string;
    patient_id: string;
    status: string;
    course: string | null;
    year_section: string | null;
    age: string | null;
    sex: string | null;
    civil_status: string | null;
    birthday: string | null;
    address: string | null;
    barangay: string | null;
    mobileNumber: string | null;
    staff_name: string | null;
    visit_date: string | null;
    complaint: string | null;
    treatment: string | null;
    treatment_type: string | null;
}

import type {components} from "/@/api/schema/generated";

export type MedicalVisitStatus = components["schemas"]["MedicalVisitStatus"];
export type MedicalVisitType = components["schemas"]["MedicalVisitType"];
export type MedicalTreatmentType = components["schemas"]["MedicalTreatmentType"];

export type MedicalVisitCreateRequest = components["schemas"]["MedicalVisitCreateRequest"];

export interface CreateMedicalVisitResponse {
    success: boolean;
    medical_visit_id?: number;
    error?: string;
}

export type MedicalVisitUpdateRequest = components["schemas"]["MedicalVisitUpdateRequest"];

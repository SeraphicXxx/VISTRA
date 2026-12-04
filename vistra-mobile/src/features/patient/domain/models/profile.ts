export type PatientClassification = "student" | "faculty" | "staff";

export type ProfileTabId =
  | "personal"
  | "medical"
  | "family"
  | "vitals"
  | "results"
  | "risk";

export interface PersonalInfo {
  name: string;
  classification: PatientClassification;
  patient_id: string;
  birthday: string;
  age: number;
  sex: string;
  civil_status: string;
  mobile_number: string;
  address: string;
  barangay: string;
  course?: string;
  year?: string;
  section?: string;
  department?: string;
  position?: string;
}

export interface MedicalHistory {
  hospitalization_year: string;
  diagnosis: string;
  allergy_medicine: string;
  allergy_food: string;
  smoking: string;
  vaping: string;
  alcohol_intake: string;
  last_menstrual_period: string;
  family_planning_method: string;
}

export interface FamilyHistory {
  family_history: string[];
  family_history_others: string;
}


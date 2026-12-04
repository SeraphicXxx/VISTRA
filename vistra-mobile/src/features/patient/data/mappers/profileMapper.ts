import type {
  FamilyHistoryRecord,
  MedicalHistoryRecord,
  PatientProfileSummary,
} from "@/features/patient/data/api/patientService";
import type {
  FamilyHistory,
  MedicalHistory,
  PersonalInfo,
} from "@/features/patient/domain/models/profile";

const text = (value: unknown, fallback = "—"): string =>
  value === null || value === undefined || value === "" ? fallback : String(value);

const yesNo = (value: boolean | null | undefined): string =>
  value === null || value === undefined ? "—" : value ? "Yes" : "No";

// The DB stores placeholders such as "N\A" for an unset date.
const dateText = (value: unknown): string => {
  const raw = text(value, "");
  return /^n[\\/]?a$/i.test(raw) ? "" : raw;
};

export function mapProfileSummaryToPersonal(
  summary: PatientProfileSummary
): PersonalInfo {
  return {
    name: text(summary.patient_name, "Patient"),
    classification: summary.course ? "student" : summary.department ? "faculty" : "student",
    patient_id: text(summary.patient_id, "--"),
    birthday: text(summary.birthday, ""),
    age: summary.age ?? 0,
    sex: text(summary.sex),
    civil_status: text(summary.civil_status),
    mobile_number: text(summary.mobile_number),
    address: text(summary.address),
    barangay: text(summary.barangay),
    course: summary.course ?? undefined,
    year: summary.school_year ?? undefined,
    section: summary.section ?? undefined,
    department: summary.department ?? undefined,
    position: summary.position ?? undefined,
  };
}

export function mapMedicalHistoryRecord(
  record: MedicalHistoryRecord
): MedicalHistory {
  return {
    hospitalization_year: text(record.hospitalization_year, ""),
    diagnosis: text(record.diagnosis),
    allergy_medicine: text(record.allergy_medicine),
    allergy_food: text(record.allergy_food),
    smoking: yesNo(record.smoking),
    vaping: yesNo(record.vaping),
    alcohol_intake: yesNo(record.alcohol_intake),
    last_menstrual_period: dateText(record.last_menstrual_period),
    family_planning_method: text(record.family_planning_method),
  };
}

export function mapFamilyHistoryRecord(
  record: FamilyHistoryRecord
): FamilyHistory {
  const conditions = text(record.condition, "")
    .split(",")
    .map((condition) => condition.trim())
    .filter(Boolean);

  return {
    family_history: conditions,
    family_history_others: text(record.other_condition),
  };
}

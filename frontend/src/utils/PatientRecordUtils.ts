import type { PatientRecordTab } from "/@/types/types";
import type { PatientInfo, UpdatePatientProfileRequest } from "/@/api/schema/PatientSchema";
import { CIVIL_STATUS_OPTIONS, SEX_OPTIONS } from "/@/types/Patient";
import { toOption } from "/@/utils/Options";

export const RECORD_TABS: { key: PatientRecordTab; label: string }[] = [
  { key: "medical", label: "Medical" },
  { key: "dental", label: "Dental" },
  { key: "appointment", label: "Appointments" },
];

/* ---------- Debugging ---------- */

/** Prints only in development. Usage: debugLog("payload", payload) */
export function debugLog(label: string, data: unknown): void {
  if (import.meta.env.DEV) {
    console.log(`[PatientRecord] ${label}`, data);
  }
}

/* ---------- Patient helpers ---------- */

export function isStudentPatient(patient?: PatientInfo): boolean {
  return Boolean(patient?.course || patient?.school_year);
}

export function getAffiliation(patient?: PatientInfo): string | null | undefined {
  if (!patient) return undefined;

  return isStudentPatient(patient)
    ? [patient.course, patient.school_year].filter(Boolean).join(" • ")
    : patient.department;
}

export function sortRecordsByDate<T extends { date: string }>(
  records: readonly T[] | undefined
): T[] {
  return [...(records ?? [])].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

/* ---------- Edit form ---------- */

export interface PatientEditForm {
  name: string;
  studentId: string;
  yearSection: string;
  age: string;
  sex: string;
  civilStatus: string;
  birthday: string;
  mobileNumber: string;
  barangay: string;
  address: string;
}

export function buildEditForm(patient?: PatientInfo): PatientEditForm {
  return {
    name: patient?.patient_name ?? "",
    studentId: patient?.patient_id ?? "",
    yearSection: patient?.school_year ?? "",
    age: String(patient?.age ?? ""),
    sex: patient?.sex ?? "",
    civilStatus: patient?.civil_status ?? "",
    birthday: patient?.birthday ?? "",
    mobileNumber: patient?.mobile_number ?? "",
    barangay: patient?.barangay ?? "",
    address: patient?.address ?? "",
  };
}

/*
 * Map the edit-modal form (UI field names) to the PATCH
 * /patients/{id}/ payload (API field names), including only
 * changed, non-blank values. name/studentId/yearSection are
 * display-only: the endpoint does not accept them.
 */
export function buildProfilePayload(
  form: Partial<PatientEditForm>,
  patient: PatientInfo | undefined
): UpdatePatientProfileRequest {
  const text = (value: string | undefined): string | undefined => {
    const trimmed = (value ?? "").trim();
    return trimmed || undefined;
  };

  const changed = (next: string | undefined, current: unknown): boolean =>
    next !== undefined && next !== String(current ?? "");

  const payload: UpdatePatientProfileRequest = {};
  const birthday = text(form.birthday);
  const mobileNumber = text(form.mobileNumber);
  const barangay = text(form.barangay);
  const address = text(form.address);

  if (birthday && changed(birthday, patient?.birthday)) {
    payload.birthday = birthday;
  }

  if (form.age) {
    const age = Number(form.age);

    if (Number.isFinite(age) && age !== patient?.age) {
      payload.age = age;
    }
  }

  const sex = toOption(SEX_OPTIONS, text(form.sex));
  if (sex && changed(sex, patient?.sex)) {
    payload.sex = sex;
  }

  const civilStatus = toOption(CIVIL_STATUS_OPTIONS, text(form.civilStatus));
  if (civilStatus && changed(civilStatus, patient?.civil_status)) {
    payload.civil_status = civilStatus;
  }

  if (mobileNumber && changed(mobileNumber, patient?.mobile_number)) {
    payload.mobile_number = mobileNumber;
  }

  if (barangay && changed(barangay, patient?.barangay)) {
    payload.barangay = barangay;
  }

  if (address && changed(address, patient?.address)) {
    payload.complete_address = address;
  }

  return payload;
}
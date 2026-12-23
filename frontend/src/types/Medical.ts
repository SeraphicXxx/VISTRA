import type {
    MedicalVisitStatus,
    MedicalVisitType,
} from "/@/api/schema/MedicalSchema";

// Mirrors backend app/enums/medical_terms.py::MedicalVisitStatus.
// Keys are the backend enum names, values the stored labels
// (medical_tab.status comes from visit_log ->> 'status'),
// so filter options send exactly what the backend compares.
export const medicalStatuses = {
    cleared: "Cleared",
    notCleared: "Not Cleared",
    secondOption: "Second option",
    recovered: "Recovered",
    referred: "Referred",
    ongoingTreatment: "Ongoing Treatment",
} as const satisfies Record<MedicalVisitStatus, string>;

export type MedicalStatusLabel = (typeof medicalStatuses)[MedicalVisitStatus];

// Mirrors backend app/enums/medical_terms.py::MedicalVisitTypes.
// Keys are the stored values (MEDICAL_VISIT.type), values the display labels.
export const medicalTypes = {
    medicalConsultation: "Medical Consultation",
    followUp: "Follow-up",
} as const satisfies Record<MedicalVisitType, string>;

export type MedicalTypeLabel = (typeof medicalTypes)[MedicalVisitType];

// Reverse lookups: stored enum value for each display label.
export const medicalStatusByLabel = {
    "Cleared": "cleared",
    "Not Cleared": "notCleared",
    "Second option": "secondOption",
    "Recovered": "recovered",
    "Referred": "referred",
    "Ongoing Treatment": "ongoingTreatment",
} as const satisfies Record<MedicalStatusLabel, MedicalVisitStatus>;

export const medicalTypeByLabel = {
    "Medical Consultation": "medicalConsultation",
    "Follow-up": "followUp",
} as const satisfies Record<MedicalTypeLabel, MedicalVisitType>;

const statusByNormalizedLabel: Record<string, MedicalVisitStatus> =
    Object.fromEntries(
        Object.entries(medicalStatusByLabel).map(([label, value]) => [
            label.toLowerCase(),
            value,
        ]),
    );

/** Map a status display label (any capitalisation) to the stored enum value. */
export function medicalStatusFromLabel(label: string): MedicalVisitStatus | undefined {
    return statusByNormalizedLabel[label.trim().toLowerCase()];
}

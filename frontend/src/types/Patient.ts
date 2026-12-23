import type {CivilStatus, Sex} from "/@/api/schema/PatientSchema";

// Option values for the sex and civil status selects. They match the
// backend enums, so a selected value can go straight into a request.
export const SEX_OPTIONS: readonly Sex[] = ["Male", "Female"];

export const CIVIL_STATUS_OPTIONS: readonly CivilStatus[] = [
    "Single",
    "Married",
    "Widowed",
    "Separated",
    "Divorced",
];

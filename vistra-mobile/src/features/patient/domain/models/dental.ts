export type ToothCondition =
  | "sound"
  | "decayed"
  | "filled"
  | "missing"
  | "extraction"
  | "unerupted"
  | "supernumerary";

export type Dentition = "permanent" | "temporary";

export interface ToothRecord {
  dentition: Dentition;
  condition: ToothCondition;
  notes: string | null;
}

export const TOOTH_CONDITIONS: ToothCondition[] = [
  "sound",
  "decayed",
  "filled",
  "missing",
  "extraction",
  "unerupted",
  "supernumerary",
];

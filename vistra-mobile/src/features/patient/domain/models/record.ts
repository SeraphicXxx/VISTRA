export type RecordKind = "medical" | "dental";

export type RecordStatus = "in-progress" | "follow-up" | "completed";

export interface PatientRecord {
  id: string;
  kind: RecordKind;
  title: string;
  doctor: string;
  date: string;
  status: RecordStatus;
}

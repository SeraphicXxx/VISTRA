export type AppointmentStatus =
  | "pending"
  | "upcoming"
  | "completed"
  | "declined";

export interface PatientAppointment {
  id: string;
  type: string;
  doctor: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  course?: string;
  reason?: string;
}

/**
 * Values collected by the booking form, before they are converted into
 * the backend's scheduled_start / scheduled_end contract.
 */
export interface AppointmentDraft {
  type: string;
  dayIso: string;
  time: string;
  reason?: string;
}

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

/** Backend cap on patient attachment size. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/**
 * A file chosen on the booking form. Uploaded to the attachment endpoint
 * after the appointment exists, so it can be linked by appointment id.
 */
export interface AppointmentAttachmentDraft {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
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
  attachments?: AppointmentAttachmentDraft[];
}

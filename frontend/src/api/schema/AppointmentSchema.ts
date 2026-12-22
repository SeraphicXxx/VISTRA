import type {components} from "/@/api/schema/generated";
import {AppointmentStatus} from "/@/types/Appointment";

export interface AppointmentSchema {
    id: string;
    patient_id: string;

    scheduled_start: string;
    scheduled_end: string;

    status: AppointmentStatus;
    reason: string;
    notes: string | null;
    decline_reason: string | null;
    location: string;

    created_at: string;

    staff_id: string | null;

    first_name: string;
    middle_name: string | null;
    last_name: string;

    course: string;
}
export type CreateAppointmentRequest = components["schemas"]["CreateAppointmentRequest"];

export interface UpdateAppointmentRequest {
    status?: string;
    decline_reason?: string | null;
}
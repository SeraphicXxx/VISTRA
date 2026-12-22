import { useQuery } from "@tanstack/react-query";
import { getAllAppointments } from "/@/api/appointments.api";
import { getDentalVisit } from "/@/api/dental.api";
import { getMedicalVisit } from "/@/api/medical.api";
import { getOverviewStats } from "/@/api/overview.api";

const PANEL_QUERY_OPTIONS = {
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: 1,
};

/** The consultations panel splits its limit evenly between medical and dental. */
function consultationPageSize(consultationLimit: number) {
    return Math.max(1, Math.ceil(consultationLimit / 2));
}

/**
 * Overview panel server state.
 * Three independent queries, so one slow or failed source does not block the others.
 * - Appointments: GET /appointments/
 * - Medical: GET /medical/
 * - Dental: GET /dental/
 */
export function useOverviewAppointments(appointmentLimit = 6) {
    return useQuery({
        queryKey: ["overview", "appointments", appointmentLimit],
        queryFn: async ({ signal }) => {
            const res = await getAllAppointments({ page: 1, page_size: appointmentLimit }, signal);

            if (!res.data.data) {
                throw new Error("Appointment data is missing");
            }

            return res.data.data;
        },
        ...PANEL_QUERY_OPTIONS,
    });
}

export function useOverviewMedical(consultationLimit = 8) {
    const pageSize = consultationPageSize(consultationLimit);

    return useQuery({
        queryKey: ["overview", "medical", pageSize],
        queryFn: async ({ signal }) => {
            const res = await getMedicalVisit({ page: 1, page_size: pageSize }, signal);

            if (!res.data.data) {
                throw new Error("Medical data is missing");
            }

            return res.data.data;
        },
        ...PANEL_QUERY_OPTIONS,
    });
}

export function useOverviewDental(consultationLimit = 8) {
    const pageSize = consultationPageSize(consultationLimit);

    return useQuery({
        queryKey: ["overview", "dental", pageSize],
        queryFn: async ({ signal }) => {
            const res = await getDentalVisit({ page: 1, page_size: pageSize }, signal);

            if (!res.data.data) {
                throw new Error("Dental data is missing");
            }

            return res.data.data;
        },
        ...PANEL_QUERY_OPTIONS,
    });
}

export function useOverviewStats() {
    return useQuery({
        queryKey: ["overview-stats"],
        queryFn: async ({ signal }) => {
            const { data } = await getOverviewStats(signal);

            if (!data.data) {
                throw new Error("Overview stats are missing");
            }

            return data.data;
        },
        refetchOnWindowFocus: false,
        staleTime: 60_000,
        retry: 1,
    });
}

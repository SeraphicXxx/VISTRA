import {StatusBadge} from "/@/components/StatusBadge";
import {AppointmentStatus, appointmentStatuses} from "/@/types/Appointment";
import {Column, StudentCell, courseFilterOptions, optionsFromMap, optionsFromValues} from "/@/components/table/Table";
import React from "react";

export interface AppointmentTableFormat {
    id: string;
    studentId: string;
    student: string;
    course: string;
    date: string;
    time: string;
    type: string;
    status: string;
}

export interface AppointmentPageFormat {
    id: string;
    studentId: string;
    student: string;
    course: string;
    time: string;
    date: string;
    type: string;
    notes: string | null;
    declineReason: string | null;
    status: AppointmentStatus;
}

export const AppointmentsColumns: Column<AppointmentTableFormat>[] = [
    {
        key: "student",
        label: "Student",
        render: (value, record) => <StudentCell name={value as string} patientId={record.studentId} />,
    },
    {
        key: "course",
        label: "Course",
        filterType: "select",
        options: courseFilterOptions,
    },
    {
        key: "date",
        label: "Date",
        filterType: "date",
        filterKey: "date",
    },
    {
        key: "time",
        label: "Time",
    },
    {
        key: "type",
        label: "Type",
        filterType: "select",
        options: optionsFromValues([
            "Medical Consultation",
            "Dental Consultation",
            "Follow-up",
            "Fit to Work Certificate",
        ]),
        render: (value) => {
            const type = value as string;

            return (
                <div className="flex items-center gap-1.5 text-sm text-textSecondary">
                    {type}
                </div>
            );
        },
    },
    {
        key: "status",
        label: "Status",
        filterType: "select",
        options: optionsFromMap(appointmentStatuses),
        render: (value) => (
            <StatusBadge status={value as AppointmentStatus}/>
        ),
    },
];
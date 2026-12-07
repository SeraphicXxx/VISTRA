import {useMemo, useState} from "react";
import {AlertTriangle, CalendarClock, CheckCircle2, Hourglass, XCircle} from "lucide-react";
import type {LucideIcon} from "lucide-react";
import {Modal} from "/@/components/editModal";

export type AdminAppointmentStatus = "pending" | "confirmed" | "declined" | "rescheduled";

export interface AppointmentUiModel {
    id: string | number;
    student: string;
    course: string;
    date?: string;
    notes?: string;
    time: string;
    type: string;
    status: AdminAppointmentStatus;
}

export interface InfoFieldProps {
    icon: LucideIcon;
    label: string;
    value?: string | number | null;
}

interface StatusMeta {
    label: string;
    icon: LucideIcon;
    text: string;
    chip: string;
    dot: string;
}

export interface ConflictCandidate {
    id: string | number;
    scheduled_start: string;
    scheduled_end?: string | null;
    status?: string;
    reason?: string;
}

export type InterviewForm = {
    declined: boolean;
    reason: string;
};

export const STATUS_META: Record<AdminAppointmentStatus, StatusMeta> = {
    pending: {
        label: "Pending",
        icon: Hourglass,
        text: "text-warning",
        chip: "bg-warning/10",
        dot: "bg-warning",
    },
    confirmed: {
        label: "Confirmed",
        icon: CheckCircle2,
        text: "text-success",
        chip: "bg-success/10",
        dot: "bg-success",
    },
    declined: {
        label: "Declined",
        icon: XCircle,
        text: "text-danger",
        chip: "bg-danger/10",
        dot: "bg-danger",
    },
    rescheduled: {
        label: "Rescheduled",
        icon: CalendarClock,
        text: "text-primary",
        chip: "bg-primary/10",
        dot: "bg-primary",
    },
};

// Statuses that free up a slot, so they never count as a conflict.
const INACTIVE_STATUSES = new Set(["declined", "rejected", "cancelled", "canceled"]);

export const SLOT_MINUTES = 30;

const pad = (n: number) => String(n).padStart(2, "0");

export const toInputDate = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Local "YYYY-MM-DDTHH:mm:ss", the same format the booking page sends.
export function toLocalISO(d: Date): string {
    return `${toInputDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}

export function buildSlot(date: string, time: string) {
    const start = new Date(`${date}T${time}:00`);
    const end = new Date(start.getTime() + SLOT_MINUTES * 60_000);
    return {start, end};
}

// Returns the first active appointment that overlaps [start, end), ignoring excludeId.
export function findConflict(
    start: Date,
    end: Date,
    candidates: ConflictCandidate[],
    excludeId?: string | number,
): ConflictCandidate | undefined {
    return candidates.find((candidate) => {
        if (excludeId !== undefined && String(candidate.id) === String(excludeId)) return false;
        if (INACTIVE_STATUSES.has(String(candidate.status ?? "").toLowerCase())) return false;

        const existingStart = new Date(candidate.scheduled_start);
        const existingEnd = candidate.scheduled_end
            ? new Date(candidate.scheduled_end)
            : new Date(existingStart.getTime() + SLOT_MINUTES * 60_000);

        return start < existingEnd && end > existingStart;
    });
}

const formatClock = (iso: string) =>
    new Date(iso).toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});

export function InfoField({icon: Icon, label, value}: InfoFieldProps) {
    return (
        <div className="rounded-xl border border-border bg-surfaceMuted/30 px-4 py-3">
            <div className="flex items-center gap-2">
                <Icon className="h-3.5 w-3.5 text-primary" strokeWidth={2} />
                <p className="text-[10px] font-semibold uppercase tracking-wide text-textMuted">
                    {label}
                </p>
            </div>
            <p className="mt-1.5 text-sm font-medium text-textPrimary">{value || "—"}</p>
        </div>
    );
}

export function StatusConfirmModal({
    action,
    isSaving,
    onClose,
    onConfirm,
}: {
    action: { status: AdminAppointmentStatus; decline_reason?: string };
    isSaving: boolean;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const isDecline = action.status === "declined";

    return (
        <Modal
            title={isDecline ? "Decline appointment?" : "Confirm appointment?"}
            onClose={onClose}
            maxWidth="max-w-sm"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-textSecondary hover:bg-surfaceMuted disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={isSaving}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${
                            isDecline ? "bg-danger hover:opacity-90" : "bg-primary hover:opacity-90"
                        }`}
                    >
                        {isSaving && (
                            <span
                                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                                aria-hidden="true"
                            />
                        )}
                        {isSaving ? "Saving..." : isDecline ? "Confirm decline" : "Confirm appointment"}
                    </button>
                </>
            }
        >
            <p className="text-sm text-textSecondary">
                {isDecline
                    ? "The student will be notified that this appointment was declined."
                    : "The student will be notified that this appointment is confirmed."}
            </p>

            {action.decline_reason && (
                <div className="mt-3 rounded-lg border border-border bg-surfaceMuted/40 p-3">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-textMuted">
                        Reason
                    </p>
                    <p className="text-sm text-textPrimary">{action.decline_reason}</p>
                </div>
            )}
        </Modal>
    );
}

export function RescheduleModal({
    currentStart,
    excludeId,
    candidates,
    isSaving,
    onClose,
    onConfirm,
}: {
    currentStart: string;
    excludeId: string | number;
    candidates: ConflictCandidate[];
    isSaving: boolean;
    onClose: () => void;
    onConfirm: (start: Date, end: Date, reason: string) => void;
}) {
    const [date, setDate] = useState(currentStart.slice(0, 10));
    const [time, setTime] = useState(currentStart.slice(11, 16));
    const [reason, setReason] = useState("");
    const [formError, setFormError] = useState<string | null>(null);

    const slot = useMemo(() => (date && time ? buildSlot(date, time) : null), [date, time]);

    const conflict = useMemo(
        () => (slot ? findConflict(slot.start, slot.end, candidates, excludeId) : undefined),
        [slot, candidates, excludeId],
    );

    const submit = () => {
        if (!slot) {
            setFormError("Choose a date and time.");
            return;
        }
        if (slot.start.getTime() < Date.now()) {
            setFormError("Choose a time later than now.");
            return;
        }
        if (conflict) {
            setFormError("This slot overlaps another appointment. Choose a different time.");
            return;
        }
        if (!reason.trim()) {
            setFormError("Enter a reason for rescheduling.");
            return;
        }
        setFormError(null);
        onConfirm(slot.start, slot.end, reason.trim());
    };

    const inputClass =
        "mt-1.5 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary/20";

    return (
        <Modal
            title="Reschedule appointment"
            onClose={onClose}
            maxWidth="max-w-md"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-textSecondary hover:bg-surfaceMuted disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={submit}
                        disabled={isSaving || Boolean(conflict)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isSaving ? "Saving..." : "Confirm reschedule"}
                    </button>
                </>
            }
        >
            <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-textSecondary">
                        New date
                        <input
                            type="date"
                            value={date}
                            min={toInputDate(new Date())}
                            onChange={(e) => setDate(e.target.value)}
                            className={inputClass}
                        />
                    </label>

                    <label className="block text-xs font-medium text-textSecondary">
                        New time
                        <input
                            type="time"
                            value={time}
                            step={300}
                            onChange={(e) => setTime(e.target.value)}
                            className={inputClass}
                        />
                    </label>
                </div>

                {conflict && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/5 p-3 text-xs text-danger"
                    >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <p>
                            Conflicts with an appointment
                            {conflict.reason ? ` (${conflict.reason})` : ""} from{" "}
                            {formatClock(conflict.scheduled_start)}
                            {conflict.scheduled_end ? ` to ${formatClock(conflict.scheduled_end)}` : ""}.
                        </p>
                    </div>
                )}

                <label className="block text-xs font-medium text-textSecondary">
                    Reason for rescheduling <span className="text-danger">*</span>
                    <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                        placeholder="e.g. Clinic schedule change, student requested a later time"
                        className="mt-1.5 w-full resize-none rounded-lg border border-border bg-surface p-3 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                </label>

                {formError && <p className="text-xs text-danger">{formError}</p>}
            </div>
        </Modal>
    );
}
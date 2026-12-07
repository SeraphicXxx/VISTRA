import {
    ArrowLeft,
    CalendarClock,
    CalendarDays,
    CheckCircle2,
    Clock,
    FileText,
    Info,
    Paperclip,
    Stethoscope,
    XCircle,
    Zap,
} from "lucide-react";
import {useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import {toast} from "react-toastify";

import {toAppointmentPageFormat} from "/@/repository/AppointmentModel";
import {
    useAppointmentByIdQuery,
    useAppointmentQuery,
    useUpdateAppointment,
} from "/@/hooks/query/AppointmentQuery";
import {useForm} from "/@/hooks/Form";
import {getFieldErrorString} from "/@/utils/Formatters";
import {SaveErrorBanner} from "/@/components/SaveErrorBanner";
import {PatientAvatar} from "/@/components/PatientAvatar";
import {getAttachmentsByAppointment, downloadAttachment, type AttachmentRecord} from "/@/api/attachments.api";
import {sessionManager} from "/@/utils/SessionManager";
import {FitToWorkSection} from "/@/components/appointments/fitToWork/FitToWorkSection";
import type {FitToWorkCertificate} from "/@/components/appointments/fitToWork/fitToWorkUtils";
import type {AppointmentFilters} from "/@/api/schema/FilterSchemaCollection";
import {
    STATUS_META,
    StatusConfirmModal,
    RescheduleModal,
    toLocalISO,
} from "/@/utils/appointmentHelper";
import type {
    AdminAppointmentStatus,
    AppointmentUiModel,
    ConflictCandidate,
    InterviewForm,
} from "/@/utils/appointmentHelper";

const CARD = "rounded-2xl border border-border bg-surface shadow-sm";
const SECTION_TITLE = "font-heading text-sm font-semibold text-primaryDark";
const TILE = "flex items-center gap-3 rounded-xl bg-primary/5 px-4 py-3";
const TILE_ICON = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-primary shadow-sm";
const BUTTON_PRIMARY =
    "flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_DANGER_SOFT =
    "flex w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger transition-colors hover:bg-danger/15 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_DANGER =
    "inline-flex items-center justify-center gap-1.5 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_RESCHEDULE =
    "flex w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-surface px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_GHOST =
    "inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-textSecondary transition-colors hover:bg-surfaceMuted disabled:cursor-not-allowed disabled:opacity-60";
const TEXTAREA =
    "w-full resize-none rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-primary/20";

export function AppointmentNotFound({
    patientId,
    appointmentId,
}: {
    patientId?: string | null;
    appointmentId?: string | null;
}) {
    return (
        <div className="mx-auto w-full max-w-6xl">
            <div className={`${CARD} p-8 text-center`}>
                <h2 className={`${SECTION_TITLE} text-base`}>
                    {appointmentId ? `Appointment No. ${appointmentId} not found` : "Appointment not found"}
                </h2>
                <p className="mt-1.5 text-sm text-textMuted">
                    There is no appointment at No. {appointmentId} for patient{" "}
                    <span className="font-medium text-textPrimary">{patientId ?? "unknown"}</span>.
                </p>
                <button
                    type="button"
                    onClick={() => window.history.back()}
                    className={`${BUTTON_GHOST} mt-5 gap-1.5`}
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to appointments
                </button>
            </div>
        </div>
    );
}

export function AppointmentDetailSkeleton() {
    return (
        <div className="mx-auto w-full max-w-6xl animate-pulse space-y-5" aria-busy="true" aria-label="Loading appointment">
            <div className={`${CARD} h-8 w-64`} />
            <div className={`${CARD} h-28`} />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="space-y-5 lg:col-span-2">
                    <div className={`${CARD} h-40`} />
                    <div className={`${CARD} h-36`} />
                </div>
                <div className={`${CARD} h-72`} />
            </div>
        </div>
    );
}

export default function AppointmentDetailView() {
    const {patientId, appointmentId} = useParams<{patientId: string; appointmentId: string}>();
    const {form, setField} = useForm<InterviewForm>({declined: false, reason: ""});
    const [saveError, setSaveError] = useState<string | null>(null);
    const [confirmAction, setConfirmAction] = useState<{
        status: AdminAppointmentStatus;
        decline_reason?: string;
    } | null>(null);
    const [rescheduleOpen, setRescheduleOpen] = useState(false);
    const [optimisticStatus, setOptimisticStatus] = useState<AdminAppointmentStatus | null>(null);
    const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
    const [fitIssued, setFitIssued] = useState(false);
    const updateAppointmentMutation = useUpdateAppointment();

    // All hooks run before any early return, so their order never changes between renders.
    const {
        data: appointmentDetails,
        isLoading,
        refetch,
    } = useAppointmentByIdQuery(patientId ?? "", appointmentId ?? "");

    // ASSUMED: the list returns { items }. Used only for the reschedule conflict check.
    const {data: listData} = useAppointmentQuery({page_size: 500} as AppointmentFilters);
    const allAppointments = ((listData as {items?: ConflictCandidate[]} | undefined)?.items ?? []) as ConflictCandidate[];

    useEffect(() => {
        if (!patientId || !appointmentId) return;
        getAttachmentsByAppointment(patientId, Number(appointmentId))
            .then((res) => {
                if (res.data?.success && res.data?.data) {
                    setAttachments(res.data.data);
                }
            })
            .catch(() => {
                setAttachments([]);
            });
    }, [patientId, appointmentId]);

    if (!appointmentId || !patientId) {
        return <AppointmentNotFound patientId={patientId} appointmentId={appointmentId} />;
    }

    if (isLoading) {
        return <AppointmentDetailSkeleton />;
    }

    if (!appointmentDetails) {
        return <AppointmentNotFound patientId={patientId} appointmentId={appointmentId} />;
    }

    const appointment = toAppointmentPageFormat(appointmentDetails) as AppointmentUiModel;

    const serverStatus: AdminAppointmentStatus =
        appointment.status === "confirmed" ||
        appointment.status === "declined" ||
        appointment.status === "rescheduled"
            ? appointment.status
            : "pending";

    const effectiveStatus = optimisticStatus ?? serverStatus;
    const isDecided =
        effectiveStatus === "confirmed" ||
        effectiveStatus === "declined" ||
        effectiveStatus === "rescheduled";
    const canReschedule = effectiveStatus !== "declined";
    const isSaving = updateAppointmentMutation.isPending;

    const meta = STATUS_META[effectiveStatus];

    const handleBack = (): void => {
        window.history.back();
    };

    const persistStatus = (
        status: AdminAppointmentStatus,
        decline_reason?: string,
        onDone: () => void = () => {},
    ): void => {
        if (!patientId || !appointmentId) return;

        setSaveError(null);
        setOptimisticStatus(status);
        updateAppointmentMutation.mutate(
            {
                patientId,
                appointmentId,
                payload: decline_reason ? {status, decline_reason} : {status},
            },
            {
                onSuccess: () => {
                    setField("declined", false);
                    setField("reason", "");
                    onDone();
                    void refetch();
                },
                onError: (error) => {
                    setOptimisticStatus(null);
                    setSaveError(getFieldErrorString(error));
                },
            },
        );
    };

    // ASSUMED: the update payload accepts scheduled_start, scheduled_end, and reschedule_reason.
    // Add these to UpdateAppointmentRequest if the type rejects them.
    const persistReschedule = (start: Date, end: Date, reason: string): void => {
        if (!patientId || !appointmentId) return;

        setSaveError(null);
        setOptimisticStatus("rescheduled");
        updateAppointmentMutation.mutate(
            {
                patientId,
                appointmentId,
                payload: {
                    status: "rescheduled",
                    scheduled_start: toLocalISO(start),
                    scheduled_end: toLocalISO(end),
                    reschedule_reason: reason,
                } as never,
            },
            {
                onSuccess: () => {
                    setRescheduleOpen(false);
                    toast.success("Appointment rescheduled.");
                    void refetch();
                },
                onError: (error) => {
                    setOptimisticStatus(null);
                    setSaveError(getFieldErrorString(error));
                },
            },
        );
    };

    const confirmDecline = (): void => {
        const reason = form.reason.trim();
        setConfirmAction({status: "declined", decline_reason: reason || undefined});
    };

    // TODO: replace with the real save call once the backend exposes a fit-to-work endpoint.
    // Until then, this only marks the certificate as issued on this page.
    const handleIssueFitToWork = async (certificate: FitToWorkCertificate): Promise<void> => {
        setFitIssued(true);
        toast.success(`Fit to work certificate issued for ${certificate.full_name}.`);
    };

    return (
        <>
            <SaveErrorBanner message={saveError} />

            {confirmAction && (
                <StatusConfirmModal
                    action={confirmAction}
                    isSaving={isSaving}
                    onClose={() => setConfirmAction(null)}
                    onConfirm={() =>
                        persistStatus(confirmAction.status, confirmAction.decline_reason, () =>
                            setConfirmAction(null),
                        )
                    }
                />
            )}

            {rescheduleOpen && (
                <RescheduleModal
                    currentStart={appointmentDetails.scheduled_start}
                    excludeId={appointmentDetails.id}
                    candidates={allAppointments}
                    isSaving={isSaving}
                    onClose={() => setRescheduleOpen(false)}
                    onConfirm={persistReschedule}
                />
            )}

            <div className="mx-auto w-full max-w-6xl space-y-5">
                {/* Page header */}
                <div>
                    <button
                        type="button"
                        onClick={handleBack}
                        className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-sm font-medium text-primary transition-colors hover:text-primaryDark"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Appointments
                    </button>
                    <h1 className="mt-2 font-heading text-2xl font-semibold tracking-tight text-textPrimary">
                        Appointment Details
                    </h1>
                    <p className="mt-1 text-sm text-textSecondary">View and manage appointment information</p>
                </div>

                {/* Patient summary */}
                <section className={`${CARD} flex flex-wrap items-center gap-5 p-5 sm:p-6`}>
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10">
                        <PatientAvatar patientId={patientId} name={appointment.student} size="lg" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <h2 className="break-words font-heading text-2xl font-semibold text-textPrimary">
                            {appointment.student}
                        </h2>
                        <p className="mt-1 text-sm text-textSecondary">
                            Patient ID: <span className="font-mono">{appointment.id}</span>
                            <span className="mx-2 text-textMuted">•</span>
                            {appointment.course}
                        </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2 sm:border-l sm:border-border sm:pl-6">
                        <span
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${meta.chip} ${meta.text}`}
                        >
                            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                        </span>
                        <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primaryDark">
                            <Stethoscope className="h-3.5 w-3.5" />
                            {appointment.type}
                        </span>
                    </div>
                </section>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    {/* Left column */}
                    <div className="space-y-5 lg:col-span-2">
                        <section className={`${CARD} p-5 sm:p-6`}>
                            <div className="mb-4 flex items-center gap-2">
                                <CalendarDays className="h-4 w-4 text-primary" />
                                <h2 className={SECTION_TITLE}>Appointment Information</h2>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className={TILE}>
                                    <span className={TILE_ICON}>
                                        <CalendarDays className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">Date</p>
                                        <p className="mt-0.5 text-sm font-semibold text-textPrimary">{appointment.date || "—"}</p>
                                    </div>
                                </div>
                                <div className={TILE}>
                                    <span className={TILE_ICON}>
                                        <Clock className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-textMuted">Time</p>
                                        <p className="mt-0.5 text-sm font-semibold text-textPrimary">{appointment.time || "—"}</p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section className={`${CARD} p-5 sm:p-6`}>
                            <div className="mb-4 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <FileText className="h-4 w-4 text-primary" />
                                    <h2 className={SECTION_TITLE}>Appointment Notes</h2>
                                </div>
                                {attachments.length > 0 && (
                                    <span className="text-[11px] font-medium text-textMuted">
                                        {attachments.length} attachment{attachments.length > 1 ? "s" : ""}
                                    </span>
                                )}
                            </div>

                            <div className="whitespace-pre-line break-words rounded-xl bg-surfaceMuted/50 px-4 py-3.5 text-sm leading-relaxed text-textPrimary">
                                {appointment.notes || "No additional notes were submitted with this appointment."}
                            </div>

                            {attachments.length > 0 && (
                                <ul className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2">
                                    {attachments.map((att) => (
                                        <li
                                            key={att.id}
                                            className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:bg-surfaceMuted/40"
                                        >
                                            <div className="flex min-w-0 items-center gap-2">
                                                <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
                                                <button
                                                    type="button"
                                                    onClick={() => void downloadAttachment(att.id)}
                                                    className="truncate text-xs font-medium text-primary hover:underline"
                                                >
                                                    {att.file_name}
                                                </button>
                                            </div>
                                            <span className="shrink-0 text-[10px] text-textMuted">
                                                {(att.file_size / 1024).toFixed(1)} KB
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </div>

                    {/* Right column: manage */}
                    <aside className={`${CARD} flex flex-col p-5 sm:p-6`}>
                        <div className="mb-4 flex items-center gap-2">
                            <Zap className="h-4 w-4 text-primary" />
                            <h2 className={SECTION_TITLE}>Manage Appointment</h2>
                        </div>

                        {isDecided ? (
                            <p className="rounded-xl bg-surfaceMuted/50 px-4 py-3 text-sm text-textSecondary">
                                This appointment is currently{" "}
                                <span className="font-semibold text-textPrimary">{effectiveStatus}</span>.
                            </p>
                        ) : form.declined ? (
                            <div className="flex flex-col gap-3">
                                <label className="text-xs font-medium text-textSecondary">
                                    Reason for declining <span className="text-textMuted">(optional)</span>
                                </label>
                                <textarea
                                    value={form.reason}
                                    onChange={(event) => setField("reason", event.target.value)}
                                    rows={3}
                                    placeholder="e.g. Schedule conflict, ask student to rebook"
                                    className={TEXTAREA}
                                />
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setField("declined", false);
                                            setField("reason", "");
                                        }}
                                        disabled={isSaving}
                                        className={`${BUTTON_GHOST} flex-1`}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={confirmDecline}
                                        disabled={isSaving}
                                        className={`${BUTTON_DANGER} flex-1`}
                                    >
                                        <XCircle className="h-4 w-4" />
                                        {isSaving ? "Saving..." : "Confirm"}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3">
                                <button
                                    type="button"
                                    onClick={() => setConfirmAction({status: "confirmed"})}
                                    disabled={isSaving}
                                    className={BUTTON_PRIMARY}
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    {isSaving ? "Saving..." : "Confirm Appointment"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setField("declined", true)}
                                    disabled={isSaving}
                                    className={BUTTON_DANGER_SOFT}
                                >
                                    <XCircle className="h-4 w-4" />
                                    Decline
                                </button>
                            </div>
                        )}

                        {canReschedule && (
                            <div className="mt-3">
                                <button
                                    type="button"
                                    onClick={() => setRescheduleOpen(true)}
                                    disabled={isSaving}
                                    className={BUTTON_RESCHEDULE}
                                >
                                    <CalendarClock className="h-4 w-4" />
                                    Reschedule
                                </button>
                            </div>
                        )}

                        <div className="mt-auto pt-5">
                            <div className="flex items-start gap-3 rounded-xl bg-primary/5 px-4 py-3">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                <p className="text-xs leading-relaxed text-textSecondary">
                                    {canReschedule
                                        ? "You can still reschedule this appointment if needed. The new time must not overlap other appointments."
                                        : "This appointment was declined, so it can no longer be rescheduled."}
                                </p>
                            </div>
                        </div>
                    </aside>
                </div>

                {/* Footer strip */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-primary/15 bg-primary/5 px-5 py-3 text-xs text-textSecondary">
                    <span className="inline-flex items-center gap-2">
                        <CalendarDays className="h-3.5 w-3.5 text-primary" />
                        Scheduled: {appointment.date || "—"}
                    </span>
                    <span className="inline-flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        At: {appointment.time || "—"}
                    </span>
                </div>

                <FitToWorkSection
                    appointmentType={appointment.type}
                    examinationDate={appointment.date ?? ""}
                    patient={{
                        name: appointment.student,
                        studentId: patientId,
                        courseSection: appointment.course,
                    }}
                    physician={sessionManager.getUser()?.user_id ?? ""}
                    attachments={attachments}
                    isIssued={fitIssued}
                    onIssue={handleIssueFitToWork}
                />
            </div>
        </>
    );
}
import {useState} from "react";
import {UserPlus, Info, X, ChevronRight} from "lucide-react";
import {primaryButton, secondaryButton} from "/@/components/Button";
import {ConfirmModal} from "/@/components/ConfirmModal";
import {VisitTab} from "/@/components/VisitTab";
import {buildSummarySections} from "/@/components/register/RegistrationPreview";
import {
    usePatientRegistrationsQuery,
    useReviewPatientRegistration,
} from "/@/hooks/query/PatientQuery";
import {registrationColumns, RegistrationTableFormat} from "./registrationData";
import {joinName} from "/@/utils/joinName";

interface PendingPatient {
    patient_id: string;
    registration_status: string;
    PATIENT_PROFILE?: unknown;
    MEDICAL_HISTORY?: unknown;
    FAMILY_MEDICAL_HISTORY?: unknown;
    RESULTS?: unknown;
    VITAL_SIGNS?: unknown;
    [key: string]: unknown;
}

// Internal columns that should not appear in the review.
const HIDDEN_KEYS = new Set<string>(["id", "created_at", "updated_at", "created_by"]);

// Stored column name -> name the review sections expect.
const PROFILE_KEY_MAP: Record<string, string> = {
    complete_address: "address",
    contact_no: "mobile_number",
    school_year: "year",
    person_type: "classification",
};

const MEDICAL_KEY_MAP: Record<string, string> = {
    family_planning_method: "contraceptive_method",
};

const ISO_DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function firstOf(value: unknown): Record<string, unknown> {
    if (Array.isArray(value)) return (value[0] ?? {}) as Record<string, unknown>;
    if (value && typeof value === "object") return value as Record<string, unknown>;
    return {};
}

function getName(p: PendingPatient): string {
    const profile = firstOf(p.PATIENT_PROFILE);
    const name = joinName([
        profile.first_name as string | undefined,
        profile.last_name as string | undefined,
    ]);
    return name || p.patient_id;
}

function toRegistrationTableRow(p: PendingPatient): RegistrationTableFormat {
    return {
        id: p.patient_id,
        patient_id: p.patient_id,
        name: getName(p),
        status: p.registration_status,
    };
}

// Turns stored dates into readable Manila-time text. Other values are returned unchanged.
function formatValue(value: unknown): unknown {
    if (typeof value !== "string") return value;

    if (ISO_DATE_TIME_PATTERN.test(value)) {
        const date = new Date(value);
        if (!Number.isNaN(date.getTime())) {
            return date.toLocaleString("en-PH", {
                timeZone: "Asia/Manila",
                dateStyle: "medium",
                timeStyle: "short",
            });
        }
    }

    if (ISO_DATE_ONLY_PATTERN.test(value)) {
        const date = new Date(`${value}T00:00:00+08:00`);
        if (!Number.isNaN(date.getTime())) {
            return date.toLocaleDateString("en-PH", {
                timeZone: "Asia/Manila",
                dateStyle: "medium",
            });
        }
    }

    return value;
}

// Keeps values that can be shown as text. Booleans become Yes or No, dates are formatted, and keys are renamed to match the sections.
function toDisplayable(
    source: Record<string, unknown>,
    keyMap: Record<string, string>,
    extraHidden: string[] = [],
): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [rawKey, value] of Object.entries(source)) {
        if (HIDDEN_KEYS.has(rawKey) || extraHidden.includes(rawKey)) continue;

        const key = keyMap[rawKey] ?? rawKey;

        if (typeof value === "boolean") {
            out[key] = value ? "Yes" : "No";
        } else if (value === null || typeof value !== "object") {
            out[key] = formatValue(value);
        } else if (Array.isArray(value) && value.every((v) => v === null || typeof v !== "object")) {
            out[key] = value;
        }
    }
    return out;
}

function toDetails(p: PendingPatient): Record<string, unknown> {
    const {
        PATIENT_PROFILE,
        MEDICAL_HISTORY,
        FAMILY_MEDICAL_HISTORY,
        RESULTS,
        VITAL_SIGNS,
        ...rest
    } = p;
    return toDisplayable({...firstOf(PATIENT_PROFILE), ...rest}, PROFILE_KEY_MAP);
}

function toMedical(p: PendingPatient): Record<string, unknown> {
    return toDisplayable(
        {
            ...firstOf(p.MEDICAL_HISTORY),
            ...firstOf(p.FAMILY_MEDICAL_HISTORY),
            ...firstOf(p.RESULTS),
            ...firstOf(p.VITAL_SIGNS),
        },
        MEDICAL_KEY_MAP,
        ["patient_id"],
    );
}

function ReviewModal({
    title,
    subtitle,
    onClose,
    footer,
    children,
}: {
    title: string;
    subtitle: string;
    onClose: () => void;
    footer: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-title"
        >
            <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-lg">
                <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
                    <div>
                        <h2 id="review-title" className="font-heading text-xl font-semibold text-textPrimary">
                            {title}
                        </h2>
                        <p className="mt-1 text-sm text-textMuted">{subtitle}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-textMuted transition-colors hover:bg-background hover:text-textPrimary"
                    >
                        <X className="h-5 w-5" strokeWidth={2} />
                    </button>
                </div>

                <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">{children}</div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-6 py-4">
                    {footer}
                </div>
            </div>
        </div>
    );
}

export default function PatientRegistrations() {
    const {data, isLoading, isError, error} = usePatientRegistrationsQuery("pending");
    const review = useReviewPatientRegistration();

    const items: PendingPatient[] = Array.isArray(data) ? data : [];

    const [selected, setSelected] = useState<PendingPatient | null>(null);
    const [isDeclining, setIsDeclining] = useState<boolean>(false);
    const [isConfirmingApprove, setIsConfirmingApprove] = useState<boolean>(false);
    const [reason, setReason] = useState<string>("");
    const [reviewError, setReviewError] = useState<string | null>(null);

    const openReview = (patientId: string): void => {
        const match = items.find((p) => p.patient_id === patientId) ?? null;
        setSelected(match);
        setIsDeclining(false);
        setIsConfirmingApprove(false);
        setReason("");
        setReviewError(null);
    };

    const closeReview = (): void => {
        setSelected(null);
        setIsDeclining(false);
        setIsConfirmingApprove(false);
        setReason("");
        setReviewError(null);
    };

    const submitReview = async (status: "approved" | "rejected"): Promise<void> => {
        if (!selected) return;

        if (status === "rejected" && !reason.trim()) {
            setReviewError("Enter a reason before declining.");
            return;
        }

        setReviewError(null);
        try {
            await review.mutateAsync({
                patientId: selected.patient_id,
                status,
                rejectionReason: status === "rejected" ? reason.trim() : undefined,
            });
            closeReview();
        } catch (err) {
            setReviewError(
                err instanceof Error ? err.message : "The review could not be saved. Please try again."
            );
        }
    };

    const rowActions = (row: RegistrationTableFormat) => (
        <button
            type="button"
            onClick={() => openReview(row.patient_id)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary transition-colors hover:text-primaryDark"
        >
            View
            <ChevronRight className="h-4 w-4" strokeWidth={2} />
        </button>
    );

    const sections = selected
        ? buildSummarySections(toDetails(selected), toMedical(selected))
        : [];

    return (
        <div className="p-6 space-y-4">
            {isError && (
                <p className="text-red-600">
                    {error instanceof Error ? error.message : "Failed to load"}
                </p>
            )}

            <VisitTab
                title="Pending Registrations"
                icon={UserPlus}
                columns={registrationColumns}
                items={items}
                toRow={toRegistrationTableRow}
                isLoading={isLoading}
                renderAction={rowActions}
                showFilters={false}
                showPagination={false}
            />

            {!isLoading && items.length === 0 && (
                <p className="text-textMuted">No pending registrations.</p>
            )}

            {selected && (
                <ReviewModal
                    title={getName(selected)}
                    subtitle={`Patient ID ${selected.patient_id}`}
                    onClose={closeReview}
                    footer={
                        isDeclining ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setIsDeclining(false)}
                                    disabled={review.isPending}
                                    className={secondaryButton}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => submitReview("rejected")}
                                    disabled={review.isPending}
                                    className={primaryButton}
                                >
                                    {review.isPending ? "Saving..." : "Confirm decline"}
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setIsDeclining(true)}
                                    disabled={review.isPending}
                                    className={secondaryButton}
                                >
                                    Decline
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsConfirmingApprove(true)}
                                    disabled={review.isPending}
                                    className={primaryButton}
                                >
                                    {review.isPending ? "Saving..." : "Approve"}
                                </button>
                            </>
                        )
                    }
                >
                    <div className="flex items-start gap-3 rounded-xl border border-info/30 bg-info/10 px-4 py-3.5 text-sm text-info">
                        <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                        <p>
                            Review the whole registration. Approve accepts this patient's account. Decline rejects it
                            and requires a reason.
                        </p>
                    </div>

                    {sections.length === 0 ? (
                        <p className="rounded-xl border border-border bg-white p-5 text-sm text-textMuted">
                            No details were returned for this registration.
                        </p>
                    ) : (
                        sections.map((section) => (
                            <section key={section.title} className="flex flex-col gap-3">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-primary">
                                    {section.title}
                                </h3>

                                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-border bg-white p-5 sm:grid-cols-2">
                                    {section.rows.map((row, index) => (
                                        <div key={`${row.label}-${index}`} className="min-w-0">
                                            <dt className="text-xs font-medium text-textMuted">{row.label}</dt>
                                            <dd className="mt-0.5 break-words text-sm text-textPrimary">
                                                {row.value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                        ))
                    )}

                    {isDeclining && (
                        <div className="flex flex-col gap-2">
                            <label htmlFor="decline-reason" className="text-sm font-medium text-textPrimary">
                                Reason for declining <span className="text-danger">*</span>
                            </label>
                            <p className="text-xs text-textMuted">
                                Describe why this registration is rejected, for example an invalid student ID or
                                missing medical information.
                            </p>
                            <textarea
                                id="decline-reason"
                                value={reason}
                                onChange={(e) => {
                                    setReason(e.target.value);
                                    setReviewError(null);
                                }}
                                rows={3}
                                className="rounded-xl border border-border bg-white px-4 py-3 text-sm text-textPrimary focus:border-primary focus:outline-none"
                            />
                        </div>
                    )}

                    {reviewError && (
                        <p
                            role="alert"
                            className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
                        >
                            {reviewError}
                        </p>
                    )}
                </ReviewModal>
            )}

            {isConfirmingApprove && selected && (
                <ConfirmModal
                    title="Approve this account?"
                    message={`${getName(selected)} will be able to sign in after approval.`}
                    confirmLabel="Approve"
                    onConfirm={() => {
                        setIsConfirmingApprove(false);
                        submitReview("approved");
                    }}
                    onCancel={() => setIsConfirmingApprove(false)}
                />
            )}
        </div>
    );
}
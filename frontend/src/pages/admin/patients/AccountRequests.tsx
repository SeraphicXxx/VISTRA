import {useState} from "react";
import {Clock, Eye, Info, UserPlus} from "lucide-react";
import {primaryButton, secondaryButton} from "/@/components/Button";
import {ConfirmModal} from "/@/components/ConfirmModal";
import {
    getPending,
    removePending,
    type PendingRecord,
} from "/@/components/register/pendingStore";
import {buildSummarySections} from "/@/components/register/RegistrationPreview";

const getName = (r: PendingRecord): string =>
    `${String(r.details.first_name ?? "")} ${String(r.details.last_name ?? "")}`.trim() || "Unnamed";

export default function AccountRequests() {
    const [requests, setRequests] = useState<PendingRecord[]>(() => getPending());
    const [selected, setSelected] = useState<PendingRecord | null>(null);
    const [isDeclining, setIsDeclining] = useState<boolean>(false);
    const [isConfirmingApprove, setIsConfirmingApprove] = useState<boolean>(false);
    const [reason, setReason] = useState<string>("");
    const [error, setError] = useState<string | null>(null);

    const handleView = (record: PendingRecord): void => {
        setSelected(record);
        setIsDeclining(false);
        setIsConfirmingApprove(false);
        setReason("");
        setError(null);
        window.scrollTo({top: 0, behavior: "smooth"});
    };

    const handleBack = (): void => {
        setSelected(null);
        setIsDeclining(false);
        setIsConfirmingApprove(false);
        setReason("");
        setError(null);
    };

    // Removes the request from the list. Replace with the approve/decline API call when it exists.
    const finishRequest = (id: string): void => {
        removePending(id);
        setRequests(getPending());
        handleBack();
    };

    const handleConfirmDecline = (): void => {
        if (!selected) return;
        if (!reason.trim()) {
            setError("Enter a reason before declining.");
            return;
        }
        finishRequest(selected.id);
    };

    if (selected) {
        const sections = buildSummarySections(selected.details, selected.medical_history);

        return (
            <div className="flex flex-col gap-6">
                <button
                    type="button"
                    onClick={handleBack}
                    className="self-start text-sm font-semibold text-primary hover:text-primaryDark"
                >
                    ← Back to requests
                </button>

                <div>
                    <h2 className="font-heading text-xl font-semibold text-textPrimary">
                        {getName(selected)}
                    </h2>
                    <p className="mt-1 text-sm text-textMuted">
                        Submitted {new Date(selected.submitted_at).toLocaleString()}
                    </p>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-info/30 bg-info/10 px-4 py-3.5 text-sm text-info">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                    <p>
                        Review the whole registration below. Approve accepts this patient's account. Decline
                        rejects it and requires a reason. Patients cannot sign in until their account is approved.
                    </p>
                </div>

                {sections.length === 0 ? (
                    <p className="rounded-xl border border-border bg-white p-5 text-sm text-textMuted">
                        No details were submitted with this registration.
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
                                setError(null);
                            }}
                            rows={3}
                            className="rounded-xl border border-border bg-white px-4 py-3 text-sm text-textPrimary focus:border-primary focus:outline-none"
                        />
                    </div>
                )}

                {error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
                    >
                        {error}
                    </p>
                )}

                <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-white/95 px-4 py-4 backdrop-blur sm:mx-0 sm:px-0">
                    {isDeclining ? (
                        <>
                            <button
                                type="button"
                                onClick={() => setIsDeclining(false)}
                                className={secondaryButton}
                            >
                                Cancel
                            </button>
                            <button type="button" onClick={handleConfirmDecline} className={primaryButton}>
                                Confirm decline
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={() => setIsDeclining(true)}
                                className={secondaryButton}
                            >
                                Decline
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsConfirmingApprove(true)}
                                className={primaryButton}
                            >
                                Approve
                            </button>
                        </>
                    )}
                </div>

                {isConfirmingApprove && (
                    <ConfirmModal
                        title="Approve this account?"
                        message={`${getName(selected)} will be able to sign in after approval.`}
                        confirmLabel="Approve"
                        onConfirm={() => {
                            setIsConfirmingApprove(false);
                            finishRequest(selected.id);
                        }}
                        onCancel={() => setIsConfirmingApprove(false)}
                    />
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="font-heading text-xl font-semibold text-textPrimary">
                        New requested accounts
                    </h2>
                    <p className="mt-1 text-sm text-textMuted">
                        Patients who registered themselves and are waiting for medical personnel approval.
                    </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    <UserPlus className="h-3.5 w-3.5" strokeWidth={2} />
                    {requests.length} pending
                </span>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-info/30 bg-info/10 px-4 py-3.5 text-sm text-info">
                <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                <p>
                    Select View to review an application. Check the whole registration before you approve or decline it.
                    Patients cannot sign in until their account is approved.
                </p>
            </div>

            {requests.length === 0 ? (
                <p className="rounded-xl border border-border bg-white p-5 text-sm text-textMuted">
                    No new requested accounts right now.
                </p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {requests.map((r) => (
                        <li
                            key={r.id}
                            className="flex items-center justify-between gap-4 rounded-xl border border-border bg-white p-4"
                        >
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-textPrimary">{getName(r)}</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-textMuted">
                                    <Clock className="h-3 w-3" strokeWidth={2} />
                                    ID {String(r.details.patient_id ?? "-")} ·{" "}
                                    {new Date(r.submitted_at).toLocaleDateString()}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleView(r)}
                                className={primaryButton}
                            >
                                <Eye className="mr-1.5 inline h-3.5 w-3.5" strokeWidth={2} />
                                View
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
import { useEffect, useState, type FormEvent } from "react";
import { TermsAgreementModal } from "/@/components/legal/TermsAgreementModal";
import { focusRing } from "/@/components/register/authShared";
import {
  ACCEPTED_FORM_TYPES,
  ApplicationFormUpload,
  type ReadStatus,
} from "/@/components/register/ApplicationFormUpload";
import {
  DETAIL_GROUPS,
  DETAIL_KEYS,
  EMPTY_DETAIL_VALUES,
  RegisterDetailsStep,
  calculateAge,
  getGroupErrors,
  getStudentIdError,
  hasGroupErrors,
  mergeExtracted,
  resolveDetails,
  type DetailKey,
  type DetailValues,
  type ExtractedForm,
} from "/@/components/register/RegisterDetails";
import MedicalHistoryForm from "/@/components/MedicalHistoryForm";
import RegistrationPreview, {
  buildSummarySections,
} from "/@/components/register/RegistrationPreview";
import {
  Reveal,
  ScrollReveal,
  scrollStair,
} from "/@/components/landinganim";
import {apiClient} from "/@/api/axios_client";
import {API_ENDPOINTS} from "/@/config/ApiConfig";

// TEMP: set to false, or delete this flag and the skip button below, when testing is done.
const SHOW_SKIP_UPLOAD = true;

const STEPS = [
  "Application form",
  ...DETAIL_GROUPS.map((group) => group.title),
  "Medical history",
];

const MEDICAL_STEP = STEPS.length - 1;

// Must match the fields in MedicalHistoryForm, or submission is blocked.
const REQUIRED_MEDICAL = [
  "smoking",
  "vaping",
  "alcohol_intake",
  "heart_rate",
  "temperature",
  "spo2",
  "weight",
  "height",
  "chest_xray",
  "cbc",
  "urinalysis",
  "recommendation",
];

type MedicalValues = Record<string, string | string[]>;

const DETAIL_KEY_SET = new Set<string>(DETAIL_KEYS);

function formDataToMedical(fd: FormData): MedicalValues {
  const out: MedicalValues = {};
  fd.forEach((value, key) => {
    if (DETAIL_KEY_SET.has(key) || typeof value !== "string") return;
    const existing = out[key];
    if (existing === undefined) out[key] = value;
    else out[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
  });
  return out;
}

/** Blank answers are dropped so the backend treats optional fields as absent, not "". */
function withoutBlanks(values: Record<string, string | string[]>): Record<string, string | string[]> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) =>
      Array.isArray(value) ? value.length > 0 : value.trim() !== ""
    )
  );
}

async function readApplicationForm(file: File): Promise<ExtractedForm> {
  const body = new FormData();
  body.append("file", file);
  const response = await apiClient<ExtractedForm>(API_ENDPOINTS.ocr.application_form, {
    method: "POST",
    data: body,
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
}

const primaryButton = `rounded-xl bg-primary px-6 py-3.5 text-base font-semibold text-white shadow-card transition-colors duration-200 hover:bg-primaryDark disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;

const secondaryButton = `rounded-xl px-5 py-3 text-sm font-semibold text-textSecondary transition-colors duration-200 hover:text-textPrimary ${focusRing}`;

const UPLOAD_STEPS = [
  "Log in to the UCC AIMS - Student Portal.",
  "Open the Profile tab.",
  "Click Printer-friendly format. The application form will appear.",
  "Download it, or take a screenshot of it.",
  "Upload it below.",
];

function UploadInstructions() {
  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <h3 className="text-sm font-semibold text-textPrimary">
        Where to find your application form
      </h3>
      <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-textSecondary marker:text-textMuted">
        {UPLOAD_STEPS.map((step, index) => (
          <ScrollReveal key={step} as="li" variants={scrollStair} custom={index}>
            {step}
          </ScrollReveal>
        ))}
      </ol>
    </section>
  );
}

type RegisterFormProps = {
  onSuccess: (message: string) => void;
};

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(false);
  const [readStatus, setReadStatus] = useState<ReadStatus>("idle");
  const [readMessage, setReadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [values, setValues] = useState<DetailValues>(EMPTY_DETAIL_VALUES);
  const [showErrors, setShowErrors] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingMedical, setPendingMedical] = useState<MedicalValues | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isAgreementOpen, setIsAgreementOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const isLastStep = stepIndex === MEDICAL_STEP;
  const currentGroup =
    stepIndex >= 1 && stepIndex < MEDICAL_STEP ? DETAIL_GROUPS[stepIndex - 1] : null;
  const isReading = readStatus === "reading";
  const canContinueFromUpload =
    skipped || (Boolean(file) && readStatus === "done" && !isReading);

  const update = (key: DetailKey, value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const moveTo = (index: number) => {
    setSubmitError(null);
    setShowErrors(false);
    setStepIndex(index);
  };

  const handleFile = async (selected: File) => {
    if (!ACCEPTED_FORM_TYPES.test(selected.type)) {
      setUploadError("Upload an image or PDF of the application form.");
      return;
    }

    setUploadError(null);
    setSkipped(false);
    setFile(selected);
    setPreview(selected.type.startsWith("image/") ? URL.createObjectURL(selected) : null);
    setReadStatus("reading");
    setReadMessage(null);

    try {
      const data = await readApplicationForm(selected);
      setValues((prev) => mergeExtracted(prev, data));

      const extractedId = data.patient_id?.trim() ?? "";
      const hasValidId = extractedId !== "" && getStudentIdError(extractedId) === null;

      if (hasValidId) {
        setReadStatus("done");
        setReadMessage("We filled in your details from the form. Check them on the next steps.");
      } else {
        setReadStatus("error");
        setReadMessage(
          "We could not find a valid student ID on this form. Upload a clearer photo or PDF."
        );
      }
    } catch {
      setReadStatus("error");
      setReadMessage("We could not read this form. Upload a clearer photo or PDF.");
    }
  };

  // TEMP: skips the upload so the rest of the form can be tested.
  const skipUpload = () => {
    setSkipped(true);
    setUploadError(null);
    moveTo(1);
  };

  const goNext = () => {
    if (stepIndex === 0) {
      if (canContinueFromUpload) moveTo(1);
      return;
    }
    if (currentGroup) {
      if (hasGroupErrors(currentGroup, values)) {
        setShowErrors(true);
        return;
      }
      moveTo(stepIndex + 1);
    }
  };

  const goBack = () => moveTo(Math.max(0, stepIndex - 1));

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isLastStep) return;
    setSubmitError(null);

    if (!skipped && !file) {
      setSubmitError("Upload the application form before submitting.");
      moveTo(0);
      return;
    }

    const invalidIndex = DETAIL_GROUPS.findIndex((group) => hasGroupErrors(group, values));
    if (invalidIndex >= 0) {
      moveTo(invalidIndex + 1);
      setShowErrors(true);
      setSubmitError("Some details are missing. Complete them before submitting.");
      return;
    }

    const fd = new FormData(e.currentTarget);
    const missing = REQUIRED_MEDICAL.filter((name) => !String(fd.get(name) ?? "").trim());
    if (missing.length > 0) {
      setSubmitError("Complete the required items in Medical history.");
      return;
    }

    // Save the answers, then show the review screen. Terms come after the review.
    setPendingMedical(formDataToMedical(fd));
    setShowPreview(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEditPreview = () => {
    setSubmitError(null);
    setShowPreview(false);
  };

  const handleConfirmPreview = () => {
    setIsAgreementOpen(true);
  };

  const handleAgreementAccepted = async () => {
    setIsAgreementOpen(false);
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const details = resolveDetails(values);
      const body = new FormData();
      if (file) body.append("application_form", file);
      body.append(
        "data",
        JSON.stringify({
          ...withoutBlanks(details),
          age: calculateAge(values.birthday),
          medical_history: withoutBlanks(pendingMedical ?? {}),
          accepted_terms: true,
          accepted_at: new Date().toISOString(),
        })
      );

      await apiClient(API_ENDPOINTS.patient.pre_register, {
        method: "POST",
        data: body,
        headers: { "Content-Type": "multipart/form-data" },
      });

      onSuccess(
        `Your application was submitted. We will email ${details.email} once an admin approves your account.`
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const summarySections = showPreview
    ? buildSummarySections(resolveDetails(values), pendingMedical ?? {})
    : [];

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="relative mt-8 flex w-full flex-col gap-6 text-left"
    >
      {submitError ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3.5 text-sm text-danger"
        >
          {submitError}
        </p>
      ) : null}

      {/* Stays mounted while the review shows, so the medical answers are kept. */}
      <div className={showPreview ? "hidden" : "flex flex-col gap-6"}>
        <div>
          <div className="mb-2 flex items-center justify-between text-xs text-textMuted">
            <span>
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            <span className="font-medium text-textPrimary">{STEPS[stepIndex]}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        <Reveal key={stepIndex} className="flex flex-col gap-6">
          {stepIndex === 0 && (
            <>
              <UploadInstructions />

              <ApplicationFormUpload
                file={file}
                preview={preview}
                status={readStatus}
                message={readMessage}
                error={uploadError}
                onSelect={handleFile}
              />

              {SHOW_SKIP_UPLOAD && !file && (
                <button
                  type="button"
                  onClick={skipUpload}
                  className={`self-start rounded text-sm font-medium text-textMuted underline underline-offset-4 transition-colors duration-200 hover:text-primary ${focusRing}`}
                >
                  Skip upload
                </button>
              )}
            </>
          )}

          {currentGroup && (
            <RegisterDetailsStep
              group={currentGroup}
              values={values}
              errors={getGroupErrors(currentGroup, values)}
              showErrors={showErrors}
              onChange={update}
            />
          )}

          {isLastStep && <MedicalHistoryForm sex={values.sex} />}
        </Reveal>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
          {stepIndex > 0 ? (
            <button type="button" onClick={goBack} className={secondaryButton}>
              Back
            </button>
          ) : (
            <span />
          )}

          {!isLastStep ? (
            <button
              type="button"
              onClick={goNext}
              disabled={stepIndex === 0 && !canContinueFromUpload}
              className={primaryButton}
            >
              Next
            </button>
          ) : (
            <button type="submit" className={primaryButton}>
              Review application
            </button>
          )}
        </div>
      </div>

      {showPreview && (
        <RegistrationPreview
          sections={summarySections}
          onEdit={handleEditPreview}
          onConfirm={handleConfirmPreview}
          isSubmitting={isSubmitting}
        />
      )}

      {isAgreementOpen && (
        <TermsAgreementModal
          onAccept={handleAgreementAccepted}
          onCancel={() => setIsAgreementOpen(false)}
        />
      )}
    </form>
  );
}
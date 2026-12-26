import type { ExaminationResults } from "./patient.sample";
import { Field, Section, formatDateValue } from "./ProfileSection";

export default function ExaminationResultsTab({
  chest_xray,
  cbc,
  urinalysis,
  recommendation,
  created_at,
  updated_at,
  onEdit,
}: ExaminationResults & { onEdit?: () => void }) {
  return (
    <div className="space-y-5">
      <Section
        title="Examination results"
        description="Laboratory and imaging findings"
        onEdit={onEdit}
        columns={3}
      >
        <Field label="Chest X-ray" value={chest_xray} />
        <Field label="CBC" value={cbc} />
        <Field label="Urinalysis" value={urinalysis} />
      </Section>

      <section className="rounded-2xl border border-border bg-white p-6 sm:p-7">
        <h2 className="text-base font-bold text-textPrimary">Recommendation</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-textSecondary">
          {recommendation?.trim() || "No recommendation has been added yet."}
        </p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-4 text-xs text-textMuted">
          <span>Created {formatDateValue(created_at, { time: true }) ?? "—"}</span>
          <span>Updated {formatDateValue(updated_at, { time: true }) ?? "—"}</span>
        </div>
      </section>
    </div>
  );
}
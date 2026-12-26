import type { MedicalHistory } from "./patient.sample";
import { Field, Section, formatDateValue } from "./ProfileSection";

const yesNo = (value: boolean | null | undefined) =>
  value === true ? "Yes" : value === false ? "No" : null;

export default function MedicalHistoryTab({
  hospitalization_operation,
  hospitalization_year,
  diagnosis,
  allergy_medicine,
  allergy_food,
  smoking,
  vaping,
  alcohol_intake,
  last_menstrual_period,
  family_planning_method,
  onEdit,
}: MedicalHistory & { onEdit?: () => void }) {
  return (
    <div className="space-y-5">
      <Section
        title="Hospitalization"
        description="Past admissions and procedures"
        onEdit={onEdit}
        columns={3}
      >
        <Field label="Hospitalization or operation" value={hospitalization_operation} />
        <Field label="Year" value={hospitalization_year} />
        <Field label="Diagnosis" value={diagnosis} />
      </Section>

      <Section title="Allergies" description="Known reactions to medication or food" onEdit={onEdit} columns={2}>
        <Field label="Medication" value={allergy_medicine} />
        <Field label="Food" value={allergy_food} />
      </Section>

      <Section title="Lifestyle" description="Habits reported at registration" onEdit={onEdit} columns={3}>
        <Field label="Smoking" value={yesNo(smoking)} />
        <Field label="Vaping" value={yesNo(vaping)} />
        <Field label="Alcohol intake" value={yesNo(alcohol_intake)} />
      </Section>

      <Section title="Reproductive health" onEdit={onEdit} columns={2}>
        <Field label="Last menstrual period" value={formatDateValue(last_menstrual_period)} />
        <Field label="Family planning method" value={family_planning_method} />
      </Section>
    </div>
  );
}
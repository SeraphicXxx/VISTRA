import type { FamilyHistory } from "./patient.sample";
import { Field, Section } from "./ProfileSection";

export default function FamilyHistoryTab({
  conditions,
  onEdit,
}: FamilyHistory & { onEdit?: () => void }) {
  const items = conditions ?? [];

  return (
    <Section
      title="Family history"
      description="Conditions that run in your family"
      onEdit={onEdit}
      columns={1}
    >
      {items.length > 0 ? (
        <div className="col-span-full flex flex-wrap gap-2 py-5">
          {items.map((condition) => (
            <span
              key={condition}
              className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primaryDark"
            >
              {condition}
            </span>
          ))}
        </div>
      ) : (
        <Field label="Conditions" value={null} />
      )}
    </Section>
  );
}
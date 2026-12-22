import type { FamilyHistory } from "./patient.sample";
import { FieldGrid, InfoCard, InfoField } from "/@/components/ProfileShared";

export default function FamilyHistoryTab({
  conditions,
  onEdit,
}: FamilyHistory & { onEdit?: () => void }) {
  const value = conditions?.length ? conditions.join(", ") : null;

  return (
    <InfoCard title="Family History" onEdit={onEdit}>
      <FieldGrid>
        <InfoField label="Family History / Condition" value={value} />
      </FieldGrid>
    </InfoCard>
  );
}

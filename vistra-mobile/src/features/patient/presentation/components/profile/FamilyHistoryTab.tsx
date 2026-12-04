import { FieldGrid, InfoCard, InfoField } from "@/features/patient/presentation/components/profile/ProfileShared";
import type { FamilyHistory } from "@/features/patient/data/mock/profile";
import { profileStyles as styles } from "@/features/patient/presentation/styles/profile.styles";
import { View } from "react-native";

export function FamilyHistoryTab(family: FamilyHistory) {
  return (
    <View style={styles.stack}>
      <InfoCard title="Family History">
        <FieldGrid>
          <InfoField
            label="Family History"
            value={family.family_history.join(", ")}
            full
          />
          <InfoField label="Other Family History" value={family.family_history_others} full />
          <InfoField label="Family Planning Method" value={family.family_planning_method} full />
        </FieldGrid>
      </InfoCard>
    </View>
  );
}
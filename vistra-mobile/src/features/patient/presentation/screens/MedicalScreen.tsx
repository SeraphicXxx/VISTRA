import { VisitList } from "@/features/patient/presentation/components/visits/VisitList";
import { usePatientMedicalTab } from "@/features/patient/application/hooks/usePatientOverview";
import { overviewStyles as styles } from "@/features/patient/presentation/styles/overview.styles";
import { View } from "react-native";

export default function MedicalScreen() {
  const { data, isLoading, error, refetch } = usePatientMedicalTab();

  const visits = (data ?? []).map((visit) => ({
    id: String(visit.id),
    date: visit.visit_date,
    title: visit.complaint || "Medical visit",
    provider: visit.doctor || "Clinic",
    type: visit.treatment_type,
    status: visit.status,
    details: [
      { label: "Treatment", value: visit.treatment },
      ...(visit.treatment_type
        ? [{ label: "Type", value: visit.treatment_type }]
        : []),
    ],
  }));

  return (
    <View style={styles.safe}>
      <VisitList
        title="Medical Records"
        subtitle="Your clinic records and visit history"
        visits={visits}
        isLoading={isLoading}
        error={error}
        onRetry={() => refetch()}
        emptyText="Your medical records will appear here after your first clinic visit."
      />
    </View>
  );
}

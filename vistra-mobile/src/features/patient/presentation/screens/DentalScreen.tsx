import { VisitList } from "@/features/patient/presentation/components/visits/VisitList";
import { usePatientDentalTab } from "@/features/patient/application/hooks/usePatientOverview";
import { overviewStyles as styles } from "@/features/patient/presentation/styles/overview.styles";
import { View } from "react-native";

export default function DentalScreen() {
  const { data, isLoading, error, refetch } = usePatientDentalTab();

  const visits = (data ?? []).map((visit) => ({
    id: String(visit.id),
    date: visit.visit_date,
    title: visit.notes || "Dental visit",
    provider: visit.dentist || "Clinic",
    status: visit.status,
    details: [
      { label: "Medication", value: visit.medication ?? "—" },
      { label: "Calculus", value: visit.calculus ?? "—" },
      { label: "Notes", value: visit.notes ?? "—" },
    ],
  }));

  return (
    <View style={styles.safe}>
      <VisitList
        title="Dental Records"
        subtitle="Your dental treatments and check-ups"
        visits={visits}
        isLoading={isLoading}
        error={error}
        onRetry={() => refetch()}
        emptyText="Your dental records will appear here after your first dental visit."
      />
    </View>
  );
}

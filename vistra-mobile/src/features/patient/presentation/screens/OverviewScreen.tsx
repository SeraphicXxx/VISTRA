import { Reveal } from "@/shared/components/Reveal";
import { HealthSummaryRow } from "@/features/patient/presentation/components/overview/HealthSummaryRow";
import { RecentVisitsPanel } from "@/features/patient/presentation/components/overview/RecentVisitsPanel";
import { UpcomingAppointmentCard } from "@/features/patient/presentation/components/overview/UpcomingAppointmentCard";
import { VitalsRow } from "@/features/patient/presentation/components/overview/VitalsRow";
import { WelcomeHero } from "@/features/patient/presentation/components/overview/WelcomeHero";
import { ComingSoonCard } from "@/features/patient/presentation/components/overview/ComingSoonCard";
import { brand } from "@/shared/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { ScrollView, Text, View } from "react-native";
import { overviewStyles as styles } from "@/features/patient/presentation/styles/overview.styles";
import {
  usePatientAppointments,
  usePatientLatestVitalSigns,
  usePatientMedicalDentalSummary,
} from "@/features/patient/application/hooks/usePatientOverview";
import { usePatientProfile } from "@/features/patient/application/hooks/usePatientProfile";
import { useMemo } from "react";

const FULL_WIDTH = { alignSelf: "stretch" as const };

export default function OverviewScreen() {
  const profile = usePatientProfile();
  const appointments = usePatientAppointments();
  const medicalDental = usePatientMedicalDentalSummary();
  const latestVitals = usePatientLatestVitalSigns();

  const data = useMemo(() => {
    const upcoming = appointments.data
      ? appointments.data
          .filter((a) => a.status !== "completed")
          .sort(
            (a, b) =>
              new Date(a.date).getTime() - new Date(b.date).getTime()
          )[0] ?? null
      : null;

    return {
      name: profile.data?.name ?? "Patient",
      studentId: profile.data?.patient_id ?? "--",
      age: profile.data?.age,
      medicalStatus: undefined,
      upcomingAppointment: upcoming,
      recentVisits: medicalDental.data ?? [],
      visitCount: appointments.data ? appointments.data.length : 0,
    };
  }, [profile.data, appointments.data, medicalDental.data]);
  const isLoading =
    profile.isLoading || appointments.isLoading || medicalDental.isLoading || latestVitals.isLoading;

  return (
    <View style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <Reveal delay={0} distance={16} style={FULL_WIDTH}>
            <View style={styles.comingSoonContainer}>
              <Ionicons name="reload-circle" size={32} color={brand.primaryDark} />
              <Text style={styles.comingSoonTitle}>Loading your overview…</Text>
            </View>
          </Reveal>
        ) : (
          <>
            <Reveal delay={0} distance={16} style={FULL_WIDTH}>
              <WelcomeHero name={data.name} studentId={data.studentId} />
            </Reveal>

            <Reveal delay={120} distance={20} style={FULL_WIDTH}>
              <UpcomingAppointmentCard
                appointment={{
                  id: data.upcomingAppointment?.id ?? "0",
                  type: data.upcomingAppointment?.type ?? "Medical check-up",
                  doctor: data.upcomingAppointment?.doctor ?? "Clinic",
                  date: data.upcomingAppointment?.date ?? new Date().toISOString(),
                  time: data.upcomingAppointment?.time ?? "--:--",
                  status: (data.upcomingAppointment?.status ??
                    "pending") as
                    | "pending"
                    | "upcoming"
                    | "completed"
                    | "declined",
                  reason: data.upcomingAppointment?.reason,
                }}
              />
            </Reveal>

            <Reveal delay={240} distance={20} style={FULL_WIDTH}>
              <HealthSummaryRow
                visitCount={data.visitCount}
                medicalStatus={data.medicalStatus ?? "No record yet"}
              />
            </Reveal>

            <Reveal delay={360} distance={20} style={FULL_WIDTH}>
              <VitalsRow vitals={latestVitals.data ?? null} />
            </Reveal>

            <Reveal delay={480} distance={20} style={FULL_WIDTH}>
              <ComingSoonCard
                title="Health Risk Prediction"
                subtitle="Estimated risk percentages based on your records will appear here."
                iconName="alert-circle-outline"
              />
            </Reveal>

            <Reveal delay={600} distance={24} style={FULL_WIDTH}>
              <RecentVisitsPanel visits={data.recentVisits} />
            </Reveal>
          </>
        )}
      </ScrollView>
    </View>
  );
}

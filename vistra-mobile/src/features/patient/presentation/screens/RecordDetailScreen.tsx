import { Reveal } from "@/shared/components/Reveal";
import { SubHeader } from "@/features/patient/presentation/components/navigation/SubHeader";
import { brand } from "@/shared/constants/theme";
import { normalizeRecordStatus } from "@/features/patient/presentation/constants/status";
import { recordDetailStyles as styles } from "@/features/patient/presentation/styles/recordDetail.styles";
import { usePatientMedicalRecord } from "@/features/patient/application/hooks/usePatientOverview";
import { formatDate } from "@/shared/utilities/dates";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

const STATUS_META = {
  "in-progress": { label: "In progress", color: "#d97706", background: "#fef3c7" },
  "follow-up": { label: "Follow-up", color: brand.textSecondary, background: brand.border },
  completed: { label: "Completed", color: brand.primaryDark, background: "rgba(20,184,166,0.12)" },
} as const;

const initialsOf = (name: string) =>
  name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

function SpecRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.specRow, last && styles.specRowLast]}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

export default function MedicalRecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: record, isLoading, error, refetch } = usePatientMedicalRecord(id);

  if (isLoading) {
    return (
      <View style={styles.safe}>
        <SubHeader title="Medical Record" backTo="/(patient)/records" />
        <ActivityIndicator size="large" color={brand.primaryDark} style={{ marginTop: 48 }} />
      </View>
    );
  }

  if (!record) {
    return (
      <View style={styles.safe}>
        <SubHeader title="Medical Record" backTo="/(patient)/records" />
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No record found</Text>
          <Text style={styles.emptyText}>
            {error?.message ?? "This record may have been removed."}
          </Text>
          {error ? (
            <Pressable onPress={() => refetch()} style={styles.lastVisitChip}>
              <Text style={styles.lastVisitChipText}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  }

  const status = STATUS_META[normalizeRecordStatus(record.status)];
  const doctor = record.staff_name || "Clinic";
  const title = record.complaint || record.treatment_type || "Medical record";

  return (
    <View style={styles.safe}>
      <SubHeader title="Medical Record" backTo="/(patient)/records" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Reveal delay={0} distance={14}>
          <View style={styles.header}>
            <View style={styles.eyebrowRow}>
              <Text style={styles.eyebrow}>MEDICAL RECORD</Text>
            </View>
            <Text style={styles.pageTitle}>{title}</Text>

            <View style={styles.doctorRow}>
              <View style={styles.doctorAvatar}>
                <Text style={styles.doctorAvatarText}>{initialsOf(doctor)}</Text>
              </View>
              <View style={styles.doctorBody}>
                <Text style={styles.doctorName}>{doctor}</Text>
                <Text style={styles.metaText}>{formatDate(record.visit_date)}</Text>
              </View>
              <View style={[styles.statusPill, { backgroundColor: status.background }]}>
                <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
              </View>
            </View>
          </View>
        </Reveal>

        <Reveal delay={60} distance={14}>
          <View style={styles.lastVisit}>
            <View>
              <Text style={styles.lastVisitLabel}>PATIENT</Text>
              <Text style={styles.lastVisitValue}>{record.patient_name}</Text>
            </View>
            <View>
              <Text style={styles.lastVisitLabel}>VISIT DATE</Text>
              <Text style={styles.lastVisitValue}>{formatDate(record.visit_date)}</Text>
            </View>
          </View>
        </Reveal>

        <Reveal delay={120} distance={14}>
          <View style={styles.diagnosisCard}>
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Chief complaint</Text>
              <Text style={styles.cardSubtitle}>{formatDate(record.visit_date)}</Text>
            </View>
            <Text style={styles.diagnosisText}>
              {record.complaint || "No complaint recorded."}
            </Text>
          </View>
        </Reveal>

        <Reveal delay={200} distance={14}>
          <View style={styles.card}>
            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>Clinical details</Text>
              <Text style={styles.cardSubtitle}>{record.treatment_type ?? "Consultation"}</Text>
            </View>

            <View style={styles.specList}>
              <SpecRow label="Treatment" value={record.treatment || "—"} />
              <SpecRow label="Visit type" value={record.type || "—"} />
              <SpecRow label="Status" value={status.label} last />
            </View>
          </View>
        </Reveal>
      </ScrollView>
    </View>
  );
}

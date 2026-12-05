import { Reveal } from "@/shared/components/Reveal";
import { SubHeader } from "@/features/patient/presentation/components/navigation/SubHeader";
import { APPOINTMENT_STATUS_META } from "@/features/patient/presentation/constants/status";
import type { AppointmentStatus } from "@/features/patient/domain/models/appointment";
import { usePatientAppointment } from "@/features/patient/application/hooks/usePatientOverview";
import {
  useAppointmentAttachments,
  useDownloadAttachment,
} from "@/features/patient/application/hooks/useAppointmentAttachments";
import type { AttachmentRecord } from "@/features/patient/data/api/attachmentService";
import { appointmentDetailStyles as styles } from "@/features/patient/presentation/styles/appointmentDetail.styles";
import { brand } from "@/shared/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const STEP_INDEX: Record<AppointmentStatus, number> = {
  pending: 0,
  upcoming: 1,
  completed: 2,
  declined: 1,
};

const DAY_MS = 86400000;

const formatFileSize = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export default function AppointmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: appointment, isLoading } = usePatientAppointment(id);
  const attachments = useAppointmentAttachments(id);
  const download = useDownloadAttachment();

  const openAttachment = (file: AttachmentRecord) => {
    download.mutate(file, {
      onError: (error) => {
        Alert.alert(
          "Could not open file",
          error instanceof Error ? error.message : "Please try again."
        );
      },
    });
  };

  if (isLoading) {
    return (
      <View style={styles.safe}>
        <SubHeader title="Appointment" backTo="/(patient)/appointments" />
        <ActivityIndicator
          size="large"
          color={brand.primaryDark}
          style={{ marginTop: 48 }}
        />
      </View>
    );
  }

  if (!appointment) {
    return (
      <View style={styles.safe}>
        <SubHeader title="Appointment" backTo="/(patient)/appointments" />
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No appointment found</Text>
          <Text style={styles.emptyText}>This appointment may have been removed.</Text>
        </View>
      </View>
    );
  }

  const meta = APPOINTMENT_STATUS_META[appointment.status];
  const date = new Date(appointment.date);
  const dateLabel = `${MONTHS_LONG[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(appointment.date);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / DAY_MS);

  const countNumber = diff === 0 ? "Today" : String(Math.abs(diff));
  const countUnit = diff === 0 ? "" : diff > 0 ? "days to go" : "days ago";

  const steps =
    appointment.status === "declined"
      ? ["Requested", "Declined"]
      : ["Requested", "Confirmed", "Completed"];
  const currentIndex = STEP_INDEX[appointment.status];

  return (
    <View style={styles.safe}>
      <SubHeader title="Appointment" backTo="/(patient)/appointments" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Reveal delay={0} distance={14}>
          <Text style={styles.eyebrow}>APPOINTMENT</Text>
        </Reveal>

        <Reveal delay={80} distance={14}>
          <View style={styles.hero}>
            <View style={styles.heroOrb} />

            <View style={styles.heroTop}>
              <Text style={styles.heroLabel}>{diff >= 0 ? "Upcoming" : "Past visit"}</Text>
              <View style={styles.heroPill}>
                <View style={[styles.statusDot, { backgroundColor: meta.color }]} />
                <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
              </View>
            </View>

            <View style={styles.heroCountRow}>
              <Text style={styles.heroCount}>{countNumber}</Text>
              {countUnit !== "" && <Text style={styles.heroCountUnit}>{countUnit}</Text>}
            </View>

            <View style={styles.heroDivider} />

            <Text style={styles.heroType}>{appointment.type}</Text>
            <Text style={styles.heroMeta}>
              {appointment.doctor} · {dateLabel}
            </Text>
          </View>
        </Reveal>

        <Reveal delay={160} distance={14}>
          <View style={styles.factRow}>
            <View style={styles.fact}>
              <Text style={styles.factLabel}>Time</Text>
              <Text style={styles.factValue}>{appointment.time}</Text>
            </View>
            <View style={styles.fact}>
              <Text style={styles.factLabel}>Reference</Text>
              <Text style={styles.factValue}>#{appointment.id}</Text>
            </View>
          </View>
        </Reveal>

        <Reveal delay={240} distance={14}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Progress</Text>

            <View>
              {steps.map((label, index) => {
                const reached = index <= currentIndex;
                const last = index === steps.length - 1;

                return (
                  <View key={label} style={styles.stepRow}>
                    <View style={styles.stepRail}>
                      <View
                        style={[
                          styles.stepDot,
                          reached && { backgroundColor: meta.color, borderColor: meta.color },
                        ]}
                      />
                      {!last && (
                        <View
                          style={[
                            styles.stepLine,
                            index < currentIndex && { backgroundColor: meta.color },
                          ]}
                        />
                      )}
                    </View>
                    <Text style={[styles.stepLabel, reached && { color: meta.color }]}>
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={[styles.banner, { backgroundColor: meta.background }]}>
              <View style={[styles.bannerDot, { backgroundColor: meta.color }]} />
              <Text style={styles.bannerText}>{meta.message}</Text>
            </View>
          </View>
        </Reveal>

        <Reveal delay={320} distance={14}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Notes</Text>
            <View style={styles.notesBlock}>
              <View style={styles.notesBar} />
              <Text style={styles.notesText}>
                {appointment.reason ?? "No notes provided."}
              </Text>
            </View>
          </View>
        </Reveal>

        <Reveal delay={400} distance={14}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Attachments</Text>

            {attachments.isLoading ? (
              <ActivityIndicator color={brand.primaryDark} />
            ) : attachments.error ? (
              attachments.isFetching ? (
                <ActivityIndicator color={brand.primaryDark} />
              ) : (
                <Pressable
                  onPress={() => attachments.refetch()}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading attachments"
                >
                  <Text style={styles.attachEmpty}>
                    Could not load attachments. Tap to retry.
                  </Text>
                </Pressable>
              )
            ) : attachments.data && attachments.data.length > 0 ? (
              attachments.data.map((file) => {
                const busy = download.isPending && download.variables?.id === file.id;

                return (
                  <Pressable
                    key={file.id}
                    onPress={() => openAttachment(file)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${file.file_name}`}
                    style={styles.attachRow}
                  >
                    <Ionicons
                      name={
                        file.mime_type === "application/pdf"
                          ? "document-text"
                          : "image"
                      }
                      size={18}
                      color={brand.primaryDark}
                    />
                    <View style={styles.attachBody}>
                      <Text style={styles.attachName} numberOfLines={2}>
                        {file.file_name}
                      </Text>
                      <Text style={styles.attachMeta}>
                        {formatFileSize(file.file_size)}
                      </Text>
                    </View>
                    {busy ? (
                      <ActivityIndicator size="small" color={brand.primary} />
                    ) : (
                      <Ionicons
                        name="download-outline"
                        size={18}
                        color={brand.textMuted}
                      />
                    )}
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.attachEmpty}>
                No attachments were uploaded for this appointment.
              </Text>
            )}
          </View>
        </Reveal>
      </ScrollView>
    </View>
  );
}
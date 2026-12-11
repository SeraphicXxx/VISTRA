import { Reveal } from "@/shared/components/Reveal";
import { SubHeader } from "@/features/patient/presentation/components/navigation/SubHeader";
import { APPOINTMENT_STATUS_META } from "@/features/patient/presentation/constants/status";
import type { AppointmentStatus } from "@/features/patient/domain/models/appointment";
import { usePatientAppointment } from "@/features/patient/application/hooks/usePatientOverview";
import {
  useAppointmentAttachments,
  useUploadAppointmentAttachments,
} from "@/features/patient/application/hooks/useAppointmentAttachments";
import {
  pickAttachmentImages,
  pickAttachmentPdf,
  type AttachmentPickResult,
} from "@/features/patient/application/pickAttachments";
import {
  getPendingAttachments,
  removePendingAttachment,
  stagePendingAttachments,
  type PendingAttachment,
} from "@/features/patient/application/pendingAttachments";
import { AttachmentRow } from "@/features/patient/presentation/components/attachments/AttachmentRow";
import { useAttachmentOpener } from "@/features/patient/presentation/hooks/useAttachmentOpener";
import { attachmentStyles } from "@/features/patient/presentation/styles/attachments.styles";
import { appointmentDetailStyles as styles } from "@/features/patient/presentation/styles/appointmentDetail.styles";
import { brand } from "@/shared/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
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

export default function AppointmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: appointment, isLoading } = usePatientAppointment(id);
  const attachments = useAppointmentAttachments(id);
  const { open: openAttachment, isOpening } = useAttachmentOpener();
  const upload = useUploadAppointmentAttachments(id);
  const [pending, setPending] = useState<PendingAttachment[]>([]);

  useEffect(() => {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return;

    let active = true;
    void getPendingAttachments(numericId).then((files) => {
      if (active) setPending(files);
    });

    return () => {
      active = false;
    };
  }, [id]);

  const removePending = async (file: PendingAttachment) => {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return;

    try {
      await removePendingAttachment(file.id);
      setPending(await getPendingAttachments(numericId));
    } catch {
      Alert.alert("Could not remove file", "Please try again.");
    }
  };

  const addFiles = async (pick: () => Promise<AttachmentPickResult>) => {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return;

    let result: AttachmentPickResult;
    try {
      result = await pick();
    } catch {
      Alert.alert("Could not open files", "Please try again.");
      return;
    }

    if (result.rejected > 0) {
      Alert.alert("File too large", "Attachments must be 10 MB or smaller.");
    }
    if (result.accepted.length === 0) return;

    upload.mutate(result.accepted, {
      onSuccess: async (failed) => {
        if (failed.length === 0) return;

        const names = failed.map((file) => file.name).join(", ");
        let saved = false;

        try {
          setPending(await stagePendingAttachments(numericId, failed));
          saved = true;
        } catch {
          saved = false;
        }

        Alert.alert(
          "Some files did not upload",
          saved
            ? `${names} could not be uploaded. Tap Retry below to try again.`
            : `${names} could not be uploaded or saved. Please add them again.`
        );
      },
      onError: (error) => {
        Alert.alert(
          "Could not upload files",
          error instanceof Error ? error.message : "Please try again."
        );
      },
    });
  };

  const retryPending = (file: PendingAttachment) => {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) return;

    upload.mutate([file], {
      onSuccess: async (failed) => {
        if (failed.length > 0) {
          Alert.alert(
            "Upload failed",
            `Could not upload ${file.name}. Check your connection and try again.`
          );
          return;
        }

        try {
          await removePendingAttachment(file.id);
          setPending(await getPendingAttachments(numericId));
        } catch {
          Alert.alert(
            "Uploaded, but not cleared",
            "The file reached the clinic, but the retry entry could not be removed."
          );
        }
      },
      onError: (error) => {
        Alert.alert(
          "Upload failed",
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
            <View style={styles.attachTitleRow}>
              <Text style={styles.cardTitle}>Attachments</Text>
              {upload.isPending && (
                <ActivityIndicator size="small" color={brand.primary} />
              )}
            </View>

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
              attachments.data.map((file) => (
                <AttachmentRow
                  key={file.id}
                  file={file}
                  onPress={openAttachment}
                  busy={isOpening(file)}
                />
              ))
            ) : (
              <Text style={styles.attachEmpty}>
                No attachments were uploaded for this appointment.
              </Text>
            )}

            {pending.map((file) => {
              const uploading =
                upload.isPending && upload.variables?.[0]?.uri === file.uri;

              return (
                <View key={file.id} style={styles.pendingRow}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color="#c62828"
                  />
                  <View style={attachmentStyles.body}>
                    <Text style={attachmentStyles.name} numberOfLines={1}>
                      {file.name}
                    </Text>
                    <Text style={styles.pendingText}>Not uploaded</Text>
                  </View>
                  {uploading ? (
                    <ActivityIndicator size="small" color={brand.primary} />
                  ) : (
                    <Pressable
                      onPress={() => retryPending(file)}
                      disabled={upload.isPending}
                      accessibilityRole="button"
                      accessibilityLabel={`Retry uploading ${file.name}`}
                      style={styles.retryButton}
                    >
                      <Text style={styles.retryText}>Retry</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => void removePending(file)}
                    disabled={upload.isPending}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${file.name}`}
                  >
                    <Ionicons name="close" size={16} color={brand.textMuted} />
                  </Pressable>
                </View>
              );
            })}

            <View style={styles.attachActions}>
              <Pressable
                onPress={() => void addFiles(pickAttachmentImages)}
                disabled={upload.isPending}
                accessibilityRole="button"
                accessibilityLabel="Add photo attachment"
                style={styles.attachButton}
              >
                <Ionicons
                  name="image-outline"
                  size={16}
                  color={brand.primaryDark}
                />
                <Text style={styles.attachButtonText}>Photo</Text>
              </Pressable>
              <Pressable
                onPress={() => void addFiles(pickAttachmentPdf)}
                disabled={upload.isPending}
                accessibilityRole="button"
                accessibilityLabel="Add PDF attachment"
                style={styles.attachButton}
              >
                <Ionicons
                  name="document-text-outline"
                  size={16}
                  color={brand.primaryDark}
                />
                <Text style={styles.attachButtonText}>PDF</Text>
              </Pressable>
            </View>
          </View>
        </Reveal>
      </ScrollView>
    </View>
  );
}
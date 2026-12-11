import { brand } from "@/shared/constants/theme";
import {
  APPOINTMENT_TYPES,
  BOOKING_DAYS,
  FIT_TO_WORK_TYPE,
  TIME_SLOTS,
} from "@/features/patient/presentation/constants/booking";
import type {
  AppointmentAttachmentDraft,
  AppointmentDraft,
} from "@/features/patient/domain/models/appointment";
import {
  pickAttachmentImages,
  pickAttachmentPdf,
  type AttachmentPickResult,
} from "@/features/patient/application/pickAttachments";
import { appointmentsStyles as styles } from "@/features/patient/presentation/styles/appointments.styles";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface NewAppointmentFormProps {
  onSubmit: (draft: AppointmentDraft) => void;
  isSubmitting?: boolean;
}

export function NewAppointmentForm({
  onSubmit,
  isSubmitting = false,
}: NewAppointmentFormProps) {
  const [type, setType] = useState<string | null>(null);
  const [dayIndex, setDayIndex] = useState(0);
  const [time, setTime] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [attachments, setAttachments] = useState<AppointmentAttachmentDraft[]>([]);

  const canSubmit = Boolean(type && time);
  const isFitToWork = type === FIT_TO_WORK_TYPE;

  const addAttachments = async (pick: () => Promise<AttachmentPickResult>) => {
    try {
      const { accepted, rejected } = await pick();

      if (rejected > 0) {
        Alert.alert("File too large", "Attachments must be 10 MB or smaller.");
      }

      setAttachments((prev) => [...prev, ...accepted]);
    } catch {
      Alert.alert("Could not open files", "Please try again.");
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (!type || !time) return;

    onSubmit({
      type,
      dayIso: BOOKING_DAYS[dayIndex],
      time,
      reason: reason.trim() || undefined,
      attachments: isFitToWork && attachments.length ? attachments : undefined,
    });

    setType(null);
    setTime(null);
    setReason("");
    setDayIndex(0);
    setAttachments([]);
  };

  return (
    <View style={styles.formCard}>
      <Text style={styles.formTitle}>New appointment</Text>

      <View style={styles.formSection}>
        <Text style={styles.formLabel}>Type</Text>
        <View style={styles.chipRow}>
          {APPOINTMENT_TYPES.map((item) => {
            const active = type === item;
            return (
              <Pressable
                key={item}
                onPress={() => {
                  setType(item);
                  if (item !== FIT_TO_WORK_TYPE) setAttachments([]);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formLabel}>Date</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayRow}
        >
          {BOOKING_DAYS.map((iso, index) => {
            const d = new Date(iso);
            const active = dayIndex === index;
            return (
              <Pressable
                key={iso}
                onPress={() => setDayIndex(index)}
                style={[styles.dayChip, active && styles.dayChipActive]}
              >
                <Text style={[styles.dayChipDow, active && styles.dayChipTextActive]}>
                  {DAY_NAMES[d.getDay()]}
                </Text>
                <Text style={[styles.dayChipDate, active && styles.dayChipTextActive]}>
                  {d.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formLabel}>Time</Text>
        <View style={styles.chipRow}>
          {TIME_SLOTS.map((slot) => {
            const active = time === slot;
            return (
              <Pressable
                key={slot}
                onPress={() => setTime(slot)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {slot}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.formSection}>
        <Text style={styles.formLabel}>Reason (optional)</Text>
        <TextInput
          value={reason}
          onChangeText={setReason}
          placeholder="Tell us what's bothering you"
          placeholderTextColor={brand.textMuted}
          multiline
          style={styles.reasonInput}
        />
      </View>

      {isFitToWork && (
        <View style={styles.formSection}>
          <Text style={styles.formLabel}>Attachments (optional)</Text>
          <Text style={styles.attachHint}>
            Add supporting documents for your certificate (images or PDF, up to
            10 MB each).
          </Text>

          <View style={styles.attachActions}>
            <Pressable
              onPress={() => void addAttachments(pickAttachmentImages)}
              style={styles.attachButton}
            >
              <Ionicons name="image-outline" size={16} color={brand.primaryDark} />
              <Text style={styles.attachButtonText}>Photo</Text>
            </Pressable>
            <Pressable
              onPress={() => void addAttachments(pickAttachmentPdf)}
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

          {attachments.map((file, index) => (
            <View key={`${file.uri}-${index}`} style={styles.attachRow}>
              <Ionicons
                name={file.mimeType === "application/pdf" ? "document-text" : "image"}
                size={16}
                color={brand.primaryDark}
              />
              <Text style={styles.attachName} numberOfLines={1}>
                {file.name}
              </Text>
              <Pressable
                onPress={() => removeAttachment(index)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${file.name}`}
              >
                <Ionicons name="close" size={16} color={brand.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <Pressable
        onPress={handleSubmit}
        disabled={!canSubmit || isSubmitting}
        style={[
          styles.submitButton,
          (!canSubmit || isSubmitting) && styles.submitDisabled,
        ]}
      >
        <Text style={styles.submitText}>
          {isSubmitting ? "Requesting…" : "Request appointment"}
        </Text>
      </Pressable>
    </View>
  );
}

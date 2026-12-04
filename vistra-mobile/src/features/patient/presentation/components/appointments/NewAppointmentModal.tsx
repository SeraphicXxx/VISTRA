import { NewAppointmentForm } from "@/features/patient/presentation/components/appointments/NewAppointmentForm";
import { brand } from "@/shared/constants/theme";
import type { AppointmentDraft } from "@/features/patient/domain/models/appointment";
import { appointmentsStyles as styles } from "@/features/patient/presentation/styles/appointments.styles";
import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, ScrollView, View } from "react-native";

interface NewAppointmentModalProps {
  visible: boolean;
  onClose: () => void;
  isSubmitting?: boolean;
  onSubmit: (draft: AppointmentDraft) => void;
}

export function NewAppointmentModal({
  visible,
  onClose,
  isSubmitting,
  onSubmit,
}: NewAppointmentModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />

        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetHandle} />
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={16} color={brand.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
          >
            <NewAppointmentForm
              onSubmit={onSubmit}
              isSubmitting={isSubmitting}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
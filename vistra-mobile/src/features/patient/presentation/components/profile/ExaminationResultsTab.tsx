import { usePatientAttachments } from "@/features/patient/application/hooks/useAppointmentAttachments";
import { AttachmentRow } from "@/features/patient/presentation/components/attachments/AttachmentRow";
import { TabState } from "@/features/patient/presentation/components/profile/TabState";
import { useAttachmentOpener } from "@/features/patient/presentation/hooks/useAttachmentOpener";
import { profileStyles as styles } from "@/features/patient/presentation/styles/profile.styles";
import { Text, View } from "react-native";

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export function ExaminationResultsTab() {
  const attachments = usePatientAttachments();
  const { open, isOpening } = useAttachmentOpener();

  return (
    <TabState
      isLoading={attachments.isLoading}
      error={attachments.error}
      onRetry={() => attachments.refetch()}
    >
      {attachments.data && attachments.data.length > 0 ? (
        <View style={styles.resultsList}>
          {attachments.data.map((file) => (
            <View key={file.id} style={styles.resultItem}>
              <AttachmentRow
                file={file}
                onPress={open}
                busy={isOpening(file)}
              />
              <Text style={styles.resultDate}>
                Uploaded {formatDate(file.created_at)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.comingSoonContainer}>
          <Text style={styles.comingSoonTitle}>No examination results yet</Text>
          <Text style={styles.comingSoonSubtitle}>
            Files shared by the clinic will appear here.
          </Text>
        </View>
      )}
    </TabState>
  );
}

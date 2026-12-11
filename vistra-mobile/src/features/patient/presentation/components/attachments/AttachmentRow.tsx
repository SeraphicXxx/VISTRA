import type { AttachmentRecord } from "@/features/patient/data/api/attachmentService";
import { attachmentStyles as styles } from "@/features/patient/presentation/styles/attachments.styles";
import { brand } from "@/shared/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

const formatFileSize = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

interface AttachmentRowProps {
  file: AttachmentRecord;
  onPress: (file: AttachmentRecord) => void;
  busy?: boolean;
}

export function AttachmentRow({ file, onPress, busy = false }: AttachmentRowProps) {
  return (
    <Pressable
      onPress={() => onPress(file)}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={`Open ${file.file_name}`}
      style={styles.row}
    >
      <Ionicons
        name={file.mime_type === "application/pdf" ? "document-text" : "image"}
        size={18}
        color={brand.primaryDark}
      />
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {file.file_name}
        </Text>
        <Text style={styles.meta}>{formatFileSize(file.file_size)}</Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={brand.primary} />
      ) : (
        <Ionicons name="download-outline" size={18} color={brand.textMuted} />
      )}
    </Pressable>
  );
}

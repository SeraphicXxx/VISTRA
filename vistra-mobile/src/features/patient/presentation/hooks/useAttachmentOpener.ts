import { useDownloadAttachment } from "@/features/patient/application/hooks/useAppointmentAttachments";
import type { AttachmentRecord } from "@/features/patient/data/api/attachmentService";
import { Alert } from "react-native";

/**
 * Downloads an attachment with the stored token and hands it to the system
 * open sheet. One handler keeps the error message the same everywhere.
 */
export function useAttachmentOpener() {
  const download = useDownloadAttachment();

  const open = (file: AttachmentRecord) => {
    download.mutate(file, {
      onError: (error) => {
        Alert.alert(
          "Could not open file",
          error instanceof Error ? error.message : "Please try again."
        );
      },
    });
  };

  const isOpening = (file: AttachmentRecord) =>
    download.isPending && download.variables?.id === file.id;

  return { open, isOpening };
}

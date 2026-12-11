import {
  MAX_ATTACHMENT_BYTES,
  type AppointmentAttachmentDraft,
} from "@/features/patient/domain/models/appointment";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

export type AttachmentPickResult = {
  accepted: AppointmentAttachmentDraft[];
  rejected: number;
};

function splitBySize(files: AppointmentAttachmentDraft[]): AttachmentPickResult {
  const accepted = files.filter(
    (file) => file.size === undefined || file.size <= MAX_ATTACHMENT_BYTES
  );

  return { accepted, rejected: files.length - accepted.length };
}

export async function pickAttachmentImages(): Promise<AttachmentPickResult> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    quality: 0.7,
  });

  if (picked.canceled) return { accepted: [], rejected: 0 };

  return splitBySize(
    picked.assets.map((asset, index) => ({
      uri: asset.uri,
      name: asset.fileName ?? `photo-${Date.now()}-${index}.jpg`,
      mimeType: asset.mimeType ?? "image/jpeg",
      size: asset.fileSize,
    }))
  );
}

export async function pickAttachmentPdf(): Promise<AttachmentPickResult> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: "application/pdf",
    multiple: true,
    copyToCacheDirectory: true,
  });

  if (picked.canceled) return { accepted: [], rejected: 0 };

  return splitBySize(
    picked.assets.map((asset) => ({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType ?? "application/pdf",
      size: asset.size,
    }))
  );
}

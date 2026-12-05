import { CLASSIFICATION_LABEL, ID_LABELS } from "@/features/patient/presentation/constants/profile";
import type { PersonalInfo } from "@/features/patient/domain/models/profile";
import { profileStyles as styles } from "@/features/patient/presentation/styles/profile.styles";
import { ProfileAvatar } from "@/features/patient/presentation/components/ProfileAvatar";
import { useUploadProfilePicture } from "@/features/patient/application/hooks/useProfilePicture";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";

interface ProfileHeaderProps {
  personal: PersonalInfo;
}

export function ProfileHeader({ personal }: ProfileHeaderProps) {
  const upload = useUploadProfilePicture();

  const pickAndUpload = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (picked.canceled || !picked.assets.length) return;

      await upload.mutateAsync(picked.assets[0].uri);
    } catch (error) {
      Alert.alert(
        "Upload failed",
        error instanceof Error ? error.message : "Please try again."
      );
    }
  };

  return (
    <View style={styles.hero}>
      <Pressable
        onPress={pickAndUpload}
        disabled={upload.isPending}
        accessibilityRole="button"
        accessibilityLabel="Change profile picture"
        style={styles.avatarRing}
      >
        <View style={styles.avatar}>
          <ProfileAvatar name={personal.name} initialsStyle={styles.avatarText} />

          {upload.isPending && (
            <View style={styles.avatarUploadOverlay}>
              <ActivityIndicator color="#ffffff" />
            </View>
          )}
        </View>

        <View style={styles.avatarEditBadge}>
          <Ionicons name="camera" size={14} color="#ffffff" />
        </View>
      </Pressable>

      <Text style={styles.heroName} numberOfLines={1}>
        {personal.name}
      </Text>
      <Text style={styles.heroMeta} numberOfLines={1}>
        {ID_LABELS[personal.classification]} {personal.patient_id}
      </Text>

      <View style={styles.chip}>
        <Text style={styles.chipText}>
          {CLASSIFICATION_LABEL[personal.classification]} · {personal.age} yrs · {personal.sex}
        </Text>
      </View>
    </View>
  );
}

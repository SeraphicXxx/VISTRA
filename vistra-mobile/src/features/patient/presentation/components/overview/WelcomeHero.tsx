import { overviewStyles as styles } from "@/features/patient/presentation/styles/overview.styles";
import { ProfileAvatar } from "@/features/patient/presentation/components/ProfileAvatar";
import { Text, View } from "react-native";

interface WelcomeHeroProps {
  name: string;
  studentId: string;
}

const displayName = (name: string) => {
  const parts = name.split(" ").filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? `${parts[parts.length - 1][0]}.` : "";
  return [first, last].filter(Boolean).join(" ");
};

export function WelcomeHero({ name, studentId }: WelcomeHeroProps) {
  return (
    <View>
      <View style={styles.greetingRow}>
        <View style={styles.avatar}>
          <ProfileAvatar name={name} initialsStyle={styles.avatarText} />
        </View>
        <View style={styles.greetingBody}>
          <Text style={styles.greetingSmall}>Welcome back</Text>
          <Text style={styles.greetingName}>{displayName(name)}</Text>
        </View>
        <View style={styles.idChip}>
          <Text style={styles.idChipText}>{studentId}</Text>
        </View>
      </View>

      <Text style={styles.heroTitle}>How are you feeling today?</Text>
    </View>
  );
}

import { brand } from "@/shared/constants/theme";
import { profileStyles as styles } from "@/features/patient/presentation/styles/profile.styles";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { ReactNode } from "react";

interface TabStateProps {
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  children: ReactNode;
}

export function TabState({ isLoading, error, onRetry, children }: TabStateProps) {
  if (isLoading) {
    return (
      <View style={styles.comingSoonContainer}>
        <ActivityIndicator size="large" color={brand.primaryDark} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.comingSoonContainer}>
        <Text style={styles.comingSoonTitle}>Couldn&apos;t load this section</Text>
        <Text style={styles.comingSoonSubtitle}>{error.message}</Text>
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={styles.retryButton}
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return <>{children}</>;
}

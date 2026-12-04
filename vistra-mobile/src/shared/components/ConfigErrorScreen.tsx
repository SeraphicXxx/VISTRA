import { brand } from "@/shared/constants/theme";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function ConfigErrorScreen() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.card}>
        <Text style={styles.title}>Configuration required</Text>
        <Text style={styles.body}>
          The API URL is not set, so VISTRA cannot connect to the clinic.
        </Text>
        <Text style={styles.label}>Add these to vistra-mobile/.env:</Text>
        <Text style={styles.code}>EXPO_PUBLIC_API_URL=http://127.0.0.1:8000</Text>
        <Text style={styles.code}>EXPO_PUBLIC_IS_PROD=false</Text>
        <Text style={styles.hint}>
          Copy .env.example to .env, fill in the values, then restart the dev
          server.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: brand.surface,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    gap: 10,
    padding: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: "#ffffff",
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: brand.textPrimary,
  },
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: brand.textSecondary,
  },
  label: {
    marginTop: 8,
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: brand.textMuted,
  },
  code: {
    fontFamily: "JetBrainsMono_400Regular",
    fontSize: 12,
    color: brand.primaryDark,
  },
  hint: {
    marginTop: 6,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: brand.textMuted,
  },
});

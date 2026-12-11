import { AppHeader } from "@/features/patient/presentation/components/navigation/AppHeader";
import { PatientTabBar } from "@/features/patient/presentation/components/navigation/PatientTabBar";
import { Tabs, useSegments, router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import {
  mapVistraVitalsToVitalSigns,
  parseVitalsQr,
} from "@/features/patient/data/api/vitalsService";
import { ROUTES } from "@/core/infrastructure/config/routes";

const TAB_FADE_MS = 320;
const TAB_SHIFT = 12;

export default function PatientTabsLayout() {
  const segments = useSegments();
  const activeTab = segments.join("/");
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: TAB_FADE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeTab, progress]);

  const handleKioskScan = (value: string) => {
    try {
      const payload = JSON.parse(value);
      const vitalSigns = mapVistraVitalsToVitalSigns(parseVitalsQr(payload));
      void router.push({
        pathname: ROUTES.record.vitalsPreview,
        params: { vitals: JSON.stringify(vitalSigns) },
      });
    } catch (error) {
      console.error("Failed to parse kiosk vitals QR:", error);
    }
  };

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [TAB_SHIFT, 0],
  });

  return (
    <Animated.View
      style={[
        styles.root,
        { backgroundColor: "#ffffff", opacity: progress, transform: [{ translateY }] },
      ]}
    >
      <Tabs
        detachInactiveScreens
        tabBar={(props) => <PatientTabBar {...props} />}
        screenOptions={{
          header: () => <AppHeader notificationCount={2} onKioskScan={handleKioskScan} />,
          sceneStyle: { backgroundColor: "#ffffff" },
        }}
      >
        <Tabs.Screen name="overview" options={{ title: "Overview" }} />
        <Tabs.Screen name="appointments" options={{ title: "Appointments" }} />
        <Tabs.Screen name="records" options={{ title: "Records" }} />
        <Tabs.Screen
          name="profile"
          options={{ title: "Profile", headerShown: false }}
        />
      </Tabs>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
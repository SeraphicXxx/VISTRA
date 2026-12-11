import { Reveal } from "@/shared/components/Reveal";
import { AppHeader } from "@/features/patient/presentation/components/navigation/AppHeader";
import { ExaminationResultsTab } from "@/features/patient/presentation/components/profile/ExaminationResultsTab";
import { FamilyHistoryTab } from "@/features/patient/presentation/components/profile/FamilyHistoryTab";
import { MedicalHistoryTab } from "@/features/patient/presentation/components/profile/MedicalHistoryTab";
import { PersonalTab } from "@/features/patient/presentation/components/profile/PersonalTab";
import { ProfileHeader } from "@/features/patient/presentation/components/profile/ProfileHeader";
import { ProfileMenu } from "@/features/patient/presentation/components/profile/ProfileMenu";
import { TabState } from "@/features/patient/presentation/components/profile/TabState";
import { VitalsTab } from "@/features/patient/presentation/components/profile/VitalsTab";
import { PROFILE_TABS } from "@/features/patient/presentation/constants/profile";
import { brand } from "@/shared/constants/theme";
import {
  usePatientFamilyHistory,
  usePatientMedicalHistory,
  usePatientProfile,
} from "@/features/patient/application/hooks/usePatientProfile";
import { profileStyles as styles } from "@/features/patient/presentation/styles/profile.styles";
import type { ProfileTabId } from "@/features/patient/domain/models/profile";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLogout } from "@/features/auth";

const isProfileTabId = (value?: string): value is ProfileTabId =>
  PROFILE_TABS.some((tab) => tab.id === value);

export default function ProfileScreen() {
  const params = useLocalSearchParams<{ tab?: string; t?: string; scan?: string }>();

  const paramsTab = isProfileTabId(params.tab) ? params.tab : null;
  const [activeTab, setActiveTab] = useState<ProfileTabId | null>(paramsTab);
  const [lastParamsTab, setLastParamsTab] = useState(paramsTab);

  const logout = useLogout();
  const profile = usePatientProfile();
  const medicalHistory = usePatientMedicalHistory();
  const familyHistory = usePatientFamilyHistory();

  // Open a tab passed by a new route, without an effect. A route without a
  // tab leaves the current tab open, as before.
  if (paramsTab !== lastParamsTab) {
    setLastParamsTab(paramsTab);
    if (paramsTab) setActiveTab(paramsTab);
  }

  const handleLogout = () => {
    logout.mutate();
  };

  const activeLabel = PROFILE_TABS.find((tab) => tab.id === activeTab)?.label ?? "";

  const ComingSoonPlaceholder = ({ label }: { label: string }) => (
    <View style={styles.comingSoonContainer}>
      <Text style={styles.comingSoonTitle}>{label} coming soon</Text>
      <Text style={styles.comingSoonSubtitle}>
        This section will be backed by the clinic API in an upcoming release.
      </Text>
    </View>
  );

  const renderTab = () => {
    switch (activeTab) {
      case "personal":
        return (
          <TabState
            isLoading={profile.isLoading}
            error={profile.error}
            onRetry={() => profile.refetch()}
          >
            {profile.data && <PersonalTab {...profile.data} />}
          </TabState>
        );
      case "medical":
        return (
          <TabState
            isLoading={medicalHistory.isLoading}
            error={medicalHistory.error}
            onRetry={() => medicalHistory.refetch()}
          >
            {medicalHistory.data && <MedicalHistoryTab {...medicalHistory.data} />}
          </TabState>
        );
      case "family":
        return (
          <TabState
            isLoading={familyHistory.isLoading}
            error={familyHistory.error}
            onRetry={() => familyHistory.refetch()}
          >
            {familyHistory.data && <FamilyHistoryTab {...familyHistory.data} />}
          </TabState>
        );
      case "vitals":
        return <VitalsTab autoScan={params.scan === "true"} />;
      case "results":
        return <ExaminationResultsTab />;
      case "risk":
        return <ComingSoonPlaceholder label="Health Risk Prediction" />;
      default:
        return null;
    }
  };

  if (activeTab === null) {
    return (
      <SafeAreaView style={styles.screen} edges={[]}>
        <AppHeader notificationCount={2} />

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Reveal>
            {profile.isLoading ? (
              <ActivityIndicator size="large" color={brand.primaryDark} />
            ) : profile.data ? (
              <ProfileHeader personal={profile.data} />
            ) : (
              <View style={styles.comingSoonContainer}>
                <Text style={styles.comingSoonTitle}>Profile unavailable</Text>
                <Text style={styles.comingSoonSubtitle}>
                  {profile.error?.message ?? "Please try again later."}
                </Text>
              </View>
            )}
          </Reveal>

          <Reveal delay={60}>
            <ProfileMenu active={activeTab} onChange={setActiveTab} />
          </Reveal>

          <Reveal delay={120}>
            <View style={styles.logoutRow}>
              <Pressable
                onPress={handleLogout}
                disabled={logout.isPending}
                accessibilityRole="button"
                accessibilityLabel="Log out"
                style={styles.logoutButton}
              >
                <Ionicons
                  name={logout.isPending ? "reload-circle" : "log-out"}
                  size={20}
                  color="#c62828"
                />
                <Text style={styles.logoutText}>
                  {logout.isPending ? "Signing out…" : "Sign out"}
                </Text>
              </Pressable>
            </View>
          </Reveal>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setActiveTab(null)}
          accessibilityRole="button"
          accessibilityLabel="Back to profile menu"
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={20} color={brand.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {activeLabel}
        </Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Reveal key={activeTab} delay={40}>
          {renderTab()}
        </Reveal>
      </ScrollView>
    </SafeAreaView>
  );
}

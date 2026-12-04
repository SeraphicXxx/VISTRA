import { Reveal } from "@/shared/components/Reveal";
import { AppHeader } from "@/features/patient/presentation/components/navigation/AppHeader";
import { ExaminationResultsTab } from "@/features/patient/presentation/components/profile/ExaminationResultsTab";
import { FamilyHistoryTab } from "@/features/patient/presentation/components/profile/FamilyHistoryTab";
import { HealthRiskTab } from "@/features/patient/presentation/components/profile/HealthRiskTab";
import { MedicalHistoryTab } from "@/features/patient/presentation/components/profile/MedicalHistoryTab";
import { PersonalTab } from "@/features/patient/presentation/components/profile/PersonalTab";
import { ProfileHeader } from "@/features/patient/presentation/components/profile/ProfileHeader";
import { ProfileMenu } from "@/features/patient/presentation/components/profile/ProfileMenu";
import { VitalsTab } from "@/features/patient/presentation/components/profile/VitalsTab";
import { PROFILE_TABS } from "@/features/patient/presentation/constants/profile";
import { brand } from "@/shared/constants/theme";
import { PATIENT_HEALTH_RISKS } from "@/features/patient/data/mock/healthRisk";
import {
  PATIENT_PROFILE,
  type ExaminationResults,
  type FamilyHistory,
  type MedicalHistory,
  type PersonalInfo,
  type ProfileTabId,
} from "@/features/patient/data/mock/profile";
// vitals now fetched from API via usePatientLatestVitalSigns in VitalsTab
import { profileStyles as styles } from "@/features/patient/presentation/styles/profile.styles";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLogout } from "@/features/auth";

/**
 * Mock data is development-only. Production screens must use the backend API.
 * The non-vitals profile tabs (personal, medical, family, results, risk) are
 * not yet wired to backend endpoints; they show mock data in __DEV__ and an
 * empty/placeholder state in production.
 */
const USE_MOCK_DATA = __DEV__;

const isProfileTabId = (value?: string): value is ProfileTabId =>
  PROFILE_TABS.some((tab) => tab.id === value);

export default function ProfileScreen() {
  const params = useLocalSearchParams<{ tab?: string; t?: string; scan?: string }>();

  const [activeTab, setActiveTab] = useState<ProfileTabId | null>(
    isProfileTabId(params.tab) ? params.tab : null
  );

  const logout = useLogout();

  useEffect(() => {
    if (isProfileTabId(params.tab)) setActiveTab(params.tab);
  }, [params.tab, params.t]);

  const personal: PersonalInfo = USE_MOCK_DATA
    ? PATIENT_PROFILE.personal
    : ({} as PersonalInfo);
  const medical: MedicalHistory = USE_MOCK_DATA
    ? PATIENT_PROFILE.medical
    : ({} as MedicalHistory);
  const family: FamilyHistory = USE_MOCK_DATA
    ? PATIENT_PROFILE.family
    : ({} as FamilyHistory);
  const results: ExaminationResults = USE_MOCK_DATA
    ? PATIENT_PROFILE.results
    : ({} as ExaminationResults);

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
        return USE_MOCK_DATA ? (
          <PersonalTab {...personal} />
        ) : (
          <ComingSoonPlaceholder label="Personal Info" />
        );
      case "medical":
        return USE_MOCK_DATA ? (
          <MedicalHistoryTab {...medical} />
        ) : (
          <ComingSoonPlaceholder label="Medical History" />
        );
      case "family":
        return USE_MOCK_DATA ? (
          <FamilyHistoryTab {...family} />
        ) : (
          <ComingSoonPlaceholder label="Family History" />
        );
      case "vitals":
        return <VitalsTab autoScan={params.scan === "true"} />;
      case "results":
        return USE_MOCK_DATA ? (
          <ExaminationResultsTab {...results} />
        ) : (
          <ComingSoonPlaceholder label="Examination Results" />
        );
      case "risk":
        return USE_MOCK_DATA ? (
          <HealthRiskTab predictions={PATIENT_HEALTH_RISKS} />
        ) : (
          <ComingSoonPlaceholder label="Health Risk" />
        );
      default:
        return null;
    }
  };

  if (activeTab === null) {
    return (
      <SafeAreaView style={styles.screen} edges={[]}>
        <AppHeader notificationCount={2} />

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {USE_MOCK_DATA ? (
            <Reveal>
              <ProfileHeader personal={personal} />
            </Reveal>
          ) : (
            <Reveal>
              <View style={styles.comingSoonContainer}>
                <Text style={styles.comingSoonTitle}>Profile coming soon</Text>
                <Text style={styles.comingSoonSubtitle}>
                  Your profile will be backed by the clinic API in an upcoming release.
                </Text>
              </View>
            </Reveal>
          )}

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
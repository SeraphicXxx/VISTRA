import "@/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatedSplash } from "@/shared/components/AnimatedSplash";
import { ConfigErrorScreen } from "@/shared/components/ConfigErrorScreen";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { isApiConfigured } from "@/core/infrastructure/config/apiConfig";
import {
  getStoredAccessToken,
  getStoredRole,
} from "@/core/infrastructure/storage/secureTokenStore";
import { Inter_400Regular, Inter_600SemiBold } from "@expo-google-fonts/inter";
import { JetBrainsMono_400Regular } from "@expo-google-fonts/jetbrains-mono";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins";
import { useFonts } from "expo-font";
import { router, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { View } from "react-native";

const queryClient = new QueryClient();

export { queryClient };

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const segments = useSegments();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Poppins_600SemiBold,
    JetBrainsMono_400Regular,
  });
  const [splashDone, setSplashDone] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  useEffect(() => {
    let mounted = true;
    const checkAuth = async () => {
      try {
        const token = await getStoredAccessToken();
        const role = await getStoredRole();
        if (mounted) {
          setIsAuthenticated(!!token);
          setUserRole(role);
        }
      } catch {
        if (mounted) {
          setIsAuthenticated(false);
          setUserRole(null);
        }
      } finally {
        if (mounted) setAuthChecked(true);
      }
    };
    checkAuth();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!authChecked) return;

    const root = segments[0];
    const isProtectedRoute =
      root === "(patient)" ||
      root === "appointment" ||
      root === "record" ||
      root === "dental-record";

    if (!isProtectedRoute) return;

    // Re-read the session on navigation: login/logout update SecureStore
    // without remounting this layout, so the startup check is not enough.
    let cancelled = false;
    (async () => {
      const [token, role] = await Promise.all([
        getStoredAccessToken(),
        getStoredRole(),
      ]);

      if (cancelled) return;

      setIsAuthenticated(!!token);
      setUserRole(role);

      if (!token || role === "staff") {
        router.replace("/login");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authChecked, segments]);

  if (!isApiConfigured()) {
    return <ConfigErrorScreen />;
  }

  if (!fontsLoaded || !authChecked) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <View style={{ flex: 1 }}>
        <ErrorBoundary>
          <Stack initialRouteName="index" screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            {isAuthenticated && userRole !== "staff" && (
              <Stack.Screen name="(patient)" />
            )}
          </Stack>
        </ErrorBoundary>

        {!splashDone && <AnimatedSplash onFinish={() => setSplashDone(true)} />}
      </View>
    </QueryClientProvider>
  );
}

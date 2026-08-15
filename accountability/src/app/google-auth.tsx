import { AppText as Text } from "@/components/AppText";
import { handleAuthRedirectUrl } from "@/lib/auth-helpers";
import { supabase } from "@/lib/supabase";
import * as Linking from "expo-linking";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

export default function GoogleAuthCallback() {
  const searchParams = useLocalSearchParams();
  const url = Linking.useURL();
  const [statusText, setStatusText] = useState("Processing authentication...");

  useEffect(() => {
    let isMounted = true;

    async function processAuth() {
      console.log("[GOOGLE-AUTH CALLBACK SCREEN] Route mounted.", {
        url,
        searchParams: JSON.stringify(searchParams),
      });

      if (url) {
        console.log(
          "[GOOGLE-AUTH CALLBACK SCREEN] Processing URL via handleAuthRedirectUrl...",
        );
        setStatusText("Verifying credentials...");
        const result = await handleAuthRedirectUrl(url);
        console.log(
          "[GOOGLE-AUTH CALLBACK SCREEN] handleAuthRedirectUrl result:",
          result,
        );
        if (result.success && isMounted) {
          setStatusText("Login successful!");
        } else if (!result.success && isMounted) {
          setStatusText(result.error || "Authentication failed.");
        }
        return;
      } else {
        console.log(
          "[GOOGLE-AUTH CALLBACK SCREEN] Checking existing session...",
        );
        const { data } = await supabase.auth.getSession();

        if (data?.session && isMounted) {
          console.log(
            "[GOOGLE-AUTH CALLBACK SCREEN] Active session found for user:",
            data.session.user.id,
          );
          setStatusText("Logged in!");
        } else {
          console.log(
            "[GOOGLE-AUTH CALLBACK SCREEN] No active session found yet.",
          );
        }
      }
    }

    processAuth();

    return () => {
      isMounted = false;
    };
  }, [url, searchParams]);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#051424",
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <ActivityIndicator size="large" color="#44e2cd" />
      <Text style={{ color: "#c6c6cb", marginTop: 16, fontSize: 13 }}>
        {statusText}
      </Text>
    </View>
  );
}

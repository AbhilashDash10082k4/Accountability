import { AppText as Text } from "@/components/AppText";
import { supabase } from "@/lib/supabase";
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, TouchableOpacity } from "react-native";

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

if (!webClientId) {
  console.warn(
    "[NATIVE GOOGLE SIGN-IN] Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID or EXPO_PUBLIC_GOOGLE_AUTH_WEB_CLIENT_ID in .env",
  );
}

GoogleSignin.configure({
  webClientId,
  scopes: ["profile", "email"],
});

export default function GoogleSignInButton() {
  const [isSigningIn, setIsSigningIn] = useState(false);

  async function onSignInButtonPress() {
    console.log("[NATIVE GOOGLE SIGN-IN] Button pressed");
    setIsSigningIn(true);

    try {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
      console.log(
        "[NATIVE GOOGLE SIGN-IN] Play services verified. Triggering sign in...",
      );

      const userInfo = await GoogleSignin.signIn();
      console.log(
        "[NATIVE GOOGLE SIGN-IN] Sign-in successful. User ID:",
        userInfo.data?.user?.id,
      );

      const idToken = userInfo.data?.idToken;

      if (!idToken) {
        console.error(
          "[NATIVE GOOGLE SIGN-IN ERROR] No ID token returned by Google Sign-In!",
        );
        setIsSigningIn(false);
        return;
      }

      console.log(
        "[NATIVE GOOGLE SIGN-IN] Authenticating with Supabase via ID token...",
      );
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: "google",
        token: idToken,
      });

      if (error) {
        console.error(
          "[NATIVE GOOGLE SIGN-IN ERROR] Supabase signInWithIdToken failed:",
          error.message,
        );
      } else {
        console.log(
          "[NATIVE GOOGLE SIGN-IN SUCCESS] Authenticated user:",
          data.user?.id,
        );
      }
    } catch (error) {
      if (isErrorWithCode(error)) {
        switch (error.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            console.log(
              "[NATIVE GOOGLE SIGN-IN] User cancelled the sign-in flow.",
            );
            break;
          case statusCodes.IN_PROGRESS:
            console.log("[NATIVE GOOGLE SIGN-IN] Sign in already in progress.");
            break;
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            console.error(
              "[NATIVE GOOGLE SIGN-IN ERROR] Play services not available or outdated.",
            );
            break;
          default:
            console.error(
              "[NATIVE GOOGLE SIGN-IN ERROR] GoogleSignin error code:",
              error.code,
              error.message,
            );
        }
      } else {
        console.error(
          "[NATIVE GOOGLE SIGN-IN ERROR] Non-GoogleSignin error:",
          error,
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  }

  return (
    <TouchableOpacity
      onPress={onSignInButtonPress}
      disabled={isSigningIn}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.15)",
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 20,
        justifyContent: "center",
        marginTop: 16,
        width: "100%",
        opacity: isSigningIn ? 0.6 : 1,
      }}
      activeOpacity={0.7}
    >
      {isSigningIn ? (
        <ActivityIndicator
          size="small"
          color="#44e2cd"
          style={{ marginRight: 12 }}
        />
      ) : (
        <Image
          source={{
            uri: "https://developers.google.com/identity/images/g-logo.png",
          }}
          style={{ width: 22, height: 22, marginRight: 12 }}
        />
      )}
      <Text
        style={{
          fontSize: 15,
          color: "#d4e4fa",
          fontWeight: "600",
          letterSpacing: 0.2,
        }}
      >
        {isSigningIn ? "Signing in..." : "Sign in with Google"}
      </Text>
    </TouchableOpacity>
  );
}

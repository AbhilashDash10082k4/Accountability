import React from "react";
import { Stack } from "expo-router";
import AppBlockingScreen from "@/features/focusos/screens/AppBlockingScreen";

export default function AppBlockingRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AppBlockingScreen />
    </>
  );
}

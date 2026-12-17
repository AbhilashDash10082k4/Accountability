import React from "react";
import { Stack } from "expo-router";
import CalendarAnalytics from "@/features/calendar/components/CalendarAnalytics";

export default function CalendarScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <CalendarAnalytics />
    </>
  );
}

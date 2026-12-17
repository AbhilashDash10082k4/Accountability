import React from "react";
import { Stack } from "expo-router";
import FocusTasksScreen from "@/features/focusos/screens/FocusTasksScreen";

export default function TasksTab() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <FocusTasksScreen />
    </>
  );
}

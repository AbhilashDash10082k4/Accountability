import React from "react";
import { Stack } from "expo-router";
import TodayScreen from "@/features/focusos/screens/TodayScreen";

export default function TodayRoute() {
  return <><Stack.Screen options={{headerShown:false}}/><TodayScreen/></>;
}

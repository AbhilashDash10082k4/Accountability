import React from "react";
import { Stack } from "expo-router";
import InsightsScreen from "@/features/focusos/screens/InsightsScreen";
export default function AnalyticsTab(){return <><Stack.Screen options={{headerShown:false}}/><InsightsScreen/></>;}

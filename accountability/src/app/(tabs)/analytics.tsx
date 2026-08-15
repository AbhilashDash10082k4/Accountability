import React from "react";
import { Stack } from "expo-router";
import { View } from "react-native";
import { AppText as Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AnalyticsScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#051424" }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: "#d4e4fa", fontSize: 18 }}>Analytics</Text>
      </View>
    </SafeAreaView>
  );
}

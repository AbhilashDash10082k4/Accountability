import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const SURFACE = "rgba(5, 20, 36, 0.96)";
const BORDER = "rgba(255,255,255,0.10)";
const ACTIVE = "#5b91e8";
const INACTIVE = "rgba(198,198,203,0.55)";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = insets.bottom > 0 ? insets.bottom : Platform.OS === "ios" ? 24 : 8;
  return <Tabs screenOptions={{
    headerShown: false,
    tabBarActiveTintColor: ACTIVE,
    tabBarInactiveTintColor: INACTIVE,
    tabBarLabelStyle: { fontFamily: "Geist-Regular", fontSize: 9, fontWeight: "600", letterSpacing: 0.1, marginTop: 1 },
    tabBarItemStyle: { minWidth: 64, paddingHorizontal: 1 },
    tabBarStyle: { backgroundColor: SURFACE, borderTopColor: BORDER, borderTopWidth: 1, height: 58 + bottomPadding, paddingBottom: bottomPadding, paddingTop: 6, elevation: 0, shadowOpacity: 0 },
  }}>
    <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "view-dashboard" : "view-dashboard-outline"} size={21} color={color} /> }} />
    <Tabs.Screen name="planner" options={{ title: "Planner", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "calendar-clock" : "calendar-clock-outline"} size={21} color={color} /> }} />
    <Tabs.Screen name="projects" options={{ title: "Projects", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "folder" : "folder-outline"} size={21} color={color} /> }} />
    <Tabs.Screen name="goals" options={{ title: "Goals", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "flag" : "flag-outline"} size={21} color={color} /> }} />
    <Tabs.Screen name="tasks" options={{ title: "Tasks", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "format-list-checks" : "format-list-bulleted"} size={21} color={color} /> }} />
    <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "calendar-month" : "calendar-month-outline"} size={21} color={color} /> }} />
    <Tabs.Screen name="analytics" options={{ title: "Insights", tabBarIcon: ({ color }) => <MaterialCommunityIcons name="chart-box-outline" size={21} color={color} /> }} />
    <Tabs.Screen name="app-blocking" options={{ title: "App Blocking", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "shield-lock" : "shield-lock-outline"} size={21} color={color} /> }} />
    <Tabs.Screen name="profile" options={{ href: null }} />
    <Tabs.Screen name="habits" options={{ href: null }} />
  </Tabs>;
}

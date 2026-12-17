import { Tabs } from "expo-router";
import { Platform, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FocusOSProvider, useFocusOS } from "@/features/focusos/context/FocusOSContext";
import { SessionDock } from "@/features/focusos/components/DesktopPrimitives";
import { GoalFormModal, ProjectFormModal, SyncSettingsModal } from "@/features/focusos/components/EntityFormModals";
import { TaskFormModal } from "@/features/focusos/components/TaskFormModal";
import { colors } from "@/features/focusos/theme";

function TabShell() {
  const insets = useSafeAreaInsets();
  const bottomPadding = insets.bottom > 0 ? insets.bottom : Platform.OS === "ios" ? 24 : 8;
  const { activeSession, sessionElapsed, tasks, changeSessionState } = useFocusOS();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: "rgba(198,198,203,0.58)",
            tabBarLabelStyle: {
              fontSize: 10,
              fontWeight: "600",
              letterSpacing: 0.1,
              marginTop: 2,
            },
            tabBarItemStyle: { flex: 1, minWidth: 0, paddingHorizontal: 0 },
            tabBarStyle: {
              backgroundColor: colors.sidebar,
              borderTopColor: colors.borderSubtle,
              borderTopWidth: 1,
              height: 62 + bottomPadding,
              paddingBottom: bottomPadding,
              paddingTop: 7,
              elevation: 0,
              shadowOpacity: 0,
            },
          }}
        >
          <Tabs.Screen name="index" options={{ title: "Overview", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "view-dashboard" : "view-dashboard-outline"} size={22} color={color} /> }} />
          <Tabs.Screen name="planner" options={{ title: "Planner", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "calendar-clock" : "calendar-clock-outline"} size={22} color={color} /> }} />
          <Tabs.Screen name="projects" options={{ title: "Projects", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "folder" : "folder-outline"} size={22} color={color} /> }} />
          <Tabs.Screen name="goals" options={{ title: "Goals", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "flag" : "flag-outline"} size={22} color={color} /> }} />
          <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarIcon: ({ color, focused }) => <MaterialCommunityIcons name={focused ? "calendar-month" : "calendar-month-outline"} size={22} color={color} /> }} />

          <Tabs.Screen name="tasks" options={{ href: null }} />
          <Tabs.Screen name="analytics" options={{ href: null }} />
          <Tabs.Screen name="app-blocking" options={{ href: null }} />
          <Tabs.Screen name="profile" options={{ href: null }} />
          <Tabs.Screen name="habits" options={{ href: null }} />
        </Tabs>

        {activeSession ? (
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 64 + bottomPadding }}>
            <SessionDock
              session={activeSession}
              taskTitle={tasks.find((t) => t.id === activeSession.taskId)?.title ?? "Focus session"}
              elapsed={sessionElapsed}
              onPause={() => void changeSessionState(activeSession, "pause")}
              onResume={() => void changeSessionState(activeSession, "resume")}
              onFinish={() => void changeSessionState(activeSession, "finish")}
            />
          </View>
        ) : null}
      </View>

      <GoalFormModal />
      <ProjectFormModal />
      <TaskFormModal />
      <SyncSettingsModal />
    </View>
  );
}

export default function TabLayout() {
  return (
    <FocusOSProvider>
      <TabShell />
    </FocusOSProvider>
  );
}

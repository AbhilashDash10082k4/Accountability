import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, AppState, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOSData } from "@/features/focusos/hooks/useFocusOSData";
import { useAppBlocking } from "@/features/focusos/hooks/useAppBlocking";

type InstalledApp = { name: string; packageName: string };

export default function AppBlockingScreen() {
  const { tasks, userId, loading: dataLoading } = useFocusOSData();
  const blocker = useAppBlocking(userId, tasks);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const isAndroid = Platform.OS === "android";

  const refreshNativeState = useCallback(async () => {
    if (!isAndroid) return;
    try {
      const native = await import("@/modules/block-distractions");
      setAccessibilityEnabled(native.hasAccessibilityPermission());
      setOverlayEnabled(native.hasOverlayPermission());
      setApps(native.getInstalledApps().sort((a, b) => a.name.localeCompare(b.name)));
    } catch {
      setAccessibilityEnabled(false);
      setOverlayEnabled(false);
      setApps([]);
    }
  }, [isAndroid]);

  useEffect(() => {
    setSelectedIds([...(blocker.policy?.selectedAppIds ?? [])]);
  }, [blocker.policy?.date, blocker.policy?.selectedAppIds.join("|")]);

  useEffect(() => {
    void refreshNativeState();
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") {
        void refreshNativeState();
        void blocker.refresh();
      }
    });
    return () => subscription.remove();
  }, [refreshNativeState, blocker.refresh]);

  const active = blocker.policy?.status === "active";
  const armed = blocker.policy?.status === "armed";
  const status = active ? "Blocking active" : armed ? "Armed · waiting for first task" :
    blocker.policy?.status === "released" ? "Released · all tasks complete" : "Not configured";
  const selectedApps = useMemo(() => apps.filter(app => selectedIds.includes(app.packageName)), [apps, selectedIds]);

  const toggle = (packageName: string) => {
    if (active) return;
    setSelectedIds(current => current.includes(packageName)
      ? current.filter(id => id !== packageName)
      : [...current, packageName]);
  };

  const save = async () => {
    setSaving(true);
    try {
      await blocker.saveSelection(selectedIds);
      Alert.alert("App selection saved", "Blocking will follow today's scheduled-task policy.");
    } catch (cause) {
      Alert.alert("Couldn't save selection", cause instanceof Error ? cause.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const openPermission = async (kind: "accessibility" | "overlay") => {
    try {
      const native = await import("@/modules/block-distractions");
      if (kind === "accessibility") native.openAccessibilitySettings();
      else native.openOverlaySettings();
    } catch {
      Alert.alert("Unable to open settings", "Open Android Settings and grant the permission manually.");
    }
  };

  if (dataLoading || blocker.loading) {
    return <View className="flex-1 items-center justify-center bg-[#051424]"><ActivityIndicator color="#44e2cd" /></View>;
  }

  return (
    <View className="flex-1 bg-[#051424]">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }}>
        <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#44e2cd]">FOCUSOS · ENFORCEMENT</Text>
        <Text className="mt-1 text-2xl font-bold text-[#d4e4fa]">App Blocking</Text>
        <Text className="mt-1 text-xs leading-5 text-white/45">Choose distracting apps once. Blocking starts automatically at the first scheduled task and remains active until today's required tasks are complete.</Text>

        {(blocker.error) ? <Text className="mt-3 text-xs text-rose-400">{blocker.error}</Text> : null}
        <View className="mt-5 rounded-2xl border border-white/10 bg-[#0b1c2e] p-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-xs font-bold uppercase tracking-wider text-white/45">Today's policy</Text>
              <Text className="mt-2 text-lg font-bold text-[#d4e4fa]">{status}</Text>
            </View>
            <Ionicons name="shield-checkmark-outline" size={27} color={active ? "#fb7185" : "#44e2cd"} />
          </View>
          <View className="mt-4 flex-row gap-2">
            <View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-[11px] text-white/45">Scheduled tasks</Text><Text className="mt-1 text-xl font-bold text-[#d4e4fa]">{blocker.todayTasks.length}</Text></View>
            <View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-[11px] text-white/45">Selected apps</Text><Text className="mt-1 text-xl font-bold text-[#d4e4fa]">{selectedIds.length}</Text></View>
            <View className="flex-1 rounded-xl bg-white/5 p-3"><Text className="text-[11px] text-white/45">Remaining</Text><Text className="mt-1 text-xl font-bold text-[#d4e4fa]">{blocker.todayTasks.filter(task => task.status !== "completed").length}</Text></View>
          </View>
        </View>

        {!isAndroid ? (
          <View className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4">
            <Text className="font-semibold text-amber-200">Native enforcement unavailable</Text>
            <Text className="mt-2 text-xs leading-5 text-white/55">This device does not expose the Android app-enforcement module. The mobile navigation and policy view are available, but actual blocking requires a platform-specific native adapter.</Text>
          </View>
        ) : (
          <>
            <Text className="mb-3 mt-6 text-base font-bold text-[#d4e4fa]">Required Android permissions</Text>
            {[
              { label: "Accessibility service", detail: "Detects when a selected app is opened.", enabled: accessibilityEnabled, kind: "accessibility" as const },
              { label: "Display over other apps", detail: "Allows the blocker screen to appear above selected apps.", enabled: overlayEnabled, kind: "overlay" as const },
            ].map(item => (
              <View key={item.kind} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#0b1c2e] p-4">
                <View className="flex-1 pr-3"><Text className="font-semibold text-[#d4e4fa]">{item.label}</Text><Text className="mt-1 text-xs text-white/45">{item.detail}</Text></View>
                <Pressable onPress={() => void openPermission(item.kind)} className="rounded-lg bg-[#44e2cd]/15 px-3 py-2"><Text className="text-xs font-semibold text-[#44e2cd]">{item.enabled ? "Review" : "Enable"}</Text></Pressable>
              </View>
            ))}
            {(!accessibilityEnabled || !overlayEnabled) ? <Text className="mt-1 text-xs leading-5 text-amber-200/80">Blocking cannot be relied on until both permissions are enabled. Android may allow the user to revoke these permissions later.</Text> : null}

            <View className="mb-3 mt-6 flex-row items-center justify-between">
              <Text className="text-base font-bold text-[#d4e4fa]">Choose apps to block</Text>
              <Text className="text-xs text-white/40">{selectedIds.length} selected</Text>
            </View>
            {apps.length ? apps.map(app => {
              const checked = selectedIds.includes(app.packageName);
              return (
                <Pressable key={app.packageName} disabled={active} onPress={() => toggle(app.packageName)} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#0b1c2e] p-3">
                  <View className={`mr-3 h-6 w-6 items-center justify-center rounded-md border ${checked ? "border-[#44e2cd] bg-[#44e2cd]" : "border-white/25 bg-white/5"}`}>
                    {checked ? <Ionicons name="checkmark" size={16} color="#051424" /> : null}
                  </View>
                  <View className="flex-1"><Text className="font-medium text-[#d4e4fa]">{app.name}</Text><Text className="mt-0.5 text-[10px] text-white/35">{app.packageName}</Text></View>
                  {active ? <Ionicons name="lock-closed" size={15} color="#fb7185" /> : null}
                </Pressable>
              );
            }) : <Text className="rounded-xl border border-dashed border-white/15 p-5 text-center text-xs text-white/45">No installed apps could be loaded. Check Android package-visibility configuration and native module availability.</Text>}
            <Pressable disabled={saving || active} onPress={() => void save()} className={`mt-3 items-center rounded-xl p-4 ${active ? "bg-white/10" : "bg-[#44e2cd]"}`}>
              {saving ? <ActivityIndicator color="#051424" /> : <Text className={`font-bold ${active ? "text-white/40" : "text-[#051424]"}`}>{active ? "Selection locked while blocking" : "Save blocked apps"}</Text>}
            </Pressable>
            {active ? <Text className="mt-2 text-center text-[11px] text-white/40">App selection stays locked until all required tasks for today are complete.</Text> : null}
          </>
        )}
        <Pressable onPress={() => void blocker.refresh()} className="mt-5 flex-row items-center justify-center gap-2 p-3">
          <Ionicons name="refresh" size={15} color="#44e2cd" /><Text className="text-xs font-semibold text-[#44e2cd]">Refresh enforcement status</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

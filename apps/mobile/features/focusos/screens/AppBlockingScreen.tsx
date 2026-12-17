import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOS } from "../context/FocusOSContext";
import { useAppBlocking } from "../hooks/useAppBlocking";
import { colors, todayLocal, ui } from "../theme";
import { Pill, StatCard, WorkspaceTopBar } from "../components/DesktopPrimitives";

type InstalledApp = { name: string; packageName: string };

export default function AppBlockingScreen() {
  const { tasks, userId, loading: dataLoading } = useFocusOS();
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

  const selectedKey = blocker.policy?.selectedAppIds.join("|") ?? "";
  useEffect(() => {
    setSelectedIds([...(blocker.policy?.selectedAppIds ?? [])]);
  }, [blocker.policy?.date, selectedKey, blocker.policy?.selectedAppIds]);

  const refreshBlocker = blocker.refresh;
  useEffect(() => {
    void refreshNativeState();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshNativeState();
        void refreshBlocker();
      }
    });
    return () => sub.remove();
  }, [refreshNativeState, refreshBlocker]);

  const active = blocker.policy?.status === "active";
  const status = blocker.policy?.status ?? "not_configured";
  const statusTone = status === "active" ? "red" : status === "released" ? "green" : status === "armed" ? "amber" : "muted";

  const toggle = (packageName: string) => {
    if (active) return;
    setSelectedIds((cur) => (cur.includes(packageName) ? cur.filter((id) => id !== packageName) : [...cur, packageName]));
  };

  const save = async () => {
    setSaving(true);
    try {
      await blocker.saveSelection(selectedIds);
      Alert.alert("App selection saved", "Blocking follows today's scheduled-task policy.");
    } catch (e) {
      Alert.alert("Save failed", e instanceof Error ? e.message : "Try again.");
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
      Alert.alert("Unable to open settings", "Grant the permission manually in Android Settings.");
    }
  };

  if (dataLoading || blocker.loading) {
    return (
      <View style={ui.screen}>
        <WorkspaceTopBar active="app-blocking" title="App blocking" />
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </View>
    );
  }

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="app-blocking" title="App blocking" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        {blocker.error ? <Text style={{ color: colors.redText, fontSize: 12 }}>{blocker.error}</Text> : null}

        <View style={ui.panel}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={ui.eyebrow}>TODAY · {todayLocal()}</Text>
              <Text style={ui.h2}>Blocking policy status</Text>
            </View>
            <Pill label={status.replace("_", " ")} tone={statusTone} />
          </View>
          <View style={styles.statGrid}>
            <StatCard label="SELECTED APPS" value={selectedIds.length} hint="Distraction list" icon="shield-checkmark-outline" />
            <StatCard label="TODAY'S TASKS" value={blocker.todayTasks.length} hint="Scheduled today" icon="list-outline" />
            <StatCard label="COMPLETED" value={blocker.todayTasks.filter((t) => t.status === "completed").length} hint="Manual completion" icon="checkmark-circle-outline" />
          </View>
          <Text style={[ui.subcopy, { marginTop: 12 }]}>
            {status === "active"
              ? "At least one scheduled task reached its start time. Blocking remains active until every scheduled task today is completed."
              : status === "released"
                ? "Every task scheduled for today is marked completed."
                : status === "armed"
                  ? "Selection saved. Policy activates at the first scheduled task start time."
                  : "Select at least one app and schedule a task today to arm the daily policy."}
          </Text>
        </View>

        {!isAndroid ? (
          <View style={ui.panel}>
            <Text style={ui.eyebrow}>PLATFORM NOTICE</Text>
            <Text style={ui.h2}>Native enforcement unavailable</Text>
            <Text style={ui.subcopy}>Android accessibility & overlay enforcement requires an Android device build.</Text>
          </View>
        ) : (
          <View style={ui.panel}>
            <Text style={ui.eyebrow}>ANDROID PERMISSIONS</Text>
            <Text style={[ui.h2, { marginBottom: 10 }]}>Required permissions</Text>
            {[
              { label: "Accessibility service", detail: "Detects when a selected app opens.", enabled: accessibilityEnabled, kind: "accessibility" as const },
              { label: "Display over other apps", detail: "Shows the blocker screen over distractions.", enabled: overlayEnabled, kind: "overlay" as const },
            ].map((item) => (
              <View key={item.kind} style={styles.permRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.permTitle}>{item.label}</Text>
                  <Text style={styles.permDetail}>{item.detail}</Text>
                </View>
                <Pressable onPress={() => void openPermission(item.kind)} style={ui.btnSecondary}>
                  <Text style={ui.btnSecondaryText}>{item.enabled ? "Enabled" : "Enable"}</Text>
                </Pressable>
              </View>
            ))}

            <View style={[styles.head, { marginTop: 16, marginBottom: 10 }]}>
              <Text style={ui.h2}>Apps to avoid ({selectedIds.length})</Text>
            </View>
            {apps.length ? apps.map((app) => {
              const checked = selectedIds.includes(app.packageName);
              return (
                <Pressable key={app.packageName} disabled={active} onPress={() => toggle(app.packageName)} style={styles.appRow}>
                  <View style={[styles.checkbox, checked && styles.checkboxActive]}>
                    {checked ? <Ionicons name="checkmark" size={14} color="#0b1018" /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.permTitle}>{app.name}</Text>
                    <Text style={styles.pkgText}>{app.packageName}</Text>
                  </View>
                  {active ? <Ionicons name="lock-closed" size={14} color="#fb7185" /> : null}
                </Pressable>
              );
            }) : <Text style={ui.subcopy}>No installed apps loaded. Rebuild the Android dev client to inspect launchable packages.</Text>}

            <Pressable disabled={saving || active} onPress={() => void save()} style={[ui.btnPrimary, { marginTop: 12 }, (saving || active) && { opacity: 0.45 }]}>
              <Text style={ui.btnPrimaryText}>{active ? "Selection locked while blocking" : saving ? "Saving…" : "Save blocked apps"}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  permRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#243246" },
  permTitle: { color: colors.text, fontSize: 13, fontWeight: "600" },
  permDetail: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  appRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#243246" },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: "#3a4a62", backgroundColor: colors.inputBg, alignItems: "center", justifyContent: "center" },
  checkboxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  pkgText: { color: "#6c7c92", fontSize: 10, marginTop: 2 },
});

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import BlockConfirmationModal from "@/features/blocking/BlockConfirmationModal";
import { useFocusOS } from "../context/FocusOSContext";
import { useAppBlocking } from "../hooks/useAppBlocking";
import { colors, ui } from "../theme";
import { Pill, StatCard, WorkspaceTopBar } from "../components/DesktopPrimitives";

type InstalledApp = { name: string; packageName: string };

export default function AppBlockingScreen() {
  const { tasks, userId, loading: dataLoading, setNotice } = useFocusOS();
  const blocker = useAppBlocking(userId, tasks);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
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
  }, [selectedKey, blocker.policy?.selectedAppIds]);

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

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter((a) => a.name.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q));
  }, [apps, search]);

  const toggle = (packageName: string) => {
    if (blocker.isBlocking) return;
    setSelectedIds((cur) => (cur.includes(packageName) ? cur.filter((id) => id !== packageName) : [...cur, packageName]));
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

  const handleActivatePress = () => {
    if (selectedIds.length === 0) {
      Alert.alert("Select apps", "Choose at least one app to block.");
      return;
    }
    if (isAndroid && !overlayEnabled) {
      Alert.alert("Permission Required", "Enable Display over other apps first.");
      void openPermission("overlay");
      return;
    }
    if (isAndroid && !accessibilityEnabled) {
      Alert.alert("Permission Required", "Enable Accessibility service first.");
      void openPermission("accessibility");
      return;
    }
    setConfirmVisible(true);
  };

  const confirmActivate = async () => {
    setConfirmVisible(false);
    setSaving(true);
    try {
      await blocker.activateBlocking(selectedIds);
      setNotice({ kind: "success", message: `Blocking active for ${selectedIds.length} apps.` });
    } catch (e) {
      Alert.alert("Could not activate block", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleUnblock = async () => {
    setSaving(true);
    try {
      await blocker.deactivateBlocking();
      setNotice({ kind: "success", message: "App blocking turned off." });
    } catch (e) {
      Alert.alert("Could not unblock", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveList = async () => {
    setSaving(true);
    try {
      await blocker.saveSelection(selectedIds);
      setNotice({ kind: "success", message: "Selected apps saved." });
    } catch (e) {
      Alert.alert("Save failed", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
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
              <Text style={ui.eyebrow}>INDEPENDENT MODULE</Text>
              <Text style={ui.h2}>Distraction Shield</Text>
            </View>
            <Pill label={blocker.isBlocking ? "active" : selectedIds.length ? "ready" : "off"} tone={blocker.isBlocking ? "red" : selectedIds.length ? "amber" : "muted"} />
          </View>
          <View style={styles.statGrid}>
            <StatCard label="SELECTED APPS" value={selectedIds.length} hint="Distraction list" icon="shield-checkmark-outline" />
            <StatCard label="SHIELD STATE" value={blocker.isBlocking ? "ON" : "OFF"} hint="Independent toggle" icon="lock-closed-outline" />
          </View>
          <Text style={[ui.subcopy, { marginTop: 10 }]}>
            Works anytime regardless of scheduled tasks. Select apps below and tap Block Apps to enforce immediately.
          </Text>
          <View style={styles.btnRow}>
            {blocker.isBlocking ? (
              <Pressable disabled={saving} onPress={() => void handleUnblock()} style={[ui.btnSecondary, { flex: 1 }]}>
                <Ionicons name="lock-open-outline" size={14} color="#c4d0e0" />
                <Text style={ui.btnSecondaryText}>Unblock Apps</Text>
              </Pressable>
            ) : (
              <>
                <Pressable disabled={saving} onPress={() => void handleSaveList()} style={[ui.btnSecondary, { flex: 1 }]}>
                  <Text style={ui.btnSecondaryText}>Save List</Text>
                </Pressable>
                <Pressable disabled={saving || selectedIds.length === 0} onPress={handleActivatePress} style={[ui.btnPrimary, { flex: 1, backgroundColor: "#e85d6f" }, (saving || selectedIds.length === 0) && { opacity: 0.45 }]}>
                  <Ionicons name="shield-checkmark" size={14} color="#fff" />
                  <Text style={ui.btnPrimaryText}>Block Apps</Text>
                </Pressable>
              </>
            )}
          </View>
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
              { label: "Accessibility service", detail: "Detects when a blocked app opens.", enabled: accessibilityEnabled, kind: "accessibility" as const },
              { label: "Display over other apps", detail: "Shows blocker screen over distractions.", enabled: overlayEnabled, kind: "overlay" as const },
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

            <Text style={[ui.h2, { marginTop: 16, marginBottom: 8 }]}>Installed apps ({selectedIds.length} selected)</Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search installed apps…"
              placeholderTextColor="#64748b"
              style={[ui.input, { marginBottom: 10 }]}
            />
            {filteredApps.length ? filteredApps.map((app) => {
              const checked = selectedIds.includes(app.packageName);
              return (
                <Pressable key={app.packageName} disabled={blocker.isBlocking} onPress={() => toggle(app.packageName)} style={styles.appRow}>
                  <View style={[styles.checkbox, checked && styles.checkboxActive]}>
                    {checked ? <Ionicons name="checkmark" size={14} color="#0b1018" /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.permTitle}>{app.name}</Text>
                    <Text style={styles.pkgText}>{app.packageName}</Text>
                  </View>
                  {blocker.isBlocking && checked ? <Ionicons name="lock-closed" size={14} color="#fb7185" /> : null}
                </Pressable>
              );
            }) : <Text style={ui.subcopy}>No matching installed apps.</Text>}
          </View>
        )}
      </ScrollView>

      <BlockConfirmationModal
        visible={confirmVisible}
        count={selectedIds.length}
        onCancel={() => setConfirmVisible(false)}
        onConfirm={() => void confirmActivate()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  statGrid: { flexDirection: "row", gap: 10 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  permRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#243246" },
  permTitle: { color: colors.text, fontSize: 13, fontWeight: "600" },
  permDetail: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  appRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#243246" },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: "#3a4a62", backgroundColor: colors.inputBg, alignItems: "center", justifyContent: "center" },
  checkboxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  pkgText: { color: "#6c7c92", fontSize: 10, marginTop: 2 },
});

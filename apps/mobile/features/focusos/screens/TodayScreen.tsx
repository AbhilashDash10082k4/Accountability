import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOSData } from "../hooks/useFocusOSData";
import { useAppBlocking } from "../hooks/useAppBlocking";
import {
  getInstalledApps,
  hasAccessibilityPermission,
  hasOverlayPermission,
  openAccessibilitySettings,
  openOverlaySettings,
  type AppInfo,
} from "@/modules/block-distractions";

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

export default function TodayScreen() {
  const { tasks, loading, error, userId, updateTaskStatus, refresh } = useFocusOSData();
  const blocker = useAppBlocking(userId, tasks);
  const [apps, setApps] = useState<{name:string;packageName:string}[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const date = todayKey();
  const dayTasks = useMemo(
    () => tasks.filter((task) => task.scheduledDate === date)
      .sort((a,b) => (a.scheduledStart ?? "99:99").localeCompare(b.scheduledStart ?? "99:99")),
    [tasks, date],
  );
  const completed = dayTasks.filter((task) => task.status === "completed").length;

  const refreshPermissions = useCallback(() => {
    if (Platform.OS !== "android") return;
    void import("@/modules/block-distractions").then((nativeBlocker) => {
      setAccessibilityEnabled(nativeBlocker.hasAccessibilityPermission());
      setOverlayEnabled(nativeBlocker.hasOverlayPermission());
    }).catch(() => {
      setAccessibilityEnabled(false);
      setOverlayEnabled(false);
    });
  }, []);\n\n  useEffect(() => {
    if (Platform.OS !== "android") return;
    refreshPermissions();
    void import("@/modules/block-distractions").then((nativeBlocker) => {
      setApps(nativeBlocker.getInstalledApps().sort((a,b)=>a.name.localeCompare(b.name)));
    }).catch(() => setApps([]));
  }, [refreshPermissions]);  const openPermission = async (kind: "accessibility" | "overlay") => {
    try {
      const nativeBlocker = await import("@/modules/block-distractions");
      if (kind === "accessibility") nativeBlocker.openAccessibilitySettings();
      else nativeBlocker.openOverlaySettings();
    } catch {
      Alert.alert("Unable to open settings", "Open Android Settings and grant the required permission manually.");
    }
  };

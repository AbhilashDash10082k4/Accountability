import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useFocusOSData } from "../hooks/useFocusOSData";
import { useAppBlocking } from "../hooks/useAppBlocking";

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

type InstalledApp = { name: string; packageName: string };

export default function TodayScreen() {
  const router = useRouter();
  const { tasks, loading, error, userId, updateTaskStatus, updateTask, deleteTask, createTask, refresh } = useFocusOSData();
  const blocker = useAppBlocking(userId, tasks);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<(typeof tasks)[number] | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskStart, setTaskStart] = useState("09:00");
  const [taskEnd, setTaskEnd] = useState("10:00");
  const date = todayKey();
  const dayTasks = useMemo(
    () => tasks
      .filter((task) => task.scheduledDate === date)
      .sort((a, b) => (a.scheduledStart ?? "99:99").localeCompare(b.scheduledStart ?? "99:99")),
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
  }, []);

  useEffect(() => {
    setSelectedIds([...(blocker.policy?.selectedAppIds ?? [])]);
  }, [blocker.policy?.date, blocker.policy?.selectedAppIds.join("|")]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    refreshPermissions();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshPermissions();
    });
    void import("@/modules/block-distractions").then((nativeBlocker) => {
      setApps(nativeBlocker.getInstalledApps().sort((a, b) => a.name.localeCompare(b.name)));
    }).catch(() => setApps([]));
    return () => subscription.remove();
  }, [refreshPermissions]);

  const openPicker = () => {
    if (blocker.policy?.status === "active") {
      Alert.alert("Blocking is active", "App selection is locked until all of today's tasks are manually completed.");
      return;
    }
    setSelectedIds([...(blocker.policy?.selectedAppIds ?? [])]);
    setPickerVisible(true);
  };

  const toggleApp = (packageName: string) => {
    setSelectedIds((current) => current.includes(packageName)
      ? current.filter((id) => id !== packageName)
      : [...current, packageName]);
  };

  const saveApps = async () => {
    setSaving(true);
    try {
      await blocker.saveSelection(selectedIds);
      setPickerVisible(false);
    } catch (cause) {
      Alert.alert("Couldn't save app selection", cause instanceof Error ? cause.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const openPermission = async (kind: "accessibility" | "overlay") => {
    try {
      const nativeBlocker = await import("@/modules/block-distractions");
      if (kind === "accessibility") nativeBlocker.openAccessibilitySettings();
      else nativeBlocker.openOverlaySettings();
    } catch {
      Alert.alert("Unable to open settings", "Open Android Settings and grant the required permission manually.");
    }
  };

  const addTask = async () => {
    const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
    if (!taskTitle.trim()) {
      Alert.alert("Task title required", "Enter a title for this task.");
      return;
    }
    if (!validTime(taskStart) || !validTime(taskEnd) || taskEnd <= taskStart) {
      Alert.alert("Invalid schedule", "Use 24-hour HH:mm times and ensure the end is after the start.");
      return;
    }
    try {
      if (editingTask) {
        await updateTask(editingTask, { title: taskTitle.trim(), scheduledDate: date, scheduledStart: taskStart, scheduledEnd: taskEnd, plannedMinutes: (Number(taskEnd.slice(0,2))*60+Number(taskEnd.slice(3,5)))-(Number(taskStart.slice(0,2))*60+Number(taskStart.slice(3,5))), estimatedMinutes: (Number(taskEnd.slice(0,2))*60+Number(taskEnd.slice(3,5)))-(Number(taskStart.slice(0,2))*60+Number(taskStart.slice(3,5))) });
        setEditingTask(null);
      } else { await createTask(taskTitle.trim(), null, null, date, taskStart, taskEnd); }
      setTaskTitle("");
      setCreateVisible(false);
      await refresh();
    } catch (cause) {
      Alert.alert("Task creation failed", cause instanceof Error ? cause.message : "Please try again.");
    }
  };

  const openEditTask = (task: (typeof dayTasks)[number]) => {
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskStart(task.scheduledStart ?? "09:00");
    setTaskEnd(task.scheduledEnd ?? "10:00");
    setCreateVisible(true);
  };

  const removeTask = (task: (typeof dayTasks)[number]) => {
    if (blocker.policy?.status === "active" && task.scheduledDate === date) {
      Alert.alert("Task is required for today’s release", "This task cannot be deleted while app blocking is active. Mark it completed to release the block.");
      return;
    }
    Alert.alert("Delete task?", `"${task.title}" will be removed from your task list.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { void (async () => {
        try { await deleteTask(task); await blocker.refresh(); }
        catch (cause) { Alert.alert("Delete failed", cause instanceof Error ? cause.message : "Please try again."); }
      })(); } },
    ]);
  };

  const markCompleted = async (task: (typeof dayTasks)[number]) => {
    try {
      await updateTaskStatus(task, task.status === "completed" ? "todo" : "completed");
      await blocker.refresh();
    } catch (cause) {
      Alert.alert("Task update failed", cause instanceof Error ? cause.message : "Please try again.");
    }
  };

  const policyLabel = blocker.policy?.status === "active" ? "Blocking active"
    : blocker.policy?.status === "armed" ? "Armed · waiting for first task"
    : blocker.policy?.status === "released" ? "Released · all tasks complete"
    : "Not configured";

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-[#0b1018]"><ActivityIndicator color="#5b91e8" /></View>;
  }

  return (
    <View className="flex-1 bg-[#0b1018]">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }}>
        <View className="flex-row items-start justify-between"><View><Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#5b91e8]">FOCUSOS · DAILY OVERVIEW</Text><Text className="mt-1 text-2xl font-bold text-[#e9edf5]">Today</Text></View><Pressable onPress={() => router.push("/(tabs)/analytics")} className="flex-row items-center rounded-xl border border-white/10 bg-[#111a27] px-3 py-2"><Ionicons name="stats-chart-outline" size={16} color="#5b91e8" /><Text className="ml-2 text-xs font-semibold text-[#5b91e8]">Insights</Text></Pressable></View>
        <Text className="mt-1 text-xs text-white/45">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</Text>
        {error || blocker.error ? <Text className="mt-3 text-xs text-rose-400">{error ?? blocker.error}</Text> : null}

        <View className="mt-5 flex-row gap-2">
          {[{ label: "Scheduled", value: dayTasks.length }, { label: "Completed", value: completed }, { label: "Remaining", value: dayTasks.length - completed }].map((item) => (
            <View key={item.label} className="flex-1 rounded-xl border border-white/10 bg-[#111a27] p-3">
              <Text className="text-[10px] text-white/45">{item.label}</Text>
              <Text className="mt-1 text-xl font-bold text-[#e9edf5]">{item.value}</Text>
            </View>
          ))}
        </View>

        <View className="mt-5 rounded-2xl border border-white/10 bg-[#111a27] p-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-base font-bold text-[#e9edf5]">App blocking</Text>
              <Text className="mt-1 text-xs text-white/50">{policyLabel}</Text>
            </View>
            <Ionicons name="shield-checkmark-outline" size={24} color={blocker.policy?.status === "active" ? "#fb7185" : "#5b91e8"} />
          </View>
          <Text className="mt-3 text-xs leading-5 text-white/55">
            {blocker.policy?.status === "active"
              ? "Selected apps stay blocked until every task scheduled for today is manually marked complete."
              : "Choose distracting apps once. Blocking starts at the first scheduled task start time."}
          </Text>
          <Pressable
            onPress={openPicker}
            disabled={blocker.policy?.status === "active"}
            className="mt-4 flex-row items-center justify-between rounded-xl border border-[#5b91e8]/25 bg-[#5b91e8]/10 p-3"
          >
            <View>
              <Text className="text-sm font-semibold text-[#5b91e8]">{blocker.policy?.selectedAppIds.length ? "Change selected apps" : "Select apps to block"}</Text>
              <Text className="mt-1 text-[11px] text-white/45">{blocker.policy?.selectedAppIds.length ?? 0} apps selected</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#5b91e8" />
          </Pressable>
          {Platform.OS === "android" ? (
            <View className="mt-4 gap-2">
              <Pressable onPress={() => void openPermission("accessibility")} className="flex-row items-center justify-between rounded-lg bg-white/5 p-3">
                <Text className="text-xs text-white/75">Accessibility service</Text>
                <Text className={accessibilityEnabled ? "text-xs text-emerald-400" : "text-xs text-amber-400"}>{accessibilityEnabled ? "Enabled" : "Enable"}</Text>
              </Pressable>
              <Pressable onPress={() => void openPermission("overlay")} className="flex-row items-center justify-between rounded-lg bg-white/5 p-3">
                <Text className="text-xs text-white/75">Display over other apps</Text>
                <Text className={overlayEnabled ? "text-xs text-emerald-400" : "text-xs text-amber-400"}>{overlayEnabled ? "Enabled" : "Enable"}</Text>
              </Pressable>
            </View>
          ) : <Text className="mt-3 text-xs text-amber-300">Native app enforcement is currently Android-only.</Text>}
          {blocker.policy?.status === "armed" && dayTasks.every((task) => !task.scheduledStart) ? (
            <Text className="mt-3 text-xs text-amber-300">Add a start time to at least one task today to activate blocking.</Text>
          ) : null}
        </View>

        <View className="mb-3 mt-6 flex-row items-center justify-between">
          <Text className="text-base font-bold text-[#e9edf5]">Today's tasks</Text>
          <View className="flex-row items-center gap-4"><Pressable onPress={() => setCreateVisible(true)}><Ionicons name="add-circle-outline" size={22} color="#5b91e8" /></Pressable><Pressable onPress={() => void refresh()}><Ionicons name="refresh" size={18} color="#5b91e8" /></Pressable></View>
        </View>
        {dayTasks.length ? dayTasks.map((task) => (
          <View key={task.id} className="mb-2 flex-row items-center rounded-xl border border-white/10 bg-[#111a27] p-4">
            <Pressable onPress={() => void markCompleted(task)} className="flex-1 flex-row items-center">
            <Ionicons name={task.status === "completed" ? "checkmark-circle" : "ellipse-outline"} size={21} color={task.status === "completed" ? "#5b91e8" : "#8ca0b8"} />
            <View className="ml-3 flex-1">
              <Text className={task.status === "completed" ? "text-sm font-semibold text-white/40 line-through" : "text-sm font-semibold text-[#e9edf5]"}>{task.title}</Text>
              <Text className="mt-1 text-[11px] text-white/45">{task.scheduledStart ?? "No start time"}{task.scheduledEnd ? ` – ${task.scheduledEnd}` : ""} · {task.plannedMinutes} min</Text>
            </View>
            <Text className="text-[10px] text-white/40">{task.status === "completed" ? "Undo" : "Complete"}</Text>
            </Pressable>
            <Pressable onPress={() => openEditTask(task)} className="ml-3 p-1"><Ionicons name="create-outline" size={18} color="#5b91e8" /></Pressable>
            <Pressable onPress={() => removeTask(task)} className="ml-2 p-1"><Ionicons name="trash-outline" size={18} color="#fb7185" /></Pressable>
          </View>
        )) : (
          <View className="rounded-xl border border-dashed border-white/15 p-6"><Text className="text-center text-sm text-white/45">No tasks scheduled for today.</Text></View>
        )}
      </ScrollView>

      <Modal visible={pickerVisible} animationType="slide" transparent onRequestClose={() => setPickerVisible(false)}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="max-h-[82%] rounded-t-3xl border-t border-white/10 bg-[#071a2b] p-5">
            <View className="mb-4 flex-row items-center justify-between">
              <View><Text className="text-lg font-bold text-[#e9edf5]">Choose distracting apps</Text><Text className="mt-1 text-xs text-white/45">{selectedIds.length} selected</Text></View>
              <Pressable onPress={() => setPickerVisible(false)}><Ionicons name="close" size={24} color="#e9edf5" /></Pressable>
            </View>
            <ScrollView>
              {apps.map((app) => (
                <Pressable key={app.packageName} onPress={() => toggleApp(app.packageName)} className="mb-2 flex-row items-center justify-between rounded-xl bg-white/5 p-3">
                  <View className="flex-1 pr-3"><Text className="text-sm font-medium text-[#e9edf5]">{app.name}</Text><Text className="mt-1 text-[10px] text-white/35">{app.packageName}</Text></View>
                  <Ionicons name={selectedIds.includes(app.packageName) ? "checkbox" : "square-outline"} size={22} color={selectedIds.includes(app.packageName) ? "#5b91e8" : "#64748b"} />
                </Pressable>
              ))}
              {apps.length === 0 ? <Text className="py-8 text-center text-sm text-white/45">No launchable apps found. Rebuild the Android development client and check app visibility settings.</Text> : null}
            </ScrollView>
            <Pressable onPress={() => void saveApps()} disabled={saving} className="mt-4 items-center rounded-xl bg-[#5b91e8] p-4" style={{ opacity: saving ? 0.45 : 1 }}>
              <Text className="font-bold text-[#0b1018]">{saving ? "Saving…" : "Save selection"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={createVisible} transparent animationType="fade" onRequestClose={() => setCreateVisible(false)}>
        <View className="flex-1 justify-center bg-black/60 px-5">
          <View className="rounded-2xl border border-white/10 bg-[#111a27] p-5">
            <Text className="text-lg font-bold text-[#e9edf5]">{editingTask ? "Edit scheduled task" : "Schedule a task"}</Text>
            <TextInput value={taskTitle} onChangeText={setTaskTitle} placeholder="Task title" placeholderTextColor="#64748b" className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white" />
            <View className="mt-3 flex-row gap-3">
              <View className="flex-1"><Text className="mb-1 text-xs text-white/50">Start · 24-hour</Text><TextInput value={taskStart} onChangeText={setTaskStart} keyboardType="numbers-and-punctuation" placeholder="09:00" placeholderTextColor="#64748b" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white" /></View>
              <View className="flex-1"><Text className="mb-1 text-xs text-white/50">End · 24-hour</Text><TextInput value={taskEnd} onChangeText={setTaskEnd} keyboardType="numbers-and-punctuation" placeholder="10:00" placeholderTextColor="#64748b" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white" /></View>
            </View>
            <View className="mt-5 flex-row gap-3">
              <Pressable onPress={() => { setCreateVisible(false); setEditingTask(null); setTaskTitle(""); }} className="flex-1 items-center rounded-xl bg-white/10 p-3"><Text className="font-semibold text-white">Cancel</Text></Pressable>
              <Pressable onPress={() => void addTask()} className="flex-1 items-center rounded-xl bg-[#5b91e8] p-3"><Text className="font-bold text-[#0b1018]">{editingTask ? "Save changes" : "Add task"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

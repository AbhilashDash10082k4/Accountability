import React, { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FocusGoal, FocusProject } from "@repo/types";
import { colors, ui } from "../theme";
import { useFocusOS } from "../context/FocusOSContext";

function ModalFrame({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} style={ui.iconBtn}><Ionicons name="close" size={16} color={colors.textSecondary} /></Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function SegmentedRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.segmentWrap}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable key={opt.value} onPress={() => onChange(opt.value)} style={[styles.segmentBtn, active && styles.segmentBtnActive]}>
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function GoalFormModal() {
  const { goalEditor, closeGoalEditor, saveGoal, setNotice } = useFocusOS();
  const visible = goalEditor !== undefined;
  const initial: FocusGoal | null = goalEditor ?? null;

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Career");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<FocusGoal["status"]>("active");
  const [progressMode, setProgressMode] = useState<"tasks" | "manual">("tasks");
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title ?? "");
    setCategory(initial?.category ?? "Career");
    setTargetDate(initial?.targetDate ?? "");
    setDescription(initial?.description ?? "");
    setStatus(initial?.status ?? "active");
    setProgressMode(initial?.progressMode ?? "tasks");
    setProgress(initial?.progressPercent ?? 0);
  }, [visible, initial]);

  const submit = async () => {
    setSaving(true);
    try {
      await saveGoal({
        id: initial?.id,
        title,
        category,
        description: description || null,
        targetDate: targetDate.trim() || null,
        status,
        progressMode,
        progressPercent: progress,
      });
      closeGoalEditor();
      setNotice({ kind: "success", message: "Goal saved locally." });
    } catch (e) {
      Alert.alert("Save failed", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame visible={visible} title={initial ? "Edit long-term goal" : "Create a long-term goal"} subtitle="Define an outcome you want to move toward." onClose={closeGoalEditor}>
      <View><Text style={ui.label}>Goal title</Text><TextInput value={title} onChangeText={setTitle} placeholder="e.g. Move into a backend engineering role" placeholderTextColor="#64748b" style={ui.input} /></View>
      <View style={styles.row2}>
        <View style={{ flex: 1 }}><Text style={ui.label}>Category</Text><TextInput value={category} onChangeText={setCategory} placeholder="Career" placeholderTextColor="#64748b" style={ui.input} /></View>
        <View style={{ flex: 1 }}><Text style={ui.label}>Target date (YYYY-MM-DD)</Text><TextInput value={targetDate} onChangeText={setTargetDate} placeholder="2026-12-31" placeholderTextColor="#64748b" style={ui.input} /></View>
      </View>
      <View><Text style={ui.label}>Description</Text><TextInput value={description} onChangeText={setDescription} multiline numberOfLines={3} placeholder="Describe the outcome and why it matters." placeholderTextColor="#64748b" style={[ui.input, { minHeight: 68, textAlignVertical: "top" }]} /></View>
      <View><Text style={ui.label}>Status</Text><SegmentedRow value={status} onChange={setStatus} options={[{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "completed", label: "Completed" }, { value: "archived", label: "Archived" }]} /></View>
      <View><Text style={ui.label}>Progress calculation</Text><SegmentedRow value={progressMode} onChange={setProgressMode} options={[{ value: "tasks", label: "From linked tasks" }, { value: "manual", label: "Manual progress" }]} /></View>
      {progressMode === "manual" ? (
        <View style={styles.rangeRow}>
          <Text style={ui.label}>Manual progress: {progress}%</Text>
          <View style={styles.stepBtns}>
            {[-10, -5, 5, 10].map((delta) => (
              <Pressable key={delta} onPress={() => setProgress((p) => Math.max(0, Math.min(100, p + delta)))} style={ui.btnSecondary}>
                <Text style={ui.btnSecondaryText}>{delta > 0 ? `+${delta}%` : `${delta}%`}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.actions}>
        <Pressable onPress={closeGoalEditor} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Cancel</Text></Pressable>
        <Pressable disabled={saving || !title.trim()} onPress={() => void submit()} style={[ui.btnPrimary, (!title.trim() || saving) && { opacity: 0.5 }]}>
          <Ionicons name="checkmark" size={15} color="#fff" /><Text style={ui.btnPrimaryText}>{saving ? "Saving…" : initial ? "Save changes" : "Create goal"}</Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

export function ProjectFormModal() {
  const { projectEditor, closeProjectEditor, goals, saveProject, setNotice } = useFocusOS();
  const visible = projectEditor !== undefined;
  const initial: FocusProject | null = projectEditor ?? null;

  const [name, setName] = useState("");
  const [goalId, setGoalId] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState<FocusProject["status"]>("active");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? "");
    setGoalId(initial?.goalId ?? null);
    setTargetDate(initial?.targetDate ?? "");
    setStatus(initial?.status ?? "active");
    setDescription(initial?.description ?? "");
  }, [visible, initial]);

  const submit = async () => {
    setSaving(true);
    try {
      await saveProject({
        id: initial?.id,
        name,
        goalId,
        description: description || null,
        status,
        targetDate: targetDate.trim() || null,
      });
      closeProjectEditor();
      setNotice({ kind: "success", message: "Project saved locally." });
    } catch (e) {
      Alert.alert("Save failed", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame visible={visible} title={initial ? "Edit project" : "Create a project"} subtitle="A project is a deliverable or workstream that supports an outcome." onClose={closeProjectEditor}>
      <View><Text style={ui.label}>Project name</Text><TextInput value={name} onChangeText={setName} placeholder="e.g. Portfolio platform" placeholderTextColor="#64748b" style={ui.input} /></View>
      <View><Text style={ui.label}>Supports goal</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Pressable onPress={() => setGoalId(null)} style={[styles.chip, goalId === null && styles.chipActive]}><Text style={styles.chipText}>No linked goal</Text></Pressable>
          {goals.map((g) => (
            <Pressable key={g.id} onPress={() => setGoalId(g.id)} style={[styles.chip, goalId === g.id && styles.chipActive]}>
              <Text style={styles.chipText}>{g.title}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <View><Text style={ui.label}>Target date (YYYY-MM-DD)</Text><TextInput value={targetDate} onChangeText={setTargetDate} placeholder="2026-12-31" placeholderTextColor="#64748b" style={ui.input} /></View>
      <View><Text style={ui.label}>Status</Text><SegmentedRow value={status} onChange={setStatus} options={[{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "completed", label: "Completed" }, { value: "archived", label: "Archived" }]} /></View>
      <View><Text style={ui.label}>Description</Text><TextInput value={description} onChangeText={setDescription} multiline numberOfLines={3} placeholder="What will this project deliver?" placeholderTextColor="#64748b" style={[ui.input, { minHeight: 68, textAlignVertical: "top" }]} /></View>
      <View style={styles.actions}>
        <Pressable onPress={closeProjectEditor} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Cancel</Text></Pressable>
        <Pressable disabled={saving || !name.trim()} onPress={() => void submit()} style={[ui.btnPrimary, (!name.trim() || saving) && { opacity: 0.5 }]}>
          <Ionicons name="checkmark" size={15} color="#fff" /><Text style={ui.btnPrimaryText}>{saving ? "Saving…" : initial ? "Save changes" : "Create project"}</Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

export function SyncSettingsModal() {
  const { syncModalOpen, setSyncModalOpen, syncConfig, authUserId, syncing, updateSyncSettings, setNotice } = useFocusOS();
  const [url, setUrl] = useState("");
  const [uid, setUid] = useState("");

  useEffect(() => {
    if (!syncModalOpen || !syncConfig) return;
    setUrl(syncConfig.syncUrl);
    setUid(syncConfig.userId);
  }, [syncModalOpen, syncConfig]);

  const handleSync = async () => {
    try {
      const res = await updateSyncSettings({ syncUrl: url, userId: uid });
      setSyncModalOpen(false);
      if (res) setNotice({ kind: "success", message: `Synced (${res.pushed} pushed, ${res.pulled} pulled).` });
    } catch (e) {
      Alert.alert("Sync failed", e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ModalFrame visible={syncModalOpen} title="Cross-device SQLite Sync" subtitle="Match Sync URL and Workspace User ID with desktop FocusOS." onClose={() => setSyncModalOpen(false)}>
      <View><Text style={ui.label}>Sync Server URL (use 127.0.0.1 with adb reverse, or PC LAN IP)</Text><TextInput value={url} onChangeText={setUrl} autoCapitalize="none" placeholder="http://127.0.0.1:4040" placeholderTextColor="#64748b" style={ui.input} /></View>
      <View>
        <Text style={ui.label}>Workspace / User ID</Text>
        <TextInput value={uid} onChangeText={setUid} autoCapitalize="none" placeholder="local-workspace" placeholderTextColor="#64748b" style={ui.input} />
        {authUserId ? (
          <Pressable onPress={() => setUid(authUserId)} style={{ marginTop: 6 }}>
            <Text style={{ color: colors.accentLight, fontSize: 11 }}>Supabase UID: {authUserId} (tap to use)</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.row2}>
        <View style={styles.syncStat}><Text style={styles.syncStatLabel}>Pending ops</Text><Text style={styles.syncStatVal}>{syncConfig?.pendingOps ?? 0}</Text></View>
        <View style={styles.syncStat}><Text style={styles.syncStatLabel}>Last synced</Text><Text style={styles.syncStatVal}>{syncConfig?.lastSyncedAt ? new Date(syncConfig.lastSyncedAt).toLocaleTimeString() : "Never"}</Text></View>
      </View>
      <View style={styles.actions}>
        <Pressable onPress={() => setSyncModalOpen(false)} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Close</Text></Pressable>
        <Pressable disabled={syncing} onPress={() => void handleSync()} style={[ui.btnPrimary, syncing && { opacity: 0.6 }]}>
          <Ionicons name="sync" size={14} color="#fff" /><Text style={ui.btnPrimaryText}>{syncing ? "Syncing…" : "Save & Sync Now"}</Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(5,9,18,0.78)", justifyContent: "center", padding: 16 },
  card: { maxHeight: "90%", backgroundColor: colors.panel, borderRadius: 15, borderWidth: 1, borderColor: "#314157", padding: 18 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 14 },
  title: { color: colors.text, fontSize: 17, fontWeight: "700" },
  subtitle: { color: "#8d9cb0", fontSize: 11, marginTop: 3 },
  row2: { flexDirection: "row", gap: 10 },
  segmentWrap: { flexDirection: "row", flexWrap: "wrap", gap: 4, backgroundColor: "#0e1724", borderWidth: 1, borderColor: "#253347", borderRadius: 9, padding: 3 },
  segmentBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  segmentBtnActive: { backgroundColor: "#263b57" },
  segmentText: { color: "#8191a7", fontSize: 11, fontWeight: "600" },
  segmentTextActive: { color: "#d9e8ff" },
  rangeRow: { gap: 8 },
  stepBtns: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg },
  chipActive: { borderColor: colors.accent, backgroundColor: "#1b2b43" },
  chipText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  syncStat: { flex: 1, padding: 10, borderRadius: 9, backgroundColor: colors.panelElevated, borderWidth: 1, borderColor: "#26374d" },
  syncStatLabel: { color: "#8292a7", fontSize: 10 },
  syncStatVal: { color: colors.text, fontSize: 14, fontWeight: "700", marginTop: 4 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 8 },
});

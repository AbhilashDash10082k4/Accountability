import React, { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FocusPriority, FocusTask } from "@repo/types";
import { colors, todayLocal, ui } from "../theme";
import { useFocusOS } from "../context/FocusOSContext";

export function TaskFormModal() {
  const {
    taskEditor,
    taskDefaultProjectId,
    pendingPlannerAssignment,
    closeTaskEditor,
    goals,
    projects,
    saveTask,
    savePlannerEntry,
    setNotice,
  } = useFocusOS();

  const visible = taskEditor !== undefined;
  const initial: FocusTask | null = taskEditor ?? null;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("General");
  const [priority, setPriority] = useState<FocusPriority>("P2");
  const [estimated, setEstimated] = useState("60");
  const [planned, setPlanned] = useState("60");
  const [goalId, setGoalId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [criteria, setCriteria] = useState("");
  const [scheduledDate, setScheduledDate] = useState(todayLocal());
  const [scheduledStart, setScheduledStart] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const [status, setStatus] = useState<FocusTask["status"]>("todo");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title ?? "");
    setDescription(initial?.description ?? "");
    setCategory(initial?.category ?? "General");
    setPriority(initial?.priority ?? "P2");
    setEstimated(String(initial?.estimatedMinutes ?? 60));
    setPlanned(String(initial ? initial.plannedMinutes : 60));
    setGoalId(initial?.goalId ?? null);
    setProjectId(initial?.projectId ?? taskDefaultProjectId ?? null);
    setDueDate(initial?.dueDate ?? "");
    setCriteria(initial?.completionCriteria ?? "");
    setScheduledDate(initial?.scheduledDate ?? todayLocal());
    setScheduledStart(initial?.scheduledStart ?? "");
    setIsLocked(initial?.isLocked ?? false);
    setStatus(initial?.status ?? "todo");
  }, [visible, initial, taskDefaultProjectId]);

  const submit = async () => {
    setSaving(true);
    try {
      const saved = await saveTask({
        id: initial?.id,
        title,
        description: description || null,
        category,
        priority,
        estimatedMinutes: Number(estimated) || 60,
        plannedMinutes: Number(planned) || 0,
        projectId,
        goalId,
        dueDate: dueDate.trim() || null,
        completionCriteria: criteria || null,
        status,
        scheduledDate: scheduledStart.trim() ? scheduledDate.trim() : null,
        scheduledStart: scheduledStart.trim() || null,
        isLocked,
      });
      if (pendingPlannerAssignment) {
        await savePlannerEntry({
          taskId: saved.id,
          horizon: pendingPlannerAssignment.horizon,
          periodStart: pendingPlannerAssignment.periodStart,
          periodEnd: pendingPlannerAssignment.periodEnd,
          note: null,
        });
      }
      closeTaskEditor();
      setNotice({ kind: "success", message: pendingPlannerAssignment ? "Task created and added to this plan." : "Task saved locally." });
    } catch (e) {
      Alert.alert("Task save failed", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={closeTaskEditor}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{initial ? "Edit task" : "Create a task"}</Text>
              <Text style={styles.subtitle}>Set an estimate, priority and optional place in your plan.</Text>
            </View>
            <Pressable onPress={closeTaskEditor} style={ui.iconBtn}><Ionicons name="close" size={16} color={colors.textSecondary} /></Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            <View><Text style={ui.label}>Task title</Text><TextInput value={title} onChangeText={setTitle} placeholder="What needs to get done?" placeholderTextColor="#64748b" style={ui.input} /></View>
            <View><Text style={ui.label}>Description</Text><TextInput value={description} onChangeText={setDescription} multiline numberOfLines={2} placeholder="Add useful context or instructions." placeholderTextColor="#64748b" style={[ui.input, { minHeight: 58, textAlignVertical: "top" }]} /></View>

            <View>
              <Text style={ui.label}>Priority</Text>
              <View style={styles.segRow}>
                {(["P0", "P1", "P2", "P3"] as const).map((p) => (
                  <Pressable key={p} onPress={() => setPriority(p)} style={[styles.segBtn, priority === p && styles.segBtnActive]}>
                    <Text style={[styles.segText, priority === p && styles.segTextActive]}>{p}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {initial ? (
              <View>
                <Text style={ui.label}>Status</Text>
                <View style={styles.segRow}>
                  {([["todo", "To do"], ["in_progress", "In progress"], ["blocked", "Blocked"], ["completed", "Done"]] as const).map(([v, label]) => (
                    <Pressable key={v} onPress={() => setStatus(v)} style={[styles.segBtn, status === v && styles.segBtnActive]}>
                      <Text style={[styles.segText, status === v && styles.segTextActive]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.row2}>
              <View style={{ flex: 1 }}><Text style={ui.label}>Category</Text><TextInput value={category} onChangeText={setCategory} placeholder="Development" placeholderTextColor="#64748b" style={ui.input} /></View>
              <View style={{ flex: 1 }}><Text style={ui.label}>Due date (YYYY-MM-DD)</Text><TextInput value={dueDate} onChangeText={setDueDate} placeholder="2026-12-31" placeholderTextColor="#64748b" style={ui.input} /></View>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}><Text style={ui.label}>Estimated (min)</Text><TextInput value={estimated} onChangeText={setEstimated} keyboardType="number-pad" style={ui.input} /></View>
              <View style={{ flex: 1 }}><Text style={ui.label}>Planned (min, 0=auto)</Text><TextInput value={planned} onChangeText={setPlanned} keyboardType="number-pad" style={ui.input} /></View>
            </View>

            <View>
              <Text style={ui.label}>Linked goal</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Pressable onPress={() => setGoalId(null)} style={[styles.chip, goalId === null && styles.chipActive]}><Text style={styles.chipText}>No goal</Text></Pressable>
                {goals.map((g) => <Pressable key={g.id} onPress={() => setGoalId(g.id)} style={[styles.chip, goalId === g.id && styles.chipActive]}><Text style={styles.chipText}>{g.title}</Text></Pressable>)}
              </ScrollView>
            </View>

            <View>
              <Text style={ui.label}>Project</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <Pressable onPress={() => setProjectId(null)} style={[styles.chip, projectId === null && styles.chipActive]}><Text style={styles.chipText}>No project</Text></Pressable>
                {projects.map((p) => <Pressable key={p.id} onPress={() => setProjectId(p.id)} style={[styles.chip, projectId === p.id && styles.chipActive]}><Text style={styles.chipText}>{p.name}</Text></Pressable>)}
              </ScrollView>
            </View>

            <View><Text style={ui.label}>Completion criteria</Text><TextInput value={criteria} onChangeText={setCriteria} multiline numberOfLines={2} placeholder="How will you know this task is complete?" placeholderTextColor="#64748b" style={ui.input} /></View>

            <View style={styles.scheduleBox}>
              <Text style={styles.scheduleTitle}>Optional manual time block</Text>
              <View style={[styles.row2, { marginTop: 8 }]}>
                <View style={{ flex: 1 }}><Text style={ui.label}>Date (YYYY-MM-DD)</Text><TextInput value={scheduledDate} onChangeText={setScheduledDate} placeholder={todayLocal()} placeholderTextColor="#64748b" style={ui.input} /></View>
                <View style={{ flex: 1 }}><Text style={ui.label}>Start (HH:mm)</Text><TextInput value={scheduledStart} onChangeText={setScheduledStart} placeholder="09:00" placeholderTextColor="#64748b" style={ui.input} /></View>
              </View>
              <View style={styles.lockRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lockTitle}>Lock this time block</Text>
                  <Text style={styles.lockHint}>Automatic scheduling preserves locked blocks.</Text>
                </View>
                <Switch value={isLocked} onValueChange={setIsLocked} trackColor={{ false: "#253143", true: colors.accent }} thumbColor="#fff" />
              </View>
            </View>

            <View style={styles.actions}>
              <Pressable onPress={closeTaskEditor} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Cancel</Text></Pressable>
              <Pressable disabled={saving || !title.trim()} onPress={() => void submit()} style={[ui.btnPrimary, (!title.trim() || saving) && { opacity: 0.5 }]}>
                <Ionicons name="checkmark" size={15} color="#fff" /><Text style={ui.btnPrimaryText}>{saving ? "Saving…" : initial ? "Save changes" : "Create task"}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(5,9,18,0.78)", justifyContent: "center", padding: 14 },
  card: { maxHeight: "92%", backgroundColor: colors.panel, borderRadius: 15, borderWidth: 1, borderColor: "#314157", padding: 18 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: "700" },
  subtitle: { color: "#8d9cb0", fontSize: 11, marginTop: 3 },
  row2: { flexDirection: "row", gap: 10 },
  segRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, backgroundColor: "#0e1724", borderWidth: 1, borderColor: "#253347", borderRadius: 9, padding: 3 },
  segBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 6 },
  segBtnActive: { backgroundColor: "#263b57" },
  segText: { color: "#8191a7", fontSize: 11, fontWeight: "600" },
  segTextActive: { color: "#d9e8ff" },
  chip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg },
  chipActive: { borderColor: colors.accent, backgroundColor: "#1b2b43" },
  chipText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  scheduleBox: { borderWidth: 1, borderColor: "#2a394d", backgroundColor: "#101b29", borderRadius: 10, padding: 12 },
  scheduleTitle: { color: colors.text, fontSize: 12, fontWeight: "700" },
  lockRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, gap: 10 },
  lockTitle: { color: colors.text, fontSize: 12, fontWeight: "600" },
  lockHint: { color: "#8291a5", fontSize: 10, marginTop: 2 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 6 },
});

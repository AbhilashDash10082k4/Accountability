import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { PlanHorizon } from "@repo/types";
import { useFocusOS } from "../context/FocusOSContext";
import { colors, formatMinutes, prettyDate, priorityColor, ui } from "../theme";
import { EmptyState } from "./DesktopPrimitives";

type Period = { start: string; end: string | null; label: string };

function getPeriod(horizon: PlanHorizon, anchor: Date): Period {
  const key = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (horizon === "long_term") return { start: "0001-01-01", end: null, label: "Long-term priorities" };
  if (horizon === "week") {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start: key(start), end: key(end), label: `${prettyDate(key(start))} – ${prettyDate(key(end))}` };
  }
  if (horizon === "month") {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return { start: key(start), end: key(end), label: new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(start) };
  }
  const start = new Date(anchor.getFullYear(), 0, 1);
  const end = new Date(anchor.getFullYear(), 11, 31);
  return { start: key(start), end: key(end), label: String(anchor.getFullYear()) };
}

export function HorizonPlannerView({ horizon }: { horizon: PlanHorizon }) {
  const { tasks, projects, goals, plannerEntries, savePlannerEntry, deletePlannerEntry, openEditTask, openNewTaskForPlan, setNotice } = useFocusOS();
  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const period = useMemo(() => getPeriod(horizon, anchor), [horizon, anchor]);
  const entries = useMemo(
    () => plannerEntries.filter((e) => e.horizon === horizon && e.periodStart === period.start),
    [plannerEntries, horizon, period.start],
  );

  const assignedIds = useMemo(() => new Set(entries.map((e) => e.taskId)), [entries]);
  const availableTasks = useMemo(() => tasks.filter((t) => !assignedIds.has(t.id)), [tasks, assignedIds]);

  const enriched = useMemo(() => {
    const pRank = { P0: 0, P1: 1, P2: 2, P3: 3 };
    return entries
      .map((entry) => {
        const task = tasks.find((t) => t.id === entry.taskId);
        if (!task) return null;
        const proj = projects.find((p) => p.id === task.projectId);
        const goal = goals.find((g) => g.id === (task.goalId ?? proj?.goalId));
        return { entry, task, projectTitle: proj?.name ?? null, goalTitle: goal?.title ?? null };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => pRank[a.task.priority] - pRank[b.task.priority]);
  }, [entries, tasks, projects, goals]);

  const openCount = enriched.filter((x) => x.task.status !== "completed").length;
  const plannedMinutes = enriched.reduce((sum, x) => sum + (x.task.plannedMinutes || x.task.estimatedMinutes), 0);

  const movePeriod = (dir: number) => {
    const next = new Date(anchor);
    if (horizon === "week") next.setDate(next.getDate() + dir * 7);
    if (horizon === "month") next.setMonth(next.getMonth() + dir);
    if (horizon === "year") next.setFullYear(next.getFullYear() + dir);
    setAnchor(next);
  };

  const submitAdd = async () => {
    if (!selectedTaskId) return;
    setSaving(true);
    try {
      await savePlannerEntry({ taskId: selectedTaskId, horizon, periodStart: period.start, periodEnd: period.end, note: note.trim() || null });
      setSelectedTaskId("");
      setNote("");
      setNotice({ kind: "success", message: "Added task to plan." });
    } catch (e) {
      Alert.alert("Could not add to plan", e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const label = horizon === "week" ? "WEEKLY PLAN" : horizon === "month" ? "MONTHLY PLAN" : horizon === "year" ? "YEARLY PLAN" : "LONG-TERM PLAN";

  return (
    <View style={ui.panel}>
      <View style={styles.toolbar}>
        <View style={{ flex: 1 }}>
          <Text style={ui.eyebrow}>{label}</Text>
          <Text style={ui.h2}>{period.label}</Text>
          <Text style={ui.subcopy}>Assign existing tasks to this planning horizon. Tasks can appear in multiple plans.</Text>
        </View>
        {horizon !== "long_term" ? (
          <View style={styles.navBtns}>
            <Pressable onPress={() => movePeriod(-1)} style={ui.iconBtn}><Ionicons name="chevron-back" size={16} color={colors.textSecondary} /></Pressable>
            <Pressable onPress={() => movePeriod(1)} style={ui.iconBtn}><Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /></Pressable>
          </View>
        ) : null}
      </View>

      <Pressable onPress={() => openNewTaskForPlan(horizon, { start: period.start, end: period.end })} style={[ui.btnSecondary, { marginTop: 12, alignSelf: "flex-start" }]}>
        <Ionicons name="add" size={14} color="#c4d0e0" />
        <Text style={ui.btnSecondaryText}>New task for this plan</Text>
      </Pressable>

      <View style={styles.summaryGrid}>
        <View style={styles.summaryBox}><Text style={styles.summaryLabel}>Tasks in plan</Text><Text style={styles.summaryValue}>{enriched.length}</Text></View>
        <View style={styles.summaryBox}><Text style={styles.summaryLabel}>Still open</Text><Text style={styles.summaryValue}>{openCount}</Text></View>
        <View style={styles.summaryBox}><Text style={styles.summaryLabel}>Workload</Text><Text style={styles.summaryValue}>{formatMinutes(plannedMinutes)}</Text></View>
      </View>

      <View style={styles.addBox}>
        <Text style={ui.label}>Add an existing task</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 8 }}>
          {availableTasks.length ? availableTasks.map((t) => (
            <Pressable key={t.id} onPress={() => setSelectedTaskId(t.id)} style={[styles.chip, selectedTaskId === t.id && styles.chipActive]}>
              <Text style={styles.chipText}>{t.title}</Text>
            </Pressable>
          )) : <Text style={{ color: colors.textMuted, fontSize: 11 }}>All tasks are already in this period.</Text>}
        </ScrollView>
        <TextInput value={note} onChangeText={setNote} placeholder="Note or milestone (optional)" placeholderTextColor="#64748b" style={[ui.input, { marginBottom: 10 }]} />
        <Pressable disabled={saving || !selectedTaskId} onPress={() => void submitAdd()} style={[ui.btnPrimary, (!selectedTaskId || saving) && { opacity: 0.45 }]}>
          <Ionicons name="add" size={14} color="#fff" /><Text style={ui.btnPrimaryText}>{saving ? "Adding…" : "Add to plan"}</Text>
        </Pressable>
      </View>

      <View style={{ marginTop: 14, gap: 8 }}>
        {enriched.length ? enriched.map(({ entry, task, projectTitle, goalTitle }) => (
          <View key={entry.id} style={styles.entryRow}>
            <View style={[styles.dot, { backgroundColor: priorityColor(task.priority) }]} />
            <Pressable onPress={() => openEditTask(task)} style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.entryTitle} numberOfLines={1}>{task.title}</Text>
              <Text style={styles.entryMeta} numberOfLines={1}>{projectTitle || goalTitle || "Unassigned"} · {task.priority} · {task.status.replace("_", " ")}</Text>
              {entry.note ? <Text style={styles.entryNote}>{entry.note}</Text> : null}
            </Pressable>
            <Text style={styles.entryEffort}>{formatMinutes(task.plannedMinutes || task.estimatedMinutes)}</Text>
            <Pressable onPress={() => void deletePlannerEntry(entry.id)} style={ui.iconBtnSmall}>
              <Ionicons name="trash-outline" size={14} color="#ff9a9a" />
            </Pressable>
          </View>
        )) : (
          <EmptyState title="No tasks assigned to this period" text="Choose an existing task above or create a new task for this plan." />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  navBtns: { flexDirection: "row", gap: 6 },
  summaryGrid: { flexDirection: "row", gap: 8, marginTop: 14 },
  summaryBox: { flex: 1, padding: 10, borderRadius: 9, backgroundColor: colors.panelElevated, borderWidth: 1, borderColor: "#293a50" },
  summaryLabel: { color: "#8292a7", fontSize: 10 },
  summaryValue: { color: colors.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  addBox: { marginTop: 14, padding: 12, borderRadius: 10, backgroundColor: "#0e1723", borderWidth: 1, borderColor: "#27364a" },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg },
  chipActive: { borderColor: colors.accent, backgroundColor: "#1b2b43" },
  chipText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  entryRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#243246" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  entryTitle: { color: "#dce5f1", fontSize: 13, fontWeight: "600" },
  entryMeta: { color: "#8494a9", fontSize: 10, marginTop: 2 },
  entryNote: { color: "#9bb8db", fontSize: 10, marginTop: 2 },
  entryEffort: { color: "#b7c8df", fontSize: 11, fontWeight: "600" },
});

import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOS } from "../context/FocusOSContext";
import { colors, prettyDate, ui } from "../theme";
import { EmptyState, PageIntro, Pill, ProgressBar, WorkspaceTopBar } from "../components/DesktopPrimitives";

export default function GoalsScreen() {
  const { goals, projects, tasks, loading, openNewGoal, openEditGoal, deleteGoal, setNotice } = useFocusOS();
  const [filter, setFilter] = useState<"active" | "paused" | "completed" | "all">("active");

  const filtered = useMemo(
    () => goals.filter((g) => filter === "all" || g.status === filter),
    [goals, filter],
  );

  const confirmDelete = (goal: (typeof goals)[number]) => {
    Alert.alert("Delete this goal?", "This cannot be undone. Linked projects and tasks stay unlinked.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void deleteGoal(goal)
            .then(() => setNotice({ kind: "success", message: "Goal deleted." }))
            .catch((e) => Alert.alert("Delete failed", String(e)));
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={ui.screen}>
        <WorkspaceTopBar active="goals" title="Long-term goals" />
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </View>
    );
  }

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="goals" title="Long-term goals" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="LONG-TERM DIRECTION"
          title="Build toward outcomes, not just busy days."
          subtitle="Track any meaningful outcome—career moves, a target role, projects, learning or personal milestones."
          action="New goal"
          onAction={openNewGoal}
        />

        <View style={styles.filterRow}>
          <View style={styles.segmented}>
            {(["active", "paused", "completed", "all"] as const).map((value) => (
              <Pressable key={value} onPress={() => setFilter(value)} style={[styles.segBtn, filter === value && styles.segActive]}>
                <Text style={[styles.segText, filter === value && styles.segTextActive]}>
                  {value[0].toUpperCase() + value.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.count}>{filtered.length} {filtered.length === 1 ? "goal" : "goals"}</Text>
        </View>

        {filtered.length ? filtered.map((goal) => {
          const linkedProjects = projects.filter((p) => p.goalId === goal.id);
          const linkedTasks = tasks.filter((t) => t.goalId === goal.id || linkedProjects.some((p) => p.id === t.projectId));
          const completedTasks = linkedTasks.filter((t) => t.status === "completed").length;
          const pct = goal.progressMode === "tasks"
            ? (linkedTasks.length ? Math.round((completedTasks / linkedTasks.length) * 100) : 0)
            : goal.progressPercent;

          return (
            <View key={goal.id} style={ui.panel}>
              <View style={styles.cardTop}>
                <Pill label={goal.status} tone={goal.status === "active" ? "green" : goal.status === "completed" ? "blue" : "muted"} />
                <View style={styles.actions}>
                  <Pressable onPress={() => openEditGoal(goal)} style={ui.iconBtnSmall}>
                    <Ionicons name="settings-outline" size={14} color={colors.textSecondary} />
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(goal)} style={ui.iconBtnSmall}>
                    <Ionicons name="trash-outline" size={14} color="#ff9a9a" />
                  </Pressable>
                </View>
              </View>
              <Text style={styles.category}>{goal.category}</Text>
              <Text style={styles.title}>{goal.title}</Text>
              <Text style={styles.desc}>{goal.description || "No description added yet."}</Text>

              <View style={styles.progressRow}>
                <Text style={styles.pct}>{pct}%</Text>
                <Text style={styles.progressLabel}>
                  {goal.progressMode === "tasks" ? `${completedTasks} of ${linkedTasks.length} tasks complete` : "Manual progress"}
                </Text>
              </View>
              <ProgressBar value={pct} tone="green" />

              <View style={styles.footer}>
                <View style={styles.footerItem}>
                  <Ionicons name="calendar-outline" size={12} color="#7c8da2" />
                  <Text style={styles.footerText}>{prettyDate(goal.targetDate)}</Text>
                </View>
                <Text style={styles.footerText}>{goal.progressMode === "tasks" ? "Task-based" : "Manual"}</Text>
              </View>
            </View>
          );
        }) : (
          <EmptyState
            title="No goals in this view"
            text="Add an outcome and connect projects or tasks to it."
            action="Create a goal"
            onPress={openNewGoal}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  filterRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  segmented: { flexDirection: "row", backgroundColor: "#111b29", borderWidth: 1, borderColor: "#253347", borderRadius: 9, padding: 3, gap: 2 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  segActive: { backgroundColor: "#263b57" },
  segText: { color: "#8191a7", fontSize: 11, fontWeight: "600" },
  segTextActive: { color: "#d9e8ff" },
  count: { color: "#77869a", fontSize: 11 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  actions: { flexDirection: "row", gap: 6 },
  category: { color: "#82aee7", fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.7 },
  title: { color: colors.text, fontSize: 15, fontWeight: "700", marginTop: 4 },
  desc: { color: "#8897aa", fontSize: 12, lineHeight: 17, marginTop: 5, marginBottom: 14 },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 7 },
  pct: { color: "#8fdbb8", fontSize: 14, fontWeight: "700" },
  progressLabel: { color: "#8393a8", fontSize: 11 },
  footer: { flexDirection: "row", justifyContent: "space-between", marginTop: 11 },
  footerItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  footerText: { color: "#7c8da2", fontSize: 11 },
});

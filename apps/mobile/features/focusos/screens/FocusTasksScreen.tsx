import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOS } from "../context/FocusOSContext";
import { colors, ui } from "../theme";
import { EmptyState, PageIntro, TaskRowCard, WorkspaceTopBar } from "../components/DesktopPrimitives";

export default function FocusTasksScreen() {
  const {
    tasks,
    goals,
    projects,
    loading,
    activeSession,
    openNewTask,
    openEditTask,
    setTaskStatus,
    deleteTask,
    startSession,
    setNotice,
  } = useFocusOS();

  const [filter, setFilter] = useState<"open" | "completed" | "all">("open");
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchStatus = filter === "all" || (filter === "open" ? task.status !== "completed" : task.status === "completed");
      const matchProj = projectFilter === "all" || task.projectId === projectFilter;
      const projTitle = projects.find((p) => p.id === task.projectId)?.name ?? "";
      const matchSearch = !q || `${task.title} ${task.description ?? ""} ${task.category} ${projTitle}`.toLowerCase().includes(q);
      return matchStatus && matchProj && matchSearch;
    });
  }, [tasks, projects, filter, projectFilter, search]);

  const confirmDelete = (task: (typeof tasks)[number]) => {
    Alert.alert("Delete this task?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void deleteTask(task)
            .then(() => setNotice({ kind: "success", message: "Task deleted." }))
            .catch((e) => Alert.alert("Delete failed", String(e)));
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={ui.screen}>
        <WorkspaceTopBar active="tasks" title="Tasks" />
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </View>
    );
  }

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="tasks" title="Tasks" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="DAILY EXECUTION"
          title="Turn intention into the next action."
          subtitle="Each task can link to a project or long-term goal, and can be tracked through focused sessions."
          action="New task"
          onAction={() => openNewTask(null)}
        />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search tasks…"
          placeholderTextColor="#64748b"
          style={ui.input}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Pressable onPress={() => setProjectFilter("all")} style={[styles.chip, projectFilter === "all" && styles.chipActive]}>
            <Text style={styles.chipText}>All projects</Text>
          </Pressable>
          {projects.map((p) => (
            <Pressable key={p.id} onPress={() => setProjectFilter(p.id)} style={[styles.chip, projectFilter === p.id && styles.chipActive]}>
              <Text style={styles.chipText}>{p.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.toolbar}>
          <View style={styles.segmented}>
            {(["open", "completed", "all"] as const).map((key) => (
              <Pressable key={key} onPress={() => setFilter(key)} style={[styles.segBtn, filter === key && styles.segActive]}>
                <Text style={[styles.segText, filter === key && styles.segTextActive]}>
                  {key[0].toUpperCase() + key.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.count}>{visible.length} shown</Text>
        </View>

        <View style={{ gap: 10 }}>
          {visible.length ? visible.map((task) => {
            const proj = projects.find((p) => p.id === task.projectId);
            const goal = goals.find((g) => g.id === (task.goalId ?? proj?.goalId));
            return (
              <TaskRowCard
                key={task.id}
                task={task}
                projectTitle={proj?.name}
                goalTitle={goal?.title}
                sessionActive={!!activeSession}
                onEdit={() => openEditTask(task)}
                onComplete={() => void setTaskStatus(task, task.status === "completed" ? "todo" : "completed")}
                onStart={() => void startSession(task).catch((e) => Alert.alert("Session error", String(e)))}
                onDelete={() => confirmDelete(task)}
              />
            );
          }) : (
            <EmptyState
              title="No matching tasks"
              text="Try a different filter or create a new task."
              action="Create a task"
              onPress={() => openNewTask(null)}
            />
          )}
        </View>

        <View style={styles.noteRow}>
          <Ionicons name="flag-outline" size={13} color="#77879b" />
          <Text style={styles.noteText}>{goals.length} goals · {projects.length} projects available to link</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  toolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  segmented: { flexDirection: "row", backgroundColor: "#111b29", borderWidth: 1, borderColor: "#253347", borderRadius: 9, padding: 3, gap: 2 },
  segBtn: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 6 },
  segActive: { backgroundColor: "#263b57" },
  segText: { color: "#8191a7", fontSize: 11, fontWeight: "600" },
  segTextActive: { color: "#d9e8ff" },
  count: { color: "#77869a", fontSize: 11 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.panel },
  chipActive: { borderColor: colors.accent, backgroundColor: "#1b2b43" },
  chipText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  noteRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4 },
  noteText: { color: "#77879b", fontSize: 11 },
});

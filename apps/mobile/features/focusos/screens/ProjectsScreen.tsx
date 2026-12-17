import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import type { FocusPriority } from "@repo/types";
import { useFocusOS } from "../context/FocusOSContext";
import { colors, formatMinutes, prettyDate, todayLocal, ui } from "../theme";
import { EmptyState, PageIntro, Pill, ProgressBar, StatCard, TaskRowCard, WorkspaceTopBar } from "../components/DesktopPrimitives";

export default function ProjectsScreen() {
  const params = useLocalSearchParams<{ projectId?: string }>();
  const {
    projects,
    goals,
    tasks,
    loading,
    activeSession,
    openNewProject,
    openEditProject,
    deleteProject,
    openNewTask,
    openEditTask,
    setTaskStatus,
    deleteTask,
    startSession,
    setNotice,
  } = useFocusOS();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<"open" | "completed" | "all">("open");
  const [priorityFilter, setPriorityFilter] = useState<"all" | FocusPriority>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (params.projectId) setSelectedId(params.projectId);
  }, [params.projectId]);

  useEffect(() => {
    if (selectedId && !projects.some((p) => p.id === selectedId)) setSelectedId(null);
  }, [projects, selectedId]);

  const selectedProject = useMemo(() => projects.find((p) => p.id === selectedId) ?? null, [projects, selectedId]);
  const projectTasks = useMemo(() => (selectedProject ? tasks.filter((t) => t.projectId === selectedProject.id) : []), [selectedProject, tasks]);

  const confirmDeleteProject = (project: (typeof projects)[number]) => {
    Alert.alert("Delete this project?", "Linked tasks will be kept and unlinked.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void deleteProject(project)
            .then(() => { setSelectedId(null); setNotice({ kind: "success", message: "Project deleted." }); })
            .catch((e) => Alert.alert("Delete failed", String(e)));
        },
      },
    ]);
  };

  const confirmDeleteTask = (task: (typeof tasks)[number]) => {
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
        <WorkspaceTopBar active="projects" title="Projects" />
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </View>
    );
  }

  if (selectedProject) {
    const total = projectTasks.length;
    const completed = projectTasks.filter((t) => t.status === "completed").length;
    const remaining = total - completed;
    const completionPct = total ? Math.round((completed / total) * 100) : 0;
    const remainingPct = total ? Math.round((remaining / total) * 100) : 0;
    const today = todayLocal();
    const overdue = projectTasks.filter((t) => t.status !== "completed" && !!t.dueDate && t.dueDate < today).length;
    const toDo = projectTasks.filter((t) => t.status === "todo").length;
    const inProgress = projectTasks.filter((t) => t.status === "in_progress").length;
    const blocked = projectTasks.filter((t) => t.status === "blocked").length;
    const plannedMinutes = projectTasks.reduce((s, t) => s + t.plannedMinutes, 0);
    const estimatedMinutes = projectTasks.reduce((s, t) => s + t.estimatedMinutes, 0);
    const visibleTasks = projectTasks.filter(
      (t) =>
        (taskFilter === "all" || (taskFilter === "open" ? t.status !== "completed" : t.status === "completed")) &&
        (priorityFilter === "all" || t.priority === priorityFilter) &&
        `${t.title} ${t.description ?? ""} ${t.completionCriteria ?? ""} ${t.category}`.toLowerCase().includes(search.trim().toLowerCase()),
    );
    const linkedGoal = goals.find((g) => g.id === selectedProject.goalId);

    return (
      <View style={ui.screen}>
        <WorkspaceTopBar active="projects" title="Projects" />
        <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.detailTop}>
            <Pressable onPress={() => { setSelectedId(null); setSearch(""); setTaskFilter("open"); setPriorityFilter("all"); }} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={15} color={colors.accentLight} />
              <Text style={styles.backText}>All projects</Text>
            </Pressable>
            <View style={styles.actions}>
              <Pressable onPress={() => openEditProject(selectedProject)} style={ui.btnSecondary}><Ionicons name="settings-outline" size={14} color="#c4d0e0" /><Text style={ui.btnSecondaryText}>Edit</Text></Pressable>
              <Pressable onPress={() => confirmDeleteProject(selectedProject)} style={ui.iconBtn}><Ionicons name="trash-outline" size={14} color="#ff9a9a" /></Pressable>
            </View>
          </View>

          <PageIntro
            eyebrow="PROJECT DETAILS"
            title={selectedProject.name}
            subtitle={selectedProject.description || "Review every task, deadline and progress metric for this project in one place."}
            action="Add task"
            onAction={() => openNewTask(selectedProject.id)}
          />

          <View style={ui.panel}>
            <View style={styles.overviewTop}>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ alignSelf: "flex-start" }}>
                  <Pill label={selectedProject.status} tone={selectedProject.status === "active" ? "green" : selectedProject.status === "completed" ? "blue" : "muted"} />
                </View>
                <Text style={styles.metaText}>{linkedGoal ? `Goal: ${linkedGoal.title}` : "Independent project"}</Text>
                <Text style={styles.metaText}>Target: {prettyDate(selectedProject.targetDate)} · {total} tasks · {remaining} remaining</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.bigPct}>{completionPct}%</Text>
                <Text style={styles.pctSub}>COMPLETE</Text>
              </View>
            </View>
            <View style={styles.progressLabels}><Text style={styles.metaText}>Task completion</Text><Text style={styles.remText}>{remainingPct}% remaining</Text></View>
            <ProgressBar value={completionPct} tone={completionPct === 100 ? "green" : "blue"} />
            <View style={styles.effortRow}>
              <Text style={styles.metaText}>Planned effort: <Text style={styles.effortBold}>{formatMinutes(plannedMinutes)}</Text></Text>
              <Text style={styles.metaText}>Estimated effort: <Text style={styles.effortBold}>{formatMinutes(estimatedMinutes)}</Text></Text>
            </View>
          </View>

          <View style={styles.statGrid}>
            <StatCard label="TOTAL TASKS" value={total} hint="Assigned to project" icon="list-outline" />
            <StatCard label="COMPLETED" value={completed} hint={`${completionPct}% of tasks`} icon="checkmark-circle-outline" />
            <StatCard label="REMAINING" value={remaining} hint={`${remainingPct}% of tasks`} icon="pulse-outline" />
            <StatCard label="OVERDUE" value={overdue} hint="Past due date" icon="flag-outline" />
          </View>

          <View style={ui.panel}>
            <Text style={ui.eyebrow}>CURRENT WORKLOAD</Text>
            <Text style={[ui.h2, { marginBottom: 10 }]}>Task status breakdown</Text>
            <View style={styles.breakdownGrid}>
              {[["To do", toDo, "#71a8ef"], ["In progress", inProgress, "#a58bea"], ["Blocked", blocked, "#e5ad5f"], ["Completed", completed, "#65c997"]].map(([lbl, val, dot]) => (
                <View key={String(lbl)} style={styles.breakdownItem}>
                  <View style={[styles.dot, { backgroundColor: String(dot) }]} />
                  <Text style={styles.breakdownLabel}>{lbl}</Text>
                  <Text style={styles.breakdownVal}>{val}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={ui.panel}>
            <Text style={ui.eyebrow}>TASK ANALYZER</Text>
            <Text style={ui.h2}>All project tasks ({visibleTasks.length}/{total})</Text>
            <TextInput value={search} onChangeText={setSearch} placeholder="Search project tasks…" placeholderTextColor="#64748b" style={[ui.input, { marginTop: 10 }]} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 10 }}>
              {(["all", "P0", "P1", "P2", "P3"] as const).map((p) => (
                <Pressable key={p} onPress={() => setPriorityFilter(p)} style={[styles.chip, priorityFilter === p && styles.chipActive]}>
                  <Text style={styles.chipText}>{p === "all" ? "All priorities" : p}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={[styles.segmented, { marginTop: 10 }]}>
              {(["open", "completed", "all"] as const).map((f) => (
                <Pressable key={f} onPress={() => setTaskFilter(f)} style={[styles.segBtn, taskFilter === f && styles.segActive]}>
                  <Text style={[styles.segText, taskFilter === f && styles.segTextActive]}>{f[0].toUpperCase() + f.slice(1)}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ gap: 10, marginTop: 12 }}>
              {visibleTasks.length ? visibleTasks.map((task) => (
                <TaskRowCard
                  key={task.id}
                  task={task}
                  projectTitle={selectedProject.name}
                  goalTitle={goals.find((g) => g.id === (task.goalId ?? selectedProject.goalId))?.title}
                  sessionActive={!!activeSession}
                  onEdit={() => openEditTask(task)}
                  onComplete={() => void setTaskStatus(task, task.status === "completed" ? "todo" : "completed")}
                  onStart={() => void startSession(task).catch((e) => Alert.alert("Session error", String(e)))}
                  onDelete={() => confirmDeleteTask(task)}
                />
              )) : <EmptyState title="No matching project tasks" text="Change filters or add the next task." action="Add task" onPress={() => openNewTask(selectedProject.id)} />}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="projects" title="Projects" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="WORKSTREAMS"
          title="Projects turn goals into deliverables."
          subtitle="Open any project to review all its tasks, completion progress, remaining workload and task-level analytics."
          action="New project"
          onAction={openNewProject}
        />

        {projects.length ? projects.map((project) => {
          const linked = tasks.filter((t) => t.projectId === project.id);
          const completed = linked.filter((t) => t.status === "completed").length;
          const remaining = Math.max(0, linked.length - completed);
          const pct = linked.length ? Math.round((completed / linked.length) * 100) : 0;
          const remPct = linked.length ? Math.round((remaining / linked.length) * 100) : 0;
          const goalTitle = goals.find((g) => g.id === project.goalId)?.title;

          return (
            <View key={project.id} style={ui.panel}>
              <View style={styles.cardHeader}>
                <Pressable onPress={() => setSelectedId(project.id)} style={styles.projectOpen}>
                  <View style={styles.folderBox}><Ionicons name="folder-outline" size={18} color="#93bdf3" /></View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.projectName}>{project.name}</Text>
                      <Pill label={project.status} tone={project.status === "active" ? "green" : project.status === "completed" ? "blue" : "muted"} />
                    </View>
                    <Text style={styles.metaText}>{project.description || "No project description."}</Text>
                    <Text style={[styles.metaText, { marginTop: 6 }]}>
                      {goalTitle ? `Goal: ${goalTitle}` : "Independent project"} · {completed}/{linked.length} complete · {remaining} left ({remPct}%) · {prettyDate(project.targetDate)}
                    </Text>
                  </View>
                </Pressable>
                <View style={styles.actions}>
                  <Pressable onPress={() => openNewTask(project.id)} style={ui.iconBtnSmall}><Ionicons name="add" size={15} color={colors.textSecondary} /></Pressable>
                  <Pressable onPress={() => openEditProject(project)} style={ui.iconBtnSmall}><Ionicons name="settings-outline" size={14} color={colors.textSecondary} /></Pressable>
                  <Pressable onPress={() => confirmDeleteProject(project)} style={ui.iconBtnSmall}><Ionicons name="trash-outline" size={14} color="#ff9a9a" /></Pressable>
                </View>
              </View>
              <View style={styles.progressLabels}>
                <Text style={styles.metaText}>{pct}% complete</Text>
                <Text style={styles.remText}>{remaining} tasks remaining</Text>
              </View>
              <ProgressBar value={pct} tone={pct === 100 ? "green" : "blue"} />
              <Pressable onPress={() => setSelectedId(project.id)} style={styles.openHint}>
                <Text style={styles.openHintText}>Open project details and task analytics</Text>
                <Ionicons name="arrow-forward" size={13} color="#91b9eb" />
              </Pressable>
            </View>
          );
        }) : (
          <EmptyState title="No projects yet" text="Create a project to group tasks and connect them to a larger goal." action="Create a project" onPress={openNewProject} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  detailTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  backText: { color: colors.accentLight, fontSize: 12, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 6 },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  projectOpen: { flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 10 },
  folderBox: { width: 34, height: 34, borderRadius: 9, backgroundColor: "#1c2c41", alignItems: "center", justifyContent: "center" },
  titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 4 },
  projectName: { color: colors.text, fontSize: 14, fontWeight: "700" },
  metaText: { color: "#8594a8", fontSize: 11, lineHeight: 16 },
  progressLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, marginBottom: 6 },
  remText: { color: "#a9c9f1", fontSize: 11, fontWeight: "600" },
  openHint: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10 },
  openHintText: { color: "#91b9eb", fontSize: 11, fontWeight: "600" },
  overviewTop: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  bigPct: { color: colors.accentBright, fontSize: 26, fontWeight: "700" },
  pctSub: { color: "#8495aa", fontSize: 9, letterSpacing: 0.8 },
  effortRow: { flexDirection: "row", gap: 16, flexWrap: "wrap", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#263448" },
  effortBold: { color: "#d7e3f2", fontWeight: "700" },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  breakdownGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  breakdownItem: { width: "48%", flexDirection: "row", alignItems: "center", gap: 7, padding: 10, borderRadius: 8, backgroundColor: "#162334", borderWidth: 1, borderColor: "#29394e" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  breakdownLabel: { flex: 1, color: "#8c9db2", fontSize: 11 },
  breakdownVal: { color: "#e1eaf6", fontSize: 14, fontWeight: "700" },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.inputBg },
  chipActive: { borderColor: colors.accent, backgroundColor: "#1b2b43" },
  chipText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  segmented: { flexDirection: "row", backgroundColor: "#111b29", borderWidth: 1, borderColor: "#253347", borderRadius: 9, padding: 3, gap: 2, alignSelf: "flex-start" },
  segBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  segActive: { backgroundColor: "#263b57" },
  segText: { color: "#8191a7", fontSize: 11, fontWeight: "600" },
  segTextActive: { color: "#d9e8ff" },
});

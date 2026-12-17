import React, { useMemo } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useFocusOS } from "../context/FocusOSContext";
import { colors, formatDuration, formatMinutes, prettyDate, priorityColor, todayLocal, ui } from "../theme";
import { EmptyState, Pill, ProgressBar, StatCard, WorkspaceTopBar } from "../components/DesktopPrimitives";

export default function TodayScreen() {
  const router = useRouter();
  const {
    goals,
    projects,
    tasks,
    loading,
    error,
    activeSession,
    sessionElapsed,
    recentSessions,
    openNewTask,
    openNewGoal,
    startSession,
    changeSessionState,
    setNotice,
  } = useFocusOS();

  const today = todayLocal();
  const activeGoals = useMemo(() => goals.filter((g) => g.status === "active"), [goals]);
  const activeProjects = useMemo(() => projects.filter((p) => p.status === "active"), [projects]);
  const openTasks = useMemo(() => tasks.filter((t) => t.status !== "completed"), [tasks]);
  const todayTasks = useMemo(() => tasks.filter((t) => t.scheduledDate === today), [tasks, today]);
  const completedToday = useMemo(
    () => tasks.filter((t) => t.status === "completed" && t.completedAt && t.completedAt.slice(0, 10) === today).length,
    [tasks, today],
  );
  const todayPlannedMinutes = useMemo(() => todayTasks.reduce((sum, t) => sum + (t.plannedMinutes || 0), 0), [todayTasks]);

  const topGoals = activeGoals.slice(0, 3);
  const nextTasks = openTasks.slice(0, 4);

  const act = async (fn: () => Promise<unknown>, okMsg: string) => {
    try {
      await fn();
      setNotice({ kind: "success", message: okMsg });
    } catch (e) {
      Alert.alert("Action failed", e instanceof Error ? e.message : String(e));
    }
  };

  if (loading) {
    return (
      <View style={ui.screen}>
        <WorkspaceTopBar active="overview" title="Overview" />
        <View style={styles.center}><ActivityIndicator color={colors.accent} /><Text style={ui.subcopy}>Opening your local workspace…</Text></View>
      </View>
    );
  }

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="overview" title="Overview" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        {error ? <Text style={{ color: colors.redText, fontSize: 12 }}>{error}</Text> : null}

        <View style={styles.welcomeCard}>
          <View style={{ flex: 1 }}>
            <Text style={ui.eyebrow}>MAKE PROGRESS ON WHAT MATTERS</Text>
            <Text style={styles.welcomeTitle}>Small, focused sessions.{"\n"}Meaningful long-term progress.</Text>
            <Text style={styles.welcomeCopy}>Connect the work you do today to the outcomes you&apos;re building toward.</Text>
            <Pressable onPress={() => openNewTask(null)} style={styles.lightBtn}>
              <Ionicons name="add" size={15} color="#25436b" />
              <Text style={styles.lightBtnText}>Add a task</Text>
            </Pressable>
          </View>
          <View style={styles.orbit}><Ionicons name="disc-outline" size={38} color="#8fc0ff" /></View>
        </View>

        <View style={styles.statGrid}>
          <StatCard label="ACTIVE GOALS" value={activeGoals.length} hint="Long-term outcomes" icon="flag-outline" />
          <StatCard label="ACTIVE PROJECTS" value={activeProjects.length} hint="Workstreams in motion" icon="folder-outline" />
          <StatCard label="OPEN TASKS" value={openTasks.length} hint="Actions still to do" icon="list-outline" />
          <StatCard label="PLANNED TODAY" value={formatMinutes(todayPlannedMinutes)} hint={`${completedToday} tasks completed today`} icon="time-outline" />
        </View>

        {activeSession ? (
          <View style={styles.sessionCard}>
            <View style={styles.sessionPulse}><View style={styles.sessionDot} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={ui.eyebrow}>CURRENT TASK SESSION</Text>
              <Text style={styles.sessionTitle} numberOfLines={1}>{tasks.find((t) => t.id === activeSession.taskId)?.title ?? "Task session"}</Text>
              <Text style={styles.sessionHint}>{activeSession.status === "paused" ? "Paused · timer not accruing" : "In progress · keep attention here"}</Text>
            </View>
            <Text style={styles.sessionClock}>{formatDuration(sessionElapsed)}</Text>
            <View style={styles.sessionControls}>
              {activeSession.status === "active" ? (
                <Pressable onPress={() => void act(() => changeSessionState(activeSession, "pause"), "Session paused.")} style={ui.btnSecondary}><Ionicons name="pause" size={13} color="#c4d0e0" /></Pressable>
              ) : (
                <Pressable onPress={() => void act(() => changeSessionState(activeSession, "resume"), "Session resumed.")} style={ui.btnSecondary}><Ionicons name="play" size={13} color="#c4d0e0" /></Pressable>
              )}
              <Pressable onPress={() => void act(() => changeSessionState(activeSession, "finish"), "Task session finished.")} style={ui.btnPrimary}><Ionicons name="checkmark" size={14} color="#fff" /></Pressable>
            </View>
          </View>
        ) : null}

        <View style={ui.panel}>
          <View style={styles.panelHead}>
            <View><Text style={ui.eyebrow}>YOUR LONG-TERM DIRECTION</Text><Text style={ui.h2}>Active goals</Text></View>
            <Pressable onPress={() => router.push("/(tabs)/goals")} style={styles.textAction}><Text style={styles.textActionLabel}>All goals</Text><Ionicons name="arrow-forward" size={13} color={colors.accentLight} /></Pressable>
          </View>
          {topGoals.length ? topGoals.map((goal) => {
            const linked = tasks.filter((t) => t.goalId === goal.id || projects.some((p) => p.id === t.projectId && p.goalId === goal.id));
            const done = linked.filter((t) => t.status === "completed").length;
            const pct = goal.progressMode === "tasks" ? (linked.length ? Math.round((done / linked.length) * 100) : 0) : goal.progressPercent;
            return (
              <View key={goal.id} style={styles.goalMini}>
                <View style={styles.goalTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.categoryLabel}>{goal.category}</Text>
                    <Text style={styles.goalTitle}>{goal.title}</Text>
                  </View>
                  <Text style={styles.goalPct}>{pct}%</Text>
                </View>
                <ProgressBar value={pct} />
                <View style={styles.goalBottom}>
                  <Text style={styles.goalMeta}>{goal.progressMode === "tasks" ? `${done}/${linked.length} tasks complete` : "Manual progress"}</Text>
                  <Text style={styles.goalMeta}>{prettyDate(goal.targetDate)}</Text>
                </View>
              </View>
            );
          }) : <EmptyState title="No long-term goals yet" text="Start with a career, project, learning or personal outcome." action="Create your first goal" onPress={openNewGoal} />}
        </View>

        <View style={ui.panel}>
          <View style={styles.panelHead}>
            <View><Text style={ui.eyebrow}>NEXT ACTIONS</Text><Text style={ui.h2}>Tasks to move forward</Text></View>
            <Pressable onPress={() => router.push("/(tabs)/tasks")} style={styles.textAction}><Text style={styles.textActionLabel}>All tasks</Text><Ionicons name="arrow-forward" size={13} color={colors.accentLight} /></Pressable>
          </View>
          {nextTasks.length ? nextTasks.map((task) => {
            const proj = projects.find((p) => p.id === task.projectId);
            return (
              <View key={task.id} style={styles.compactTask}>
                <View style={[styles.dot, { backgroundColor: priorityColor(task.priority) }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.compactTitle} numberOfLines={1}>{task.title}</Text>
                  <Text style={styles.compactSub}>{proj?.name || task.category} · {formatMinutes(task.plannedMinutes || task.estimatedMinutes)}</Text>
                </View>
                <Pressable disabled={!!activeSession} onPress={() => void act(() => startSession(task), "Task session started.")} style={[ui.iconBtnSmall, { borderColor: "#314a68", opacity: activeSession ? 0.35 : 1 }]}>
                  <Ionicons name="play" size={13} color="#87b9ff" />
                </Pressable>
              </View>
            );
          }) : <EmptyState title="No tasks in your list" text="Break a goal into the next concrete action." action="Create a task" onPress={() => openNewTask(null)} />}
        </View>

        <View style={ui.panel}>
          <View style={styles.panelHead}>
            <View><Text style={ui.eyebrow}>RECENT WORK</Text><Text style={ui.h2}>Finished task sessions</Text></View>
            <Ionicons name="time-outline" size={17} color={colors.textMuted} />
          </View>
          {recentSessions.length ? recentSessions.map((item) => (
            <View key={item.id} style={styles.recentRow}>
              <View style={styles.recentIcon}><Ionicons name="checkmark" size={14} color="#7bd1a3" /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.compactTitle} numberOfLines={1}>{tasks.find((t) => t.id === item.taskId)?.title ?? "Deleted task"}</Text>
                <Text style={styles.compactSub}>{new Date(item.startedAt).toLocaleString()}</Text>
              </View>
              <Text style={styles.recentDur}>{formatDuration(item.elapsedSeconds)}</Text>
              <Pill label={item.status} tone={item.status === "completed" ? "green" : "muted"} />
            </View>
          )) : <Text style={styles.recentEmpty}>Finished task sessions will appear here after you complete your first session.</Text>}
        </View>

        <View style={styles.bottomStrip}>
          <View style={styles.stripIcon}><Ionicons name="sparkles-outline" size={16} color="#a4c5f8" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stripTitle}>Deterministic scheduling & cross-device SQLite sync</Text>
            <Text style={styles.stripCopy}>Daily blocking, planner horizons and session timers stay synchronized with desktop FocusOS.</Text>
          </View>
          <Pressable onPress={() => router.push("/(tabs)/planner")} style={styles.textAction}><Text style={styles.textActionLabel}>Planner</Text><Ionicons name="arrow-forward" size={13} color={colors.accentLight} /></Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  welcomeCard: { borderWidth: 1, borderColor: "#26364c", borderRadius: 15, backgroundColor: "#15243a", padding: 18, flexDirection: "row", alignItems: "center", gap: 12 },
  welcomeTitle: { color: colors.text, fontSize: 20, fontWeight: "700", lineHeight: 26, marginTop: 8 },
  welcomeCopy: { color: "#a8b7cc", fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 14 },
  lightBtn: { alignSelf: "flex-start", backgroundColor: "#e5efff", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6 },
  lightBtnText: { color: "#25436b", fontSize: 12, fontWeight: "700" },
  orbit: { width: 70, height: 70, borderRadius: 35, borderWidth: 1, borderColor: "rgba(125,169,227,0.3)", backgroundColor: "rgba(145,187,239,0.08)", alignItems: "center", justifyContent: "center" },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  sessionCard: { backgroundColor: colors.sessionBg, borderWidth: 1, borderColor: colors.sessionBorder, borderRadius: 12, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  sessionPulse: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#1d513a", alignItems: "center", justifyContent: "center" },
  sessionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  sessionTitle: { color: colors.text, fontSize: 13, fontWeight: "700", marginTop: 3 },
  sessionHint: { color: "#8eb6a2", fontSize: 10, marginTop: 2 },
  sessionClock: { color: colors.sessionText, fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  sessionControls: { flexDirection: "row", gap: 6 },
  panelHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  textAction: { flexDirection: "row", alignItems: "center", gap: 4 },
  textActionLabel: { color: colors.accentLight, fontSize: 11, fontWeight: "600" },
  goalMini: { paddingBottom: 12, marginBottom: 12, borderBottomWidth: 1, borderBottomColor: "#222f41" },
  goalTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  categoryLabel: { color: "#82aee7", fontSize: 9, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.7 },
  goalTitle: { color: colors.text, fontSize: 13, fontWeight: "600", marginTop: 3, marginBottom: 8 },
  goalPct: { color: "#a8c9f7", fontSize: 13, fontWeight: "700" },
  goalBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  goalMeta: { color: "#74859a", fontSize: 10 },
  compactTask: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#222f41" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  compactTitle: { color: colors.text, fontSize: 12, fontWeight: "600" },
  compactSub: { color: "#798aa0", fontSize: 10, marginTop: 2 },
  recentRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#243246" },
  recentIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: "#19372d", alignItems: "center", justifyContent: "center" },
  recentDur: { color: "#b8cce6", fontSize: 11, fontWeight: "600", fontVariant: ["tabular-nums"] },
  recentEmpty: { color: "#8292a7", fontSize: 11, paddingVertical: 6 },
  bottomStrip: { borderWidth: 1, borderColor: "#293748", backgroundColor: "#111d29", borderRadius: 12, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  stripIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: "#26334a", alignItems: "center", justifyContent: "center" },
  stripTitle: { color: colors.text, fontSize: 12, fontWeight: "700" },
  stripCopy: { color: "#8a99ad", fontSize: 10, marginTop: 2, lineHeight: 15 },
});

import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusOS } from "../context/FocusOSContext";
import { WorkspaceTopBar, ProgressBar, StatCard } from "../components/DesktopPrimitives";
import { colors, formatDuration, ui } from "../theme";

export default function InsightsScreen() {
  const { tasks, goals, projects, sessions, startSession, changeSessionState } = useFocusOS();
  const [clock, setClock] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const today = new Date().toLocaleDateString("en-CA");
  const todayTasks = tasks.filter((t) => t.scheduledDate === today);
  const completedToday = todayTasks.filter((t) => t.status === "completed").length;
  const open = tasks.filter((t) => t.status !== "completed").length;
  const measuredSeconds = useMemo(
    () =>
      sessions.reduce(
        (sum, s) =>
          sum +
          s.elapsedSeconds +
          (s.status === "active" && s.lastResumedAt
            ? Math.max(0, Math.floor((clock - new Date(s.lastResumedAt).getTime()) / 1000))
            : 0),
        0,
      ),
    [sessions, clock],
  );
  const activeSessions = sessions
    .filter((s) => s.status === "active" || s.status === "paused")
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const recent = sessions
    .filter((s) => s.status === "completed")
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 8);

  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      Alert.alert("Session update failed", e instanceof Error ? e.message : "Try again.");
    }
  };

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="overview" title="Insights" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.statGrid}>
          <StatCard label="TODAY'S TASKS" value={todayTasks.length} hint="Scheduled today" icon="calendar-outline" />
          <StatCard label="COMPLETED TODAY" value={completedToday} hint="Finished today" icon="checkmark-circle-outline" />
          <StatCard label="OPEN TASKS" value={open} hint="Remaining" icon="hourglass-outline" />
          <StatCard label="MEASURED FOCUS" value={`${Math.floor(measuredSeconds / 60)} min`} hint="Recorded sessions" icon="time-outline" />
        </View>

        <View style={ui.panel}>
          <Text style={ui.h2}>Today&apos;s completion</Text>
          <View style={{ marginTop: 10 }}>
            <ProgressBar value={todayTasks.length ? (completedToday / todayTasks.length) * 100 : 0} />
          </View>
          <Text style={ui.subcopy}>
            {todayTasks.length ? Math.round((completedToday / todayTasks.length) * 100) : 0}% complete · {completedToday} of {todayTasks.length} scheduled tasks
          </Text>
        </View>

        <View style={ui.panel}>
          <Text style={ui.h2}>Start a focus session</Text>
          <View style={{ marginTop: 10, gap: 8 }}>
            {tasks
              .filter((t) => t.status !== "completed" && !sessions.some((s) => s.taskId === t.id && s.status === "active"))
              .slice(0, 6)
              .map((task) => (
                <Pressable key={task.id} onPress={() => void act(() => startSession(task))} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{task.title}</Text>
                    <Text style={styles.rowSub}>{task.status} · {task.plannedMinutes} min planned</Text>
                  </View>
                  <Text style={styles.startText}>Start</Text>
                </Pressable>
              ))}
          </View>
        </View>

        <View style={ui.panel}>
          <Text style={ui.h2}>Focus sessions ({activeSessions.length} active)</Text>
          <View style={{ marginTop: 10, gap: 8 }}>
            {activeSessions.length ? activeSessions.map((session) => {
              const task = tasks.find((t) => t.id === session.taskId);
              const total =
                session.elapsedSeconds +
                (session.status === "active" && session.lastResumedAt
                  ? Math.max(0, Math.floor((clock - new Date(session.lastResumedAt).getTime()) / 1000))
                  : 0);
              return (
                <View key={session.id} style={styles.sessionBox}>
                  <Text style={styles.rowTitle}>{task?.title ?? "Task session"}</Text>
                  <Text style={styles.rowSub}>{session.status} · {formatDuration(total)}</Text>
                  <View style={styles.btnRow}>
                    {session.status === "active" ? (
                      <Pressable onPress={() => void act(() => changeSessionState(session, "pause"))} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Pause</Text></Pressable>
                    ) : (
                      <Pressable onPress={() => void act(() => changeSessionState(session, "resume"))} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Resume</Text></Pressable>
                    )}
                    <Pressable onPress={() => void act(() => changeSessionState(session, "finish"))} style={ui.btnPrimary}><Text style={ui.btnPrimaryText}>Finish</Text></Pressable>
                  </View>
                </View>
              );
            }) : <Text style={ui.subcopy}>No active sessions.</Text>}
          </View>
        </View>

        <View style={ui.panel}>
          <Text style={ui.h2}>Recent completed sessions</Text>
          <View style={{ marginTop: 10, gap: 8 }}>
            {recent.length ? recent.map((s) => (
              <View key={s.id} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{tasks.find((t) => t.id === s.taskId)?.title ?? "Deleted task"}</Text>
                  <Text style={styles.rowSub}>{new Date(s.startedAt).toLocaleString()}</Text>
                </View>
                <Text style={styles.startText}>{Math.round(s.elapsedSeconds / 60)} min</Text>
              </View>
            )) : <Text style={ui.subcopy}>Completed sessions will appear here.</Text>}
          </View>
        </View>

        <View style={ui.panel}>
          <Text style={ui.h2}>Long-term progress</Text>
          <View style={{ marginTop: 10, gap: 10 }}>
            {goals.map((goal) => {
              const linkedProjects = projects.filter((p) => p.goalId === goal.id);
              const linkedTasks = tasks.filter((t) => t.goalId === goal.id || linkedProjects.some((p) => p.id === t.projectId));
              const pct = linkedTasks.length ? Math.round((linkedTasks.filter((t) => t.status === "completed").length / linkedTasks.length) * 100) : goal.progressPercent;
              return (
                <View key={goal.id} style={{ gap: 6 }}>
                  <Text style={styles.rowTitle}>{goal.title}</Text>
                  <ProgressBar value={pct} tone="green" />
                  <Text style={styles.rowSub}>{pct}% · {linkedProjects.length} projects · {linkedTasks.length} tasks</Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#222f41" },
  rowTitle: { color: colors.text, fontSize: 13, fontWeight: "600" },
  rowSub: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  startText: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  sessionBox: { padding: 10, borderRadius: 9, backgroundColor: colors.panelElevated, gap: 4 },
  btnRow: { flexDirection: "row", gap: 8, marginTop: 8 },
});

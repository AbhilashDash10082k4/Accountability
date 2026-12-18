import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusOS } from "@/features/focusos/context/FocusOSContext";
import { WorkspaceTopBar, PageIntro, EmptyState } from "@/features/focusos/components/DesktopPrimitives";
import { colors, formatDuration, formatMinutes, prettyDate, priorityColor, todayLocal, ui } from "@/features/focusos/theme";

const keyOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const shiftMonth = (date: Date, amount: number) => new Date(date.getFullYear(), date.getMonth() + amount, 1);

export default function CalendarAnalytics() {
  const { tasks, sessions, projects, loading, error, refresh, openEditTask } = useFocusOS();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(todayLocal());

  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(month);

  const cells = useMemo(() => {
    const offset = (month.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const values: (number | null)[] = [
      ...Array.from({ length: offset }, () => null),
      ...Array.from({ length: count }, (_, i) => i + 1),
    ];
    while (values.length % 7) values.push(null);
    return values;
  }, [month]);

  const summaryFor = (key: string) => {
    const scheduled = tasks.filter((t) => t.scheduledDate === key).length;
    const completed = tasks.filter((t) => t.status === "completed" && t.completedAt && t.completedAt.slice(0, 10) === key).length;
    const due = tasks.filter((t) => t.dueDate === key).length;
    const daySessions = sessions.filter((s) => (s.sessionDay || s.startedAt.slice(0, 10)) === key);
    return { scheduled, completed, due, sessionCount: daySessions.length };
  };

  const selectedSessions = useMemo(
    () => sessions.filter((s) => (s.sessionDay || s.startedAt.slice(0, 10)) === selected),
    [sessions, selected],
  );
  const completedOnDay = useMemo(
    () => tasks.filter((t) => t.status === "completed" && t.completedAt && t.completedAt.slice(0, 10) === selected),
    [tasks, selected],
  );
  const dayTasks = useMemo(() => {
    const sessionTaskIds = new Set(selectedSessions.map((s) => s.taskId));
    const completedIds = new Set(completedOnDay.map((t) => t.id));
    return tasks.filter(
      (t) => t.scheduledDate === selected || t.dueDate === selected || sessionTaskIds.has(t.id) || completedIds.has(t.id),
    );
  }, [tasks, selected, selectedSessions, completedOnDay]);

  const scheduledCount = tasks.filter((t) => t.scheduledDate === selected).length;
  const openScheduled = tasks.filter((t) => t.scheduledDate === selected && t.status !== "completed").length;
  const plannedMinutes = tasks.filter((t) => t.scheduledDate === selected).reduce((s, t) => s + t.plannedMinutes, 0);
  const dueCount = tasks.filter((t) => t.dueDate === selected).length;
  const recordedSeconds = selectedSessions.reduce((s, item) => s + item.elapsedSeconds, 0);

  const goToday = () => {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(todayLocal());
  };

  const goToMonth = (delta: number) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(keyOf(next));
  };

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="calendar" title="Calendar & analytics" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="TIME AND PROGRESS"
          title="Calendar & daily analytics"
          subtitle="Review scheduled work, deadlines and time recorded in task sessions."
          action="Refresh"
          onAction={() => void refresh()}
        />

        {error ? <Text style={{ color: colors.redText, fontSize: 12 }}>{error}</Text> : null}

        <View style={ui.panel}>
          <View style={styles.toolbar}>
            <View>
              <Text style={ui.eyebrow}>MONTH VIEW</Text>
              <Text style={ui.h2}>{monthLabel}</Text>
            </View>
            <View style={styles.navRow}>
              <Pressable onPress={() => goToMonth(-1)} style={ui.iconBtn}><Ionicons name="chevron-back" size={16} color={colors.textSecondary} /></Pressable>
              <Pressable onPress={goToday} style={ui.btnSecondary}><Text style={ui.btnSecondaryText}>Today</Text></Pressable>
              <Pressable onPress={() => goToMonth(1)} style={ui.iconBtn}><Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /></Pressable>
            </View>
          </View>

          <View style={styles.weekRow}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <Text key={d} style={styles.weekLabel}>{d}</Text>
            ))}
          </View>

          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={styles.gridRow}>
              {cells.slice(r * 7, r * 7 + 7).map((dayNum, c) => {
                if (dayNum === null) return <View key={`empty-${r}-${c}`} style={styles.cellEmpty} />;
                const key = keyOf(new Date(month.getFullYear(), month.getMonth(), dayNum));
                const sum = summaryFor(key);
                const isSelected = key === selected;
                const isToday = key === todayLocal();
                return (
                  <Pressable
                    key={key}
                    onPress={() => setSelected(key)}
                    style={[styles.cell, isSelected && styles.cellSelected]}
                  >
                    <Text style={[styles.dayNum, isToday && styles.dayToday]}>{dayNum}</Text>
                    <View style={styles.dotsRow}>
                      {sum.scheduled > 0 ? <View style={[styles.indDot, { backgroundColor: "#6da6ef" }]} /> : null}
                      {sum.completed > 0 ? <View style={[styles.indDot, { backgroundColor: "#83c9a9" }]} /> : null}
                      {sum.due > 0 ? <View style={[styles.indDot, { backgroundColor: "#dca65e" }]} /> : null}
                      {sum.sessionCount > 0 ? <View style={[styles.indDot, { backgroundColor: "#65c997" }]} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <View style={styles.legend}>
            {[["#6da6ef", "Scheduled"], ["#83c9a9", "Completed"], ["#dca65e", "Deadline"], ["#65c997", "Recorded session"]].map(([c, l]) => (
              <View key={l} style={styles.legendItem}>
                <View style={[styles.legendSq, { backgroundColor: c }]} />
                <Text style={styles.legendText}>{l}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={ui.panel}>
          <View style={styles.dayHead}>
            <View>
              <Text style={ui.eyebrow}>SELECTED DAY</Text>
              <Text style={ui.h2}>{prettyDate(selected)}</Text>
            </View>
            <Ionicons name="flag-outline" size={16} color={colors.textMuted} />
          </View>

          <View style={styles.dayStatGrid}>
            <View style={styles.dayStat}><Text style={styles.dayStatLabel}>Scheduled</Text><Text style={styles.dayStatVal}>{scheduledCount}</Text><Text style={styles.dayStatSub}>{formatMinutes(plannedMinutes)} planned</Text></View>
            <View style={styles.dayStat}><Text style={styles.dayStatLabel}>Completed on day</Text><Text style={styles.dayStatVal}>{completedOnDay.length}</Text><Text style={styles.dayStatSub}>{openScheduled} open scheduled</Text></View>
            <View style={styles.dayStat}><Text style={styles.dayStatLabel}>Recorded time</Text><Text style={styles.dayStatVal}>{formatDuration(recordedSeconds)}</Text><Text style={styles.dayStatSub}>{selectedSessions.length} sessions</Text></View>
            <View style={styles.dayStat}><Text style={styles.dayStatLabel}>Deadlines</Text><Text style={styles.dayStatVal}>{dueCount}</Text><Text style={styles.dayStatSub}>Tasks due this day</Text></View>
          </View>

          <View style={styles.listHead}>
            <Text style={styles.listHeadTitle}>Tasks and sessions</Text>
            <Text style={styles.listHeadCount}>{dayTasks.length} records</Text>
          </View>

          {loading ? (
            <Text style={ui.subcopy}>Loading day summary…</Text>
          ) : dayTasks.length ? (
            dayTasks.map((task) => {
              const projTitle = projects.find((p) => p.id === task.projectId)?.name;
              const tSessions = selectedSessions.filter((s) => s.taskId === task.id);
              const tSeconds = tSessions.reduce((sum, s) => sum + s.elapsedSeconds, 0);
              return (
                <Pressable key={task.id} onPress={() => openEditTask(task)} style={styles.taskRow}>
                  <View style={[styles.prioDot, { backgroundColor: priorityColor(task.priority) }]} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.taskTitle} numberOfLines={1}>{task.title}</Text>
                    <Text style={styles.taskSub}>
                      {projTitle || (task.dueDate === selected ? "Deadline" : "Task")} · {task.status.replace("_", " ")}
                    </Text>
                  </View>
                  <Text style={styles.taskTime}>
                    {tSessions.length ? formatDuration(tSeconds) : task.plannedMinutes ? formatMinutes(task.plannedMinutes) : "—"}
                  </Text>
                </Pressable>
              );
            })
          ) : (
            <EmptyState title="No records on this date" text="No scheduled tasks, deadlines or recorded sessions on this date." />
          )}

          <Text style={styles.footnote}>
            Recorded time is calculated from task sessions and attributed to the local date on which each session started.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  navRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  weekRow: { flexDirection: "row", marginBottom: 6 },
  weekLabel: { flex: 1, textAlign: "center", color: "#8292a7", fontSize: 10, fontWeight: "700" },
  gridRow: { flexDirection: "row", gap: 4, marginBottom: 4 },
  cellEmpty: { flex: 1, aspectRatio: 1 },
  cell: { flex: 1, aspectRatio: 1, borderWidth: 1, borderColor: "#243449", borderRadius: 7, backgroundColor: "#101a27", padding: 5, justifyContent: "space-between" },
  cellSelected: { borderColor: "#6a9ce0", backgroundColor: "#1a2c43" },
  dayNum: { color: "#dce5f1", fontSize: 11, fontWeight: "700" },
  dayToday: { color: "#9fc4ff" },
  dotsRow: { flexDirection: "row", flexWrap: "wrap", gap: 3 },
  indDot: { width: 5, height: 5, borderRadius: 3 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#222f41" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendSq: { width: 7, height: 7, borderRadius: 2 },
  legendText: { color: "#8292a7", fontSize: 10 },
  dayHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  dayStatGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dayStat: { width: "48%", padding: 11, borderRadius: 9, backgroundColor: colors.panelElevated, borderWidth: 1, borderColor: "#2a3a50" },
  dayStatLabel: { color: "#8fa0b6", fontSize: 10 },
  dayStatVal: { color: colors.text, fontSize: 17, fontWeight: "700", marginTop: 5, fontVariant: ["tabular-nums"] },
  dayStatSub: { color: "#7e8ea4", fontSize: 10, marginTop: 3 },
  listHead: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "#26354a" },
  listHeadTitle: { color: colors.text, fontSize: 12, fontWeight: "700" },
  listHeadCount: { color: "#8292a7", fontSize: 11 },
  taskRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#243246" },
  prioDot: { width: 7, height: 7, borderRadius: 4 },
  taskTitle: { color: "#dbe5f2", fontSize: 12, fontWeight: "600" },
  taskSub: { color: "#8292a7", fontSize: 10, marginTop: 2 },
  taskTime: { color: "#b7c9df", fontSize: 11, fontVariant: ["tabular-nums"] },
  footnote: { color: "#72849b", fontSize: 10, lineHeight: 15, marginTop: 12 },
});

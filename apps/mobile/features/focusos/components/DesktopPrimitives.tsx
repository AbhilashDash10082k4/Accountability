import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { FocusTask, FocusTaskSession } from "@repo/types";
import { colors, formatDuration, formatMinutes, pillColors, prettyDate, priorityColor, ui, type PillTone } from "../theme";
import { useFocusOS } from "../context/FocusOSContext";

export type FocusRouteKey = "overview" | "goals" | "projects" | "tasks" | "planner" | "calendar" | "app-blocking";

const NAV_ITEMS: { key: FocusRouteKey; label: string; route: "/(tabs)" | "/(tabs)/goals" | "/(tabs)/projects" | "/(tabs)/tasks" | "/(tabs)/planner" | "/(tabs)/calendar" | "/(tabs)/app-blocking" }[] = [
  { key: "overview", label: "Overview", route: "/(tabs)" },
  { key: "goals", label: "Goals", route: "/(tabs)/goals" },
  { key: "projects", label: "Projects", route: "/(tabs)/projects" },
  { key: "tasks", label: "Tasks", route: "/(tabs)/tasks" },
  { key: "planner", label: "Planner", route: "/(tabs)/planner" },
  { key: "calendar", label: "Calendar", route: "/(tabs)/calendar" },
  { key: "app-blocking", label: "Blocking", route: "/(tabs)/app-blocking" },
];

export function WorkspaceTopBar({ active, title }: { active: FocusRouteKey; title: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refresh, syncConfig, syncing, setSyncModalOpen, notice, setNotice } = useFocusOS();
  const todayText = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" }).format(new Date());

  return (
    <View style={[styles.topWrap, { paddingTop: Math.max(insets.top, 8) }]}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Text style={styles.brandLetter}>F</Text></View>
          <View>
            <Text style={ui.eyebrow}>YOUR WORKSPACE</Text>
            <Text style={styles.topTitle}>{title}</Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <Text style={styles.topDate}>{todayText}</Text>
          <Pressable onPress={() => setSyncModalOpen(true)} style={[ui.iconBtn, styles.syncBtn]}>
            <Ionicons name={syncing ? "sync" : "cloud-outline"} size={14} color={syncConfig?.pendingOps ? colors.amberText : colors.accentLight} />
            <Text style={styles.syncCount}>{syncConfig?.pendingOps ?? 0}</Text>
          </Pressable>
          <Pressable onPress={() => void refresh()} style={ui.iconBtn}>
            <Ionicons name="refresh" size={15} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navStrip}>
        {NAV_ITEMS.map((item) => {
          const isCurrent = item.key === active;
          return (
            <Pressable
              key={item.key}
              onPress={() => { if (!isCurrent) router.push(item.route); }}
              style={[styles.navChip, isCurrent && styles.navChipActive]}
            >
              <Text style={[styles.navChipText, isCurrent && styles.navChipTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {notice ? (
        <View style={[styles.notice, notice.kind === "error" ? styles.noticeError : styles.noticeSuccess]}>
          <Text style={[styles.noticeText, { color: notice.kind === "error" ? "#ffb0b0" : "#9be0bc" }]}>{notice.message}</Text>
          <Pressable onPress={() => setNotice(null)} hitSlop={8}>
            <Ionicons name="close" size={14} color={notice.kind === "error" ? "#ffb0b0" : "#9be0bc"} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function PageIntro({
  eyebrow,
  title,
  subtitle,
  action,
  onAction,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.pageIntro}>
      <View style={{ flex: 1 }}>
        <Text style={ui.eyebrow}>{eyebrow}</Text>
        <Text style={styles.introTitle}>{title}</Text>
        <Text style={ui.subcopy}>{subtitle}</Text>
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} style={ui.btnPrimary}>
          <Ionicons name="add" size={15} color="#ffffff" />
          <Text style={ui.btnPrimaryText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Pill({ label, tone = "muted" }: { label: string; tone?: PillTone }) {
  const { bg, fg } = pillColors(tone);
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, tone = "blue" }: { value: number; tone?: "blue" | "green" | "amber" }) {
  const bounded = Math.max(0, Math.min(100, value));
  const fill = tone === "green" ? "#3cc18a" : tone === "amber" ? "#e5ad5f" : colors.accent;
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${bounded}%`, backgroundColor: fill }]} />
    </View>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statTop}>
        <Text style={styles.statLabel}>{label}</Text>
        <View style={styles.statIcon}><Ionicons name={icon} size={14} color={colors.accentLight} /></View>
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statHint}>{hint}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  text,
  action,
  onPress,
}: {
  title: string;
  text: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptySymbol}><Ionicons name="ellipse-outline" size={18} color={colors.accentLight} /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
      {action && onPress ? (
        <Pressable onPress={onPress} style={[ui.btnSecondary, { marginTop: 10 }]}>
          <Ionicons name="add" size={14} color="#c4d0e0" />
          <Text style={ui.btnSecondaryText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function TaskRowCard({
  task,
  projectTitle,
  goalTitle,
  sessionActive,
  onEdit,
  onComplete,
  onStart,
  onDelete,
}: {
  task: FocusTask;
  projectTitle?: string | null;
  goalTitle?: string | null;
  sessionActive: boolean;
  onEdit: () => void;
  onComplete: () => void;
  onStart: () => void;
  onDelete: () => void;
}) {
  const pTone: PillTone = task.priority === "P0" ? "red" : task.priority === "P1" ? "amber" : "muted";
  const sTone: PillTone = task.status === "completed" ? "green" : task.status === "blocked" ? "amber" : task.status === "in_progress" ? "blue" : "muted";
  const sLabel = task.status === "in_progress" ? "In progress" : task.status === "todo" ? "To do" : task.status === "blocked" ? "Blocked" : "Completed";

  return (
    <View style={styles.taskCard}>
      <View style={styles.taskTop}>
        <View style={[styles.dot, { backgroundColor: priorityColor(task.priority) }]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.taskTitleRow}>
            <Text style={styles.taskTitle} numberOfLines={2}>{task.title}</Text>
            <Pill label={task.priority} tone={pTone} />
            <Pill label={sLabel} tone={sTone} />
          </View>
          <Text style={styles.taskDesc} numberOfLines={2}>
            {task.description || task.completionCriteria || "No additional details"}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaText}>{task.category}</Text>
            {projectTitle ? <Text style={styles.metaText}>· {projectTitle}</Text> : null}
            {goalTitle ? <Text style={styles.metaText}>· {goalTitle}</Text> : null}
            {task.dueDate ? <Text style={styles.metaText}>· Due {prettyDate(task.dueDate)}</Text> : null}
            {task.scheduledDate && task.scheduledStart ? (
              <Text style={styles.metaText}>· {task.scheduledDate} {task.scheduledStart}</Text>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.taskBottom}>
        <Text style={styles.taskEffort}>
          {formatMinutes(task.plannedMinutes || task.estimatedMinutes)} ({task.plannedMinutes ? "planned" : "estimated"})
        </Text>
        <View style={styles.actionRow}>
          <Pressable onPress={onEdit} style={ui.iconBtnSmall}>
            <Ionicons name="settings-outline" size={14} color={colors.textSecondary} />
          </Pressable>
          <Pressable onPress={onComplete} style={ui.iconBtnSmall}>
            <Ionicons name={task.status === "completed" ? "arrow-undo-outline" : "checkmark-circle-outline"} size={15} color={task.status === "completed" ? colors.amberText : colors.successText} />
          </Pressable>
          {task.status !== "completed" ? (
            <Pressable onPress={onStart} disabled={sessionActive} style={[ui.iconBtnSmall, { borderColor: "#314a68", opacity: sessionActive ? 0.35 : 1 }]}>
              <Ionicons name="play" size={13} color="#87b9ff" />
            </Pressable>
          ) : null}
          <Pressable onPress={onDelete} style={ui.iconBtnSmall}>
            <Ionicons name="trash-outline" size={14} color="#ff9a9a" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function SessionDock({
  session,
  taskTitle,
  elapsed,
  onPause,
  onResume,
  onFinish,
}: {
  session: FocusTaskSession;
  taskTitle: string;
  elapsed: number;
  onPause: () => void;
  onResume: () => void;
  onFinish: () => void;
}) {
  return (
    <View style={styles.dock}>
      <View style={styles.dockPulse}><View style={styles.dockDot} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.dockLabel}>{session.status === "paused" ? "SESSION PAUSED" : "FOCUS SESSION"}</Text>
        <Text style={styles.dockTitle} numberOfLines={1}>{taskTitle}</Text>
      </View>
      <Text style={styles.dockTimer}>{formatDuration(elapsed)}</Text>
      {session.status === "active" ? (
        <Pressable onPress={onPause} style={styles.dockBtn}><Ionicons name="pause" size={13} color="#c1efd3" /><Text style={styles.dockBtnText}>Pause</Text></Pressable>
      ) : (
        <Pressable onPress={onResume} style={styles.dockBtn}><Ionicons name="play" size={13} color="#c1efd3" /><Text style={styles.dockBtnText}>Resume</Text></Pressable>
      )}
      <Pressable onPress={onFinish} style={styles.dockFinish}><Ionicons name="checkmark" size={16} color="#c1efd3" /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topWrap: { backgroundColor: colors.sidebar, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle, paddingHorizontal: 14, paddingBottom: 10 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  brandMark: { width: 32, height: 32, borderRadius: 9, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  brandLetter: { color: "#fff", fontSize: 16, fontWeight: "800" },
  topTitle: { color: colors.text, fontSize: 18, fontWeight: "700", letterSpacing: -0.4 },
  topActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  topDate: { color: "#8795a8", fontSize: 11 },
  syncBtn: { width: "auto", paddingHorizontal: 9, flexDirection: "row", gap: 4 },
  syncCount: { color: colors.textSecondary, fontSize: 11, fontWeight: "600" },
  navStrip: { gap: 6, paddingTop: 10 },
  navChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, backgroundColor: "#111a27", borderWidth: 1, borderColor: colors.borderSubtle },
  navChipActive: { backgroundColor: "#1b2b43", borderColor: "#5485c6" },
  navChipText: { color: colors.textSecondary, fontSize: 11, fontWeight: "600" },
  navChipTextActive: { color: "#d9e7ff" },
  notice: { marginTop: 8, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  noticeSuccess: { backgroundColor: "#15352a", borderColor: "#27583f" },
  noticeError: { backgroundColor: "#3b2226", borderColor: "#6c3d43" },
  noticeText: { flex: 1, fontSize: 11 },
  pageIntro: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
  introTitle: { color: colors.text, fontSize: 18, fontWeight: "700", marginTop: 4, letterSpacing: -0.3 },
  pill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  pillText: { fontSize: 9, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4 },
  progressTrack: { height: 5, borderRadius: 10, backgroundColor: "#253244", overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 10 },
  statCard: { flex: 1, minWidth: "46%", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 13 },
  statTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statLabel: { color: "#78899e", fontSize: 9, fontWeight: "700", letterSpacing: 0.9 },
  statIcon: { width: 26, height: 26, borderRadius: 7, backgroundColor: "#192a40", alignItems: "center", justifyContent: "center" },
  statValue: { color: "#e2eaf6", fontSize: 22, fontWeight: "700", marginTop: 8 },
  statHint: { color: "#8794a6", fontSize: 10, marginTop: 2 },
  emptyBox: { alignItems: "center", justifyContent: "center", paddingVertical: 22, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, backgroundColor: "#0e1622" },
  emptySymbol: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#1b2a3d", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  emptyTitle: { color: colors.text, fontSize: 12, fontWeight: "700" },
  emptyText: { color: "#8190a5", fontSize: 11, textAlign: "center", marginTop: 4, lineHeight: 16 },
  taskCard: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border, borderRadius: 11, padding: 13, gap: 10 },
  taskTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  taskTitleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  taskTitle: { color: colors.text, fontSize: 13, fontWeight: "600", flexShrink: 1 },
  taskDesc: { color: "#8291a5", fontSize: 11, marginTop: 4 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  metaText: { color: "#77879c", fontSize: 10 },
  taskBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#1e2938", paddingTop: 9 },
  taskEffort: { color: colors.textSecondary, fontSize: 11, fontWeight: "600" },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dock: { marginHorizontal: 12, marginBottom: 8, backgroundColor: "#12251f", borderWidth: 1, borderColor: "#326048", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 10 },
  dockPulse: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#1d513a", alignItems: "center", justifyContent: "center" },
  dockDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  dockLabel: { fontSize: 8, fontWeight: "700", letterSpacing: 1, color: "#84b79b" },
  dockTitle: { fontSize: 12, fontWeight: "600", color: colors.text, marginTop: 2 },
  dockTimer: { fontSize: 15, fontWeight: "700", color: "#98e4ba", fontVariant: ["tabular-nums"] },
  dockBtn: { height: 30, paddingHorizontal: 9, borderRadius: 7, borderWidth: 1, borderColor: "#3b644f", backgroundColor: "#193a2b", flexDirection: "row", alignItems: "center", gap: 4 },
  dockBtnText: { color: "#c1efd3", fontSize: 11, fontWeight: "600" },
  dockFinish: { width: 30, height: 30, borderRadius: 7, borderWidth: 1, borderColor: "#3b644f", backgroundColor: "#2b563e", alignItems: "center", justifyContent: "center" },
});

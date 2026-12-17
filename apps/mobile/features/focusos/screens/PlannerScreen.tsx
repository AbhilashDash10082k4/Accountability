import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { DailyScheduleSettings, PlanHorizon } from "@repo/types";
import { useFocusOS } from "../context/FocusOSContext";
import { colors, formatMinutes, todayLocal, ui } from "../theme";
import { EmptyState, PageIntro, Pill, WorkspaceTopBar } from "../components/DesktopPrimitives";
import { HorizonPlannerView } from "../components/HorizonPlannerView";

export default function PlannerScreen() {
  const {
    tasks,
    scheduleSettings,
    loading,
    saveScheduleSettings,
    generateDailyPlan,
    openNewTask,
    openEditTask,
    setNotice,
  } = useFocusOS();

  const [horizon, setHorizon] = useState<"day" | PlanHorizon>("day");
  const [day, setDay] = useState(todayLocal());
  const [draft, setDraft] = useState<DailyScheduleSettings>(scheduleSettings);
  const [targetText, setTargetText] = useState(String(scheduleSettings.dailyTargetMinutes));
  const [breakText, setBreakText] = useState(String(scheduleSettings.breakMinutes));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(scheduleSettings);
    setTargetText(String(scheduleSettings.dailyTargetMinutes));
    setBreakText(String(scheduleSettings.breakMinutes));
  }, [scheduleSettings]);

  const scheduled = useMemo(
    () => tasks.filter((t) => t.scheduledDate === day).sort((a, b) => (a.scheduledStart ?? "").localeCompare(b.scheduledStart ?? "")),
    [tasks, day],
  );
  const planned = useMemo(() => scheduled.reduce((sum, t) => sum + t.plannedMinutes, 0), [scheduled]);

  const shiftDay = (delta: number) => {
    const d = new Date(`${day}T00:00:00`);
    d.setDate(d.getDate() + delta);
    setDay(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  };

  const handleSavePrefs = async () => {
    setBusy(true);
    try {
      await saveScheduleSettings({
        ...draft,
        dailyTargetMinutes: Number(targetText) || 360,
        breakMinutes: Number(breakText) || 0,
      });
      setNotice({ kind: "success", message: "Planning preferences saved." });
    } catch (e) {
      Alert.alert("Invalid preferences", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = async () => {
    setBusy(true);
    try {
      await generateDailyPlan(day);
      setNotice({ kind: "success", message: "Automatic plan generated." });
    } catch (e) {
      Alert.alert("Cannot generate plan", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={ui.screen}>
        <WorkspaceTopBar active="planner" title="Planner" />
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </View>
    );
  }

  return (
    <View style={ui.screen}>
      <WorkspaceTopBar active="planner" title="Planner" />
      <ScrollView contentContainerStyle={ui.scrollContent} showsVerticalScrollIndicator={false}>
        <PageIntro
          eyebrow="PLANNING HORIZONS"
          title="Plan from today to long-term outcomes."
          subtitle="Daily time blocks handle execution; weekly, monthly, yearly and long-term lists organize larger horizons."
          action="Add task"
          onAction={() => openNewTask(null)}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizonTabs}>
          {([["day", "Daily"], ["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"], ["long_term", "Long-term"]] as const).map(([id, label]) => (
            <Pressable key={id} onPress={() => setHorizon(id)} style={[styles.hTab, horizon === id && styles.hTabActive]}>
              <Text style={[styles.hTabText, horizon === id && styles.hTabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {horizon !== "day" ? (
          <HorizonPlannerView horizon={horizon} />
        ) : (
          <>
            <View style={ui.panel}>
              <View style={styles.panelHead}>
                <View><Text style={ui.eyebrow}>PLANNING PREFERENCES</Text><Text style={ui.h2}>Scheduling mode</Text></View>
                <Ionicons name="settings-outline" size={16} color={colors.textMuted} />
              </View>

              <View style={styles.modeRow}>
                <Pressable onPress={() => setDraft({ ...draft, mode: "manual" })} style={[styles.modeCard, draft.mode === "manual" && styles.modeChosen]}>
                  <View style={styles.modeIcon}><Ionicons name="time-outline" size={16} color="#8db9f2" /></View>
                  <Text style={styles.modeTitle}>Manual</Text>
                  <Text style={styles.modeSub}>Set duration and optional time block per task.</Text>
                  {draft.mode === "manual" ? <Ionicons name="checkmark-circle" size={16} color="#80b5ff" style={styles.modeCheck} /> : null}
                </Pressable>
                <Pressable onPress={() => setDraft({ ...draft, mode: "automatic" })} style={[styles.modeCard, draft.mode === "automatic" && styles.modeChosen]}>
                  <View style={styles.modeIcon}><Ionicons name="sparkles-outline" size={16} color="#8db9f2" /></View>
                  <Text style={styles.modeTitle}>Automatic</Text>
                  <Text style={styles.modeSub}>Allocate by priority, due date and available time.</Text>
                  {draft.mode === "automatic" ? <Ionicons name="checkmark-circle" size={16} color="#80b5ff" style={styles.modeCheck} /> : null}
                </Pressable>
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}><Text style={ui.label}>Day starts</Text><TextInput value={draft.dayStart} onChangeText={(v) => setDraft({ ...draft, dayStart: v })} placeholder="09:00" placeholderTextColor="#64748b" style={ui.input} /></View>
                <View style={{ flex: 1 }}><Text style={ui.label}>Day ends</Text><TextInput value={draft.dayEnd} onChangeText={(v) => setDraft({ ...draft, dayEnd: v })} placeholder="18:00" placeholderTextColor="#64748b" style={ui.input} /></View>
              </View>
              <View style={[styles.row2, { marginTop: 10 }]}>
                <View style={{ flex: 1 }}><Text style={ui.label}>Daily target (min)</Text><TextInput value={targetText} onChangeText={setTargetText} keyboardType="number-pad" style={ui.input} /></View>
                <View style={{ flex: 1 }}><Text style={ui.label}>Break between (min)</Text><TextInput value={breakText} onChangeText={setBreakText} keyboardType="number-pad" style={ui.input} /></View>
              </View>
              <Pressable disabled={busy} onPress={() => void handleSavePrefs()} style={[ui.btnPrimary, { marginTop: 12 }, busy && { opacity: 0.6 }]}>
                <Ionicons name="checkmark" size={14} color="#fff" /><Text style={ui.btnPrimaryText}>Save preferences</Text>
              </Pressable>
            </View>

            <View style={ui.panel}>
              <View style={styles.panelHead}>
                <View><Text style={ui.eyebrow}>DAY PLAN</Text><Text style={ui.h2}>Scheduled tasks</Text></View>
                <View style={styles.dayNav}>
                  <Pressable onPress={() => shiftDay(-1)} style={ui.iconBtnSmall}><Ionicons name="chevron-back" size={15} color={colors.textSecondary} /></Pressable>
                  <Pressable onPress={() => setDay(todayLocal())} style={styles.datePill}><Text style={styles.datePillText}>{day}</Text></Pressable>
                  <Pressable onPress={() => shiftDay(1)} style={ui.iconBtnSmall}><Ionicons name="chevron-forward" size={15} color={colors.textSecondary} /></Pressable>
                </View>
              </View>

              <View style={styles.summaryRow}>
                <View style={styles.summaryBox}><Text style={styles.summaryLabel}>Planned duration</Text><Text style={styles.summaryVal}>{formatMinutes(planned)}</Text></View>
                <View style={styles.summaryBox}><Text style={styles.summaryLabel}>Tasks in plan</Text><Text style={styles.summaryVal}>{scheduled.length}</Text></View>
              </View>

              {draft.mode === "automatic" ? (
                <Pressable disabled={busy} onPress={() => void handleGenerate()} style={[ui.btnPrimary, { marginBottom: 12 }]}>
                  <Ionicons name="sparkles-outline" size={14} color="#fff" /><Text style={ui.btnPrimaryText}>Generate automatic plan</Text>
                </Pressable>
              ) : (
                <View style={styles.inlineHint}>
                  <Ionicons name="time-outline" size={15} color="#9bb0ca" />
                  <Text style={styles.hintText}>Manual mode: tap a task to set its date, start time and duration.</Text>
                </View>
              )}

              {scheduled.length ? scheduled.map((task) => (
                <Pressable key={task.id} onPress={() => openEditTask(task)} style={styles.scheduleRow}>
                  <View style={styles.timeCol}>
                    <Text style={styles.timeStart}>{task.scheduledStart || "Flexible"}</Text>
                    <Text style={styles.timeEnd}>{task.scheduledEnd || formatMinutes(task.plannedMinutes)}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.schedTitle} numberOfLines={1}>{task.title}</Text>
                    <Text style={styles.schedMeta}>{task.category} · {task.priority}</Text>
                  </View>
                  {task.isLocked ? <Pill label="Locked" tone="blue" /> : null}
                  <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                </Pressable>
              )) : (
                <EmptyState title="Nothing scheduled for this day" text="Add a task with a manual time block or generate an automatic plan." action="Create a task" onPress={() => openNewTask(null)} />
              )}
            </View>

            <View style={styles.footnote}>
              <Ionicons name="flag-outline" size={13} color="#8292a7" />
              <Text style={styles.footnoteText}>Automatic scheduling is deterministic: P0 → P1 → P2 → P3, earliest due date, then creation order. Locked blocks are preserved first.</Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  horizonTabs: { gap: 4, padding: 4, backgroundColor: "#0f1825", borderWidth: 1, borderColor: "#26364a", borderRadius: 9 },
  hTab: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6 },
  hTabActive: { backgroundColor: "#263b57" },
  hTabText: { color: "#8292a8", fontSize: 11, fontWeight: "600" },
  hTabTextActive: { color: "#e2edfc" },
  panelHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  modeCard: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: "#29374a", backgroundColor: "#121e2d", gap: 6 },
  modeChosen: { borderColor: "#5485c6", backgroundColor: "#172b43" },
  modeIcon: { width: 28, height: 28, borderRadius: 7, backgroundColor: "#20344d", alignItems: "center", justifyContent: "center" },
  modeTitle: { color: "#dce5f1", fontSize: 12, fontWeight: "700" },
  modeSub: { color: "#8f9fb4", fontSize: 10, lineHeight: 14 },
  modeCheck: { position: "absolute", top: 10, right: 10 },
  row2: { flexDirection: "row", gap: 10 },
  dayNav: { flexDirection: "row", alignItems: "center", gap: 5 },
  datePill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7, borderWidth: 1, borderColor: "#2a394d", backgroundColor: "#0d1622" },
  datePillText: { color: "#e8edf5", fontSize: 11, fontWeight: "600" },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  summaryBox: { flex: 1, padding: 11, borderRadius: 9, backgroundColor: colors.panelElevated, borderWidth: 1, borderColor: "#26374d" },
  summaryLabel: { color: "#8292a7", fontSize: 10 },
  summaryVal: { color: colors.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  inlineHint: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#1b2a3c", borderWidth: 1, borderColor: "#2b415d", padding: 10, borderRadius: 8, marginBottom: 12 },
  hintText: { flex: 1, color: "#9bb0ca", fontSize: 11, lineHeight: 16 },
  scheduleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: "#243246" },
  timeCol: { width: 62 },
  timeStart: { color: "#9bbbe7", fontSize: 11, fontWeight: "700" },
  timeEnd: { color: "#7e8da1", fontSize: 10, marginTop: 2 },
  schedTitle: { color: "#d9e3f1", fontSize: 12, fontWeight: "600" },
  schedMeta: { color: "#7f8fa5", fontSize: 10, marginTop: 2 },
  footnote: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 4 },
  footnoteText: { flex: 1, color: "#8292a7", fontSize: 10, lineHeight: 15 },
});

import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { randomUUID } from "expo-crypto";
import { supabase } from "@/lib/supabase";
import { createFocusOSLocalRepositories, getFocusOSDeviceId } from "@/lib/focusos-repositories";
import { getMobileSyncConfig, runMobileSync, setMobileSyncConfig, type MobileSyncConfig } from "@/lib/focusos-sync";
import { allocateTimeBlocks } from "@repo/scheduling";
import type {
  DailyScheduleSettings,
  FocusGoal,
  FocusPriority,
  FocusProject,
  FocusScheduleSettingsRecord,
  FocusTask,
  FocusTaskSession,
  PlanHorizon,
  PlannerEntry,
  SyncMetadata,
} from "@repo/types";
import { todayLocal } from "../theme";

function makeSync(deviceId: string): SyncMetadata {
  return { serverVersion: 0, localRevision: 0, updatedAt: new Date().toISOString(), deletedAt: null, deviceId };
}

function elapsedSince(lastResumedAt: string | null): number {
  return lastResumedAt ? Math.max(0, Math.floor((Date.now() - new Date(lastResumedAt).getTime()) / 1000)) : 0;
}

function parseClockMinutes(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

function formatClockMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const DEFAULT_SCHEDULE_SETTINGS: DailyScheduleSettings = {
  mode: "manual",
  dayStart: "09:00",
  dayEnd: "18:00",
  dailyTargetMinutes: 360,
  breakMinutes: 10,
};

export interface GoalSaveInput {
  id?: string;
  title: string;
  description: string | null;
  category: string;
  status: FocusGoal["status"];
  targetDate: string | null;
  progressMode: "manual" | "tasks";
  progressPercent: number;
}

export interface ProjectSaveInput {
  id?: string;
  goalId: string | null;
  name: string;
  description: string | null;
  status: FocusProject["status"];
  targetDate: string | null;
}

export interface TaskSaveInput {
  id?: string;
  projectId: string | null;
  goalId: string | null;
  title: string;
  description: string | null;
  category: string;
  priority: FocusPriority;
  estimatedMinutes: number;
  plannedMinutes: number;
  dueDate: string | null;
  completionCriteria: string | null;
  status: FocusTask["status"];
  scheduledDate: string | null;
  scheduledStart: string | null;
  isLocked: boolean;
}

export interface PlannerEntrySaveInput {
  id?: string;
  taskId: string;
  horizon: PlanHorizon;
  periodStart: string;
  periodEnd: string | null;
  note: string | null;
}

export function useFocusOSData() {
  const [goals, setGoals] = useState<FocusGoal[]>([]);
  const [projects, setProjects] = useState<FocusProject[]>([]);
  const [tasks, setTasks] = useState<FocusTask[]>([]);
  const [sessions, setSessions] = useState<FocusTaskSession[]>([]);
  const [plannerEntries, setPlannerEntries] = useState<PlannerEntry[]>([]);
  const [scheduleSettings, setScheduleSettings] = useState<DailyScheduleSettings>(DEFAULT_SCHEDULE_SETTINGS);
  const [syncConfig, setSyncConfigState] = useState<MobileSyncConfig | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const syncInFlightRef = useRef(false);

  const resolveActiveUserId = useCallback(async (): Promise<string> => {
    let authUid = "local-workspace";
    try {
      const { data } = await supabase.auth.getUser();
      if (data.user?.id) {
        authUid = data.user.id;
        setAuthUserId(data.user.id);
      }
    } catch {
      // Offline/local fallback
    }
    const cfg = await getMobileSyncConfig(authUid);
    return cfg.userId;
  }, []);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const id = await resolveActiveUserId();
      setUserId(id);
      const repos = await createFocusOSLocalRepositories();
      const [allGoals, allProjects, allTasks, allSessions, allEntries, allSettings, nextSync] = await Promise.all([
        repos.goals.getAll(),
        repos.projects.getAll(),
        repos.tasks.getAll(),
        repos.sessions.getAll(),
        repos.plannerEntries.getAll(),
        repos.scheduleSettings.getAll(),
        getMobileSyncConfig(id),
      ]);
      setGoals(allGoals.filter((item) => item.userId === id));
      setProjects(allProjects.filter((item) => item.userId === id));
      setTasks(allTasks.filter((item) => item.userId === id));
      setSessions(allSessions.filter((item) => item.userId === id));
      setPlannerEntries(allEntries.filter((item) => item.userId === id));
      const userSettings = allSettings.find((s) => s.userId === id) ?? allSettings[0];
      setScheduleSettings(
        userSettings
          ? {
              mode: userSettings.mode,
              dayStart: userSettings.dayStart,
              dayEnd: userSettings.dayEnd,
              dailyTargetMinutes: userSettings.dailyTargetMinutes,
              breakMinutes: userSettings.breakMinutes,
            }
          : DEFAULT_SCHEDULE_SETTINGS,
      );
      setSyncConfigState(nextSync);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load local productivity data.");
    } finally {
      setLoading(false);
    }
  }, [resolveActiveUserId]);

  const syncNow = useCallback(async (silent = false) => {
    if (syncInFlightRef.current) return null;
    syncInFlightRef.current = true;
    setSyncing(true);
    try {
      const activeId = await resolveActiveUserId();
      const res = await runMobileSync(activeId);
      if (!silent || res.pushed > 0 || res.pulled > 0) await refresh();
      return res;
    } catch (e) {
      if (!silent) throw e;
      return null;
    } finally {
      syncInFlightRef.current = false;
      setSyncing(false);
    }
  }, [resolveActiveUserId, refresh]);

  useEffect(() => {
    void refresh().then(() => syncNow(true));
  }, [refresh, syncNow]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncNow(true);
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void syncNow(true);
    }, 10_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [syncNow]);

  const saveGoal = useCallback(async (input: GoalSaveInput): Promise<FocusGoal> => {
    const id = userId ?? (await resolveActiveUserId());
    const title = input.title.trim();
    if (!title) throw new Error("A goal title is required.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getFocusOSDeviceId();
    const now = new Date().toISOString();
    const existing = input.id ? goals.find((g) => g.id === input.id) : undefined;
    const item: FocusGoal = {
      id: existing?.id ?? input.id ?? randomUUID(),
      userId: id,
      title,
      description: input.description?.trim() || null,
      category: input.category.trim() || "Personal",
      status: input.status,
      targetDate: input.targetDate || null,
      progressMode: input.progressMode,
      progressPercent: Math.max(0, Math.min(100, Math.round(input.progressPercent))),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      sync: existing?.sync ?? makeSync(deviceId),
    };
    const saved = await repos.goals.upsert(item);
    await refresh();
    void syncNow(true);
    return saved;
  }, [userId, goals, resolveActiveUserId, refresh, syncNow]);

  const deleteGoal = useCallback(async (goal: FocusGoal) => {
    const repos = await createFocusOSLocalRepositories();
    const linkedProjects = projects.filter((p) => p.goalId === goal.id);
    const linkedTasks = tasks.filter((t) => t.goalId === goal.id);
    const now = new Date().toISOString();
    for (const t of linkedTasks) await repos.tasks.upsert({ ...t, goalId: null, updatedAt: now });
    for (const p of linkedProjects) await repos.projects.upsert({ ...p, goalId: null, updatedAt: now });
    await repos.goals.softDelete(goal.id);
    await refresh();
    void syncNow(true);
  }, [projects, tasks, refresh, syncNow]);

  const saveProject = useCallback(async (input: ProjectSaveInput): Promise<FocusProject> => {
    const id = userId ?? (await resolveActiveUserId());
    const name = input.name.trim();
    if (!name) throw new Error("A project name is required.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getFocusOSDeviceId();
    const now = new Date().toISOString();
    const existing = input.id ? projects.find((p) => p.id === input.id) : undefined;
    const item: FocusProject = {
      id: existing?.id ?? input.id ?? randomUUID(),
      userId: id,
      goalId: input.goalId || null,
      name,
      description: input.description?.trim() || null,
      status: input.status,
      targetDate: input.targetDate || null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      sync: existing?.sync ?? makeSync(deviceId),
    };
    const saved = await repos.projects.upsert(item);
    await refresh();
    void syncNow(true);
    return saved;
  }, [userId, projects, resolveActiveUserId, refresh, syncNow]);

  const deleteProject = useCallback(async (project: FocusProject) => {
    const repos = await createFocusOSLocalRepositories();
    const now = new Date().toISOString();
    for (const task of tasks.filter((t) => t.projectId === project.id)) {
      await repos.tasks.upsert({ ...task, projectId: null, updatedAt: now });
    }
    await repos.projects.softDelete(project.id);
    await refresh();
    void syncNow(true);
  }, [tasks, refresh, syncNow]);

  const saveTask = useCallback(async (input: TaskSaveInput): Promise<FocusTask> => {
    const id = userId ?? (await resolveActiveUserId());
    const title = input.title.trim();
    if (!title) throw new Error("A task title is required.");
    const estimated = Math.max(5, Math.min(1440, Math.round(input.estimatedMinutes || 60)));
    const planned = Math.max(0, Math.min(1440, Math.round(input.plannedMinutes ?? 0)));
    const blockDuration = planned > 0 ? planned : estimated;

    let scheduledEnd: string | null = null;
    if (input.scheduledDate && input.scheduledStart) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.scheduledDate)) throw new Error("Date must use YYYY-MM-DD format.");
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.scheduledStart)) throw new Error("Start time must use HH:mm format.");
      const startMins = parseClockMinutes(input.scheduledStart);
      const endMins = startMins + blockDuration;
      if (endMins >= 24 * 60) throw new Error("A manually scheduled task must finish on the same day it starts.");
      scheduledEnd = formatClockMinutes(endMins);
    }

    if (input.isLocked && (!input.scheduledDate || !input.scheduledStart || blockDuration === 0)) {
      throw new Error("A locked task needs a scheduled date, start time and duration.");
    }

    const existing = input.id ? tasks.find((t) => t.id === input.id) : undefined;
    const taskId = existing?.id ?? input.id ?? randomUUID();

    if (input.isLocked && input.scheduledDate && input.scheduledStart && scheduledEnd) {
      const overlap = tasks.some(
        (t) =>
          t.id !== taskId &&
          t.isLocked &&
          t.scheduledDate === input.scheduledDate &&
          t.scheduledStart &&
          t.scheduledEnd &&
          t.scheduledStart < scheduledEnd &&
          t.scheduledEnd > input.scheduledStart!,
      );
      if (overlap) throw new Error("This locked time block overlaps another locked task.");
    }

    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getFocusOSDeviceId();
    const now = new Date().toISOString();
    const completedAt = input.status === "completed" ? (existing?.completedAt ?? now) : null;

    const item: FocusTask = {
      id: taskId,
      userId: id,
      projectId: input.projectId || null,
      goalId: input.goalId || null,
      title,
      description: input.description?.trim() || null,
      category: input.category.trim() || "General",
      priority: input.priority,
      estimatedMinutes: estimated,
      plannedMinutes: planned,
      dueDate: input.dueDate || null,
      completionCriteria: input.completionCriteria?.trim() || null,
      status: input.status,
      scheduledDate: input.scheduledStart ? input.scheduledDate : null,
      scheduledStart: input.scheduledStart || null,
      scheduledEnd,
      isLocked: input.isLocked,
      completedAt,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      sync: existing?.sync ?? makeSync(deviceId),
    };
    const saved = await repos.tasks.upsert(item);
    await refresh();
    void syncNow(true);
    return saved;
  }, [userId, tasks, resolveActiveUserId, refresh, syncNow]);

  const setTaskStatus = useCallback(async (task: FocusTask, status: FocusTask["status"]) => {
    const repos = await createFocusOSLocalRepositories();
    const now = new Date().toISOString();
    await repos.tasks.upsert({
      ...task,
      status,
      completedAt: status === "completed" ? (task.completedAt ?? now) : null,
      updatedAt: now,
    });
    await refresh();
    void syncNow(true);
  }, [refresh, syncNow]);

  const deleteTask = useCallback(async (task: FocusTask) => {
    const repos = await createFocusOSLocalRepositories();
    await repos.tasks.softDelete(task.id);
    await refresh();
    void syncNow(true);
  }, [refresh, syncNow]);

  const saveScheduleSettings = useCallback(async (next: DailyScheduleSettings) => {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(next.dayStart) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(next.dayEnd)) {
      throw new Error("Times must use HH:mm format.");
    }
    if (next.dayEnd <= next.dayStart) throw new Error("Day end must be later than day start.");
    if (next.dailyTargetMinutes <= 0) throw new Error("Daily target must be greater than zero.");

    const id = userId ?? (await resolveActiveUserId());
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getFocusOSDeviceId();
    const now = new Date().toISOString();
    const record: FocusScheduleSettingsRecord = {
      id: "default",
      userId: id,
      mode: next.mode,
      dayStart: next.dayStart,
      dayEnd: next.dayEnd,
      dailyTargetMinutes: Math.max(5, Math.min(1440, Math.round(next.dailyTargetMinutes))),
      breakMinutes: Math.max(0, Math.min(60, Math.round(next.breakMinutes))),
      updatedAt: now,
      sync: makeSync(deviceId),
    };
    await repos.scheduleSettings.upsert(record);
    await refresh();
    void syncNow(true);
  }, [userId, resolveActiveUserId, refresh, syncNow]);

  const generateDailyPlan = useCallback(async (day: string) => {
    if (scheduleSettings.mode !== "automatic") {
      throw new Error("Switch planning mode to Automatic before generating a plan.");
    }
    const hasOpenSession = sessions.some((s) => s.status === "active" || s.status === "paused");
    if (hasOpenSession) {
      throw new Error("Finish or pause your open task session before regenerating the daily plan.");
    }

    const repos = await createFocusOSLocalRepositories();
    const now = new Date().toISOString();
    const lockedIntervals = tasks
      .filter((t) => t.scheduledDate === day && t.isLocked && t.scheduledStart && t.scheduledEnd)
      .map((t) => ({ startMinute: parseClockMinutes(t.scheduledStart!), endMinute: parseClockMinutes(t.scheduledEnd!) }));

    for (const t of tasks.filter((t) => t.scheduledDate === day && !t.isLocked && (t.status === "todo" || t.status === "in_progress"))) {
      await repos.tasks.upsert({ ...t, scheduledDate: null, scheduledStart: null, scheduledEnd: null, updatedAt: now });
    }

    const priorityRank = { P0: 0, P1: 1, P2: 2, P3: 3 };
    const candidates = tasks
      .filter((t) => (t.status === "todo" || t.status === "in_progress") && !t.isLocked && (!t.scheduledDate || t.scheduledDate === day))
      .sort((a, b) => {
        const pr = priorityRank[a.priority] - priorityRank[b.priority];
        if (pr !== 0) return pr;
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return a.createdAt.localeCompare(b.createdAt);
      });

    const allocations = allocateTimeBlocks(
      candidates.map((t) => ({ id: t.id, durationMinutes: t.plannedMinutes > 0 ? t.plannedMinutes : t.estimatedMinutes })),
      lockedIntervals,
      parseClockMinutes(scheduleSettings.dayStart),
      parseClockMinutes(scheduleSettings.dayEnd),
      scheduleSettings.dailyTargetMinutes,
      scheduleSettings.breakMinutes,
    );

    for (const alloc of allocations) {
      const target = candidates.find((c) => c.id === alloc.taskId);
      if (!target) continue;
      await repos.tasks.upsert({
        ...target,
        scheduledDate: day,
        scheduledStart: formatClockMinutes(alloc.startMinute),
        scheduledEnd: formatClockMinutes(alloc.endMinute),
        plannedMinutes: alloc.endMinute - alloc.startMinute,
        updatedAt: now,
      });
    }
    await refresh();
    void syncNow(true);
  }, [scheduleSettings, sessions, tasks, refresh, syncNow]);

  const savePlannerEntry = useCallback(async (input: PlannerEntrySaveInput) => {
    const id = userId ?? (await resolveActiveUserId());
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getFocusOSDeviceId();
    const now = new Date().toISOString();
    const existing = plannerEntries.find(
      (e) => e.taskId === input.taskId && e.horizon === input.horizon && e.periodStart === input.periodStart,
    );
    const entry: PlannerEntry = {
      id: existing?.id ?? input.id ?? randomUUID(),
      userId: id,
      taskId: input.taskId,
      horizon: input.horizon,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      note: input.note?.trim() || null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      sync: existing?.sync ?? makeSync(deviceId),
    };
    await repos.plannerEntries.upsert(entry);
    await refresh();
    void syncNow(true);
  }, [userId, plannerEntries, resolveActiveUserId, refresh, syncNow]);

  const deletePlannerEntry = useCallback(async (entryId: string) => {
    const repos = await createFocusOSLocalRepositories();
    await repos.plannerEntries.softDelete(entryId);
    await refresh();
    void syncNow(true);
  }, [refresh, syncNow]);

  const startSession = useCallback(async (task: FocusTask) => {
    if (task.status === "completed") throw new Error("A completed task cannot start a new session.");
    if (sessions.some((s) => s.status === "active" || s.status === "paused")) {
      throw new Error("Finish or cancel the current session before starting another task.");
    }
    const id = userId ?? (await resolveActiveUserId());
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getFocusOSDeviceId();
    const now = new Date().toISOString();
    const session: FocusTaskSession = {
      id: randomUUID(),
      userId: id,
      taskId: task.id,
      startedAt: now,
      endedAt: null,
      status: "active",
      elapsedSeconds: 0,
      focusSeconds: 0,
      lastResumedAt: now,
      sessionDay: todayLocal(),
      createdAt: now,
      updatedAt: now,
      sync: makeSync(deviceId),
    };
    await repos.sessions.upsert(session);
    if (task.status === "todo") {
      await repos.tasks.upsert({ ...task, status: "in_progress", updatedAt: now });
    }
    await refresh();
    void syncNow(true);
  }, [userId, sessions, resolveActiveUserId, refresh, syncNow]);

  const changeSessionState = useCallback(async (session: FocusTaskSession, action: "pause" | "resume" | "finish" | "cancel") => {
    const repos = await createFocusOSLocalRepositories();
    const now = new Date().toISOString();
    const extra = session.status === "active" ? elapsedSince(session.lastResumedAt) : 0;
    const elapsed = session.elapsedSeconds + extra;
    const nextStatus: FocusTaskSession["status"] =
      action === "pause" ? "paused" : action === "resume" ? "active" : action === "finish" ? "completed" : "cancelled";
    await repos.sessions.upsert({
      ...session,
      status: nextStatus,
      elapsedSeconds: elapsed,
      focusSeconds: session.focusSeconds + extra,
      lastResumedAt: nextStatus === "active" ? now : null,
      endedAt: nextStatus === "completed" || nextStatus === "cancelled" ? now : null,
      updatedAt: now,
    });
    await refresh();
    void syncNow(true);
  }, [refresh, syncNow]);

  const updateSyncSettings = useCallback(async (patch: { syncUrl?: string; userId?: string }) => {
    await setMobileSyncConfig(patch);
    await refresh();
    return syncNow(false);
  }, [refresh, syncNow]);

  return {
    goals,
    projects,
    tasks,
    sessions,
    plannerEntries,
    scheduleSettings,
    syncConfig,
    syncing,
    loading,
    error,
    userId,
    authUserId,
    refresh,
    syncNow,
    updateSyncSettings,
    saveGoal,
    deleteGoal,
    saveProject,
    deleteProject,
    saveTask,
    setTaskStatus,
    deleteTask,
    saveScheduleSettings,
    generateDailyPlan,
    savePlannerEntry,
    deletePlannerEntry,
    startSession,
    changeSessionState,
  };
}

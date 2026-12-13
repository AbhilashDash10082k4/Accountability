import { useCallback, useEffect, useState } from "react";
import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { supabase } from "@/lib/supabase";
import { createFocusOSLocalRepositories } from "@/lib/focusos-repositories";
import type { FocusGoal, FocusProject, FocusTask, FocusTaskSession, SyncMetadata } from "@repo/types";

const DEVICE_ID_KEY = "focusos.device-id";
async function getDeviceId() {
  const existing = await getItemAsync(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = randomUUID();
  await setItemAsync(DEVICE_ID_KEY, id);
  return id;
}
function makeSync(deviceId: string): SyncMetadata {
  return { serverVersion: 0, localRevision: 0, updatedAt: new Date().toISOString(), deletedAt: null, deviceId };
}
function elapsedSince(lastResumedAt: string | null): number {
  return lastResumedAt ? Math.max(0, Math.floor((Date.now() - new Date(lastResumedAt).getTime()) / 1000)) : 0;
}

export function useFocusOSData() {
  const [goals, setGoals] = useState<FocusGoal[]>([]);
  const [projects, setProjects] = useState<FocusProject[]>([]);
  const [tasks, setTasks] = useState<FocusTask[]>([]);
  const [sessions, setSessions] = useState<FocusTaskSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await supabase.auth.getUser();
      const id = data.user?.id;
      if (!id) {
        setUserId(null); setGoals([]); setProjects([]); setTasks([]); setSessions([]);
        return;
      }
      setUserId(id);
      const repos = await createFocusOSLocalRepositories();
      const [allGoals, allProjects, allTasks, allSessions] = await Promise.all([
        repos.goals.getAll(), repos.projects.getAll(), repos.tasks.getAll(), repos.sessions.getAll(),
      ]);
      setGoals(allGoals.filter((item) => item.userId === id));
      setProjects(allProjects.filter((item) => item.userId === id));
      setTasks(allTasks.filter((item) => item.userId === id));
      setSessions(allSessions.filter((item) => item.userId === id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load local productivity data.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const createGoal = useCallback(async (title: string, description = "") => {
    if (!userId) throw new Error("Sign in to create a goal.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getDeviceId();
    const now = new Date().toISOString();
    const item: FocusGoal = {
      id: randomUUID(), userId, title: title.trim(), description: description || null, category: "Personal",
      status: "active", targetDate: null, progressMode: "tasks", progressPercent: 0,
      createdAt: now, updatedAt: now, sync: makeSync(deviceId),
    };
    await repos.goals.upsert(item); await refresh();
  }, [userId, refresh]);

  const createProject = useCallback(async (title: string, goalId: string | null = null, targetDate: string | null = null) => {
    if (!userId) throw new Error("Sign in to create a project.");
    if (goalId && !goals.some((goal) => goal.id === goalId && goal.userId === userId)) throw new Error("The selected goal does not belong to this account.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getDeviceId();
    const now = new Date().toISOString();
    const item: FocusProject = {
      id: randomUUID(), userId, goalId, name: title.trim(), description: null, status: "active",
      targetDate, createdAt: now, updatedAt: now, sync: makeSync(deviceId),
    };
    await repos.projects.upsert(item); await refresh();
  }, [userId, goals, refresh]);

  const updateGoal = useCallback(async (goal: FocusGoal, patch: Partial<Pick<FocusGoal, "title" | "description" | "category" | "status" | "targetDate" | "progressPercent">>) => {
    if (!userId || goal.userId !== userId) throw new Error("You cannot edit a goal outside the signed-in account.");
    const repos = await createFocusOSLocalRepositories();
    await repos.goals.upsert({ ...goal, ...patch, title: patch.title?.trim() ?? goal.title, updatedAt: new Date().toISOString() });
    await refresh();
  }, [userId, refresh]);

  const deleteGoal = useCallback(async (goal: FocusGoal) => {
    if (!userId || goal.userId !== userId) throw new Error("You cannot delete a goal outside the signed-in account.");
    const repos = await createFocusOSLocalRepositories();
    const linkedProjects = projects.filter((project) => project.goalId === goal.id);
    const linkedTasks = tasks.filter((task) => task.goalId === goal.id || linkedProjects.some((project) => project.id === task.projectId));
    for (const task of linkedTasks) {
      await repos.tasks.upsert({ ...task, goalId: task.goalId === goal.id ? null : task.goalId, projectId: linkedProjects.some((project) => project.id === task.projectId) ? null : task.projectId, updatedAt: new Date().toISOString() });
    }
    for (const project of linkedProjects) await repos.projects.upsert({ ...project, goalId: null, updatedAt: new Date().toISOString() });
    await repos.goals.softDelete(goal.id);
    await refresh();
  }, [userId, projects, tasks, refresh]);

  const updateProject = useCallback(async (project: FocusProject, patch: Partial<Pick<FocusProject, "name" | "description" | "goalId" | "status" | "targetDate">>) => {
    if (!userId || project.userId !== userId) throw new Error("You cannot edit a project outside the signed-in account.");
    if (patch.goalId && !goals.some((goal) => goal.id === patch.goalId && goal.userId === userId)) throw new Error("The selected goal does not belong to this account.");
    const repos = await createFocusOSLocalRepositories();
    await repos.projects.upsert({ ...project, ...patch, name: patch.name?.trim() ?? project.name, updatedAt: new Date().toISOString() });
    await refresh();
  }, [userId, goals, refresh]);

  const deleteProject = useCallback(async (project: FocusProject) => {
    if (!userId || project.userId !== userId) throw new Error("You cannot delete a project outside the signed-in account.");
    const repos = await createFocusOSLocalRepositories();
    for (const task of tasks.filter((item) => item.projectId === project.id)) {
      await repos.tasks.upsert({ ...task, projectId: null, updatedAt: new Date().toISOString() });
    }
    await repos.projects.softDelete(project.id);
    await refresh();
  }, [userId, tasks, refresh]);

  const createTask = useCallback(async (
    title: string, projectId: string | null = null, goalId: string | null = null,
    scheduledDate: string | null = null, scheduledStart: string | null = null, scheduledEnd: string | null = null,
  ) => {
    if (!userId) throw new Error("Sign in to create a task.");
    if (projectId && !projects.some((project) => project.id === projectId && project.userId === userId)) throw new Error("The selected project does not belong to this account.");
    if (goalId && !goals.some((goal) => goal.id === goalId && goal.userId === userId)) throw new Error("The selected goal does not belong to this account.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getDeviceId();
    const now = new Date().toISOString();
    const duration = scheduledStart && scheduledEnd
      ? Math.max(1, (Number(scheduledEnd.slice(0, 2)) * 60 + Number(scheduledEnd.slice(3, 5))) - (Number(scheduledStart.slice(0, 2)) * 60 + Number(scheduledStart.slice(3, 5))))
      : 30;
    const item: FocusTask = {
      id: randomUUID(), userId, projectId, goalId, title: title.trim(), description: null, category: "General",
      priority: "P2", estimatedMinutes: duration, plannedMinutes: duration, dueDate: scheduledDate,
      completionCriteria: null, status: "todo", scheduledDate, scheduledStart, scheduledEnd,
      isLocked: false, completedAt: null, createdAt: now, updatedAt: now, sync: makeSync(deviceId),
    };
    await repos.tasks.upsert(item); await refresh();
  }, [userId, projects, goals, refresh]);

  const updateTask = useCallback(async (task: FocusTask, patch: Partial<Pick<FocusTask, "title" | "description" | "projectId" | "goalId" | "priority" | "estimatedMinutes" | "plannedMinutes" | "dueDate" | "scheduledDate" | "scheduledStart" | "scheduledEnd" | "status">>) => {
    if (!userId || task.userId !== userId) throw new Error("You cannot edit a task outside the signed-in account.");
    if (patch.projectId && !projects.some((project) => project.id === patch.projectId && project.userId === userId)) throw new Error("The selected project does not belong to this account.");
    if (patch.goalId && !goals.some((goal) => goal.id === patch.goalId && goal.userId === userId)) throw new Error("The selected goal does not belong to this account.");
    const repos = await createFocusOSLocalRepositories();
    const status = patch.status ?? task.status;
    await repos.tasks.upsert({ ...task, ...patch, title: patch.title?.trim() ?? task.title, completedAt: status === "completed" ? task.completedAt ?? new Date().toISOString() : null, updatedAt: new Date().toISOString() });
    await refresh();
  }, [userId, projects, goals, refresh]);

  const updateTaskStatus = useCallback(async (task: FocusTask, status: FocusTask["status"]) => {
    await updateTask(task, { status });
  }, [updateTask]);

  const deleteTask = useCallback(async (task: FocusTask) => {
    if (!userId || task.userId !== userId) throw new Error("You cannot delete a task outside the signed-in account.");
    const repos = await createFocusOSLocalRepositories();
    await repos.tasks.softDelete(task.id);
    await refresh();
  }, [userId, refresh]);

  const startSession = useCallback(async (task: FocusTask) => {
    if (!userId || task.userId !== userId) throw new Error("You cannot start a session for another account's task.");
    if (sessions.some((session) => session.taskId === task.id && session.status === "active")) throw new Error("This task already has an active session.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getDeviceId();
    const now = new Date().toISOString();
    const session: FocusTaskSession = {
      id: randomUUID(), userId, taskId: task.id, startedAt: now, endedAt: null, status: "active",
      elapsedSeconds: 0, focusSeconds: 0, lastResumedAt: now, sync: makeSync(deviceId),
    };
    await repos.sessions.upsert(session);
    await updateTask(task, { status: "in_progress" });
    await refresh();
  }, [userId, sessions, updateTask, refresh]);

  const updateSession = useCallback(async (session: FocusTaskSession, status: FocusTaskSession["status"]) => {
    if (!userId || session.userId !== userId) throw new Error("You cannot change a session outside the signed-in account.");
    const repos = await createFocusOSLocalRepositories();
    const now = new Date().toISOString();
    const runningSeconds = elapsedSince(session.lastResumedAt);
    const isRunning = session.status === "active";
    const next: FocusTaskSession = {
      ...session, status,
      elapsedSeconds: session.elapsedSeconds + (isRunning ? runningSeconds : 0),
      focusSeconds: session.focusSeconds + (isRunning ? runningSeconds : 0),
      lastResumedAt: status === "active" ? now : null,
      endedAt: status === "completed" || status === "cancelled" ? now : null,
      sync: { ...session.sync, updatedAt: now },
    };
    await repos.sessions.upsert(next);
    await refresh();
  }, [userId, refresh]);

  const pauseSession = useCallback((session: FocusTaskSession) => updateSession(session, "paused"), [updateSession]);
  const resumeSession = useCallback((session: FocusTaskSession) => updateSession(session, "active"), [updateSession]);
  const finishSession = useCallback((session: FocusTaskSession) => updateSession(session, "completed"), [updateSession]);

  return {
    goals, projects, tasks, sessions, loading, error, userId, refresh,
    createGoal, updateGoal, deleteGoal, createProject, updateProject, deleteProject, createTask, updateTask, updateTaskStatus, deleteTask,
    startSession, pauseSession, resumeSession, finishSession,
  };
}

import { useCallback, useEffect, useState } from "react";
import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { supabase } from "@/lib/supabase";
import { createFocusOSLocalRepositories } from "@/lib/focusos-repositories";
import type { FocusGoal, FocusProject, FocusTask, SyncMetadata } from "@repo/types";

const DEVICE_ID_KEY = "focusos.device-id";
async function getDeviceId() { const existing = await getItemAsync(DEVICE_ID_KEY); if (existing) return existing; const id = randomUUID(); await setItemAsync(DEVICE_ID_KEY,id); return id; }
function makeSync(deviceId: string): SyncMetadata {
  return { serverVersion: 0, localRevision: 0, updatedAt: new Date().toISOString(), deletedAt: null, deviceId };
}

export function useFocusOSData() {
  const [goals,setGoals] = useState<FocusGoal[]>([]);
  const [projects,setProjects] = useState<FocusProject[]>([]);
  const [tasks,setTasks] = useState<FocusTask[]>([]);
  const [loading,setLoading] = useState(true);
  const [userId,setUserId] = useState<string | null>(null);
  const [error,setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await supabase.auth.getUser();
      const id = data.user?.id;
      if (!id) { setUserId(null); setGoals([]); setProjects([]); setTasks([]); return; }
      setUserId(id);
      const repos = await createFocusOSLocalRepositories();
      const [allGoals,allProjects,allTasks] = await Promise.all([
        repos.goals.getAll(), repos.projects.getAll(), repos.tasks.getAll(),
      ]);
      setGoals(allGoals.filter((item) => item.userId === id));
      setProjects(allProjects.filter((item) => item.userId === id));
      setTasks(allTasks.filter((item) => item.userId === id));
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
      id: randomUUID(), userId, title, description: description || null, category: "Personal",
      status: "active", targetDate: null, progressMode: "tasks", progressPercent: 0,
      createdAt: now, updatedAt: now, sync: makeSync(deviceId),
    };
    await repos.goals.upsert(item); await refresh();
  }, [userId,refresh]);

  const createProject = useCallback(async (title: string, goalId: string | null = null, targetDate: string | null = null) => {
    if (!userId) throw new Error("Sign in to create a project.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getDeviceId();
    const now = new Date().toISOString();
    const item: FocusProject = {
      id: randomUUID(), userId, goalId, name: title, description: null, status: "active",
      targetDate, createdAt: now, updatedAt: now, sync: makeSync(deviceId),
    };
    await repos.projects.upsert(item); await refresh();
  }, [userId,refresh]);

  const createTask = useCallback(async (title: string, projectId: string | null = null, goalId: string | null = null, scheduledDate: string | null = null, scheduledStart: string | null = null, scheduledEnd: string | null = null) => {
    if (!userId) throw new Error("Sign in to create a task.");
    const repos = await createFocusOSLocalRepositories();
    const deviceId = await getDeviceId();
    const now = new Date().toISOString();
    const duration = scheduledStart && scheduledEnd
      ? Math.max(1, (Number(scheduledEnd.slice(0, 2)) * 60 + Number(scheduledEnd.slice(3, 5))) - (Number(scheduledStart.slice(0, 2)) * 60 + Number(scheduledStart.slice(3, 5))))
      : 30;
    const item: FocusTask = {
      id: randomUUID(), userId, projectId, goalId, title, description: null, category: "General",
      priority: "P2", estimatedMinutes: duration, plannedMinutes: duration, dueDate: scheduledDate,
      completionCriteria: null, status: "todo", scheduledDate, scheduledStart, scheduledEnd,
      isLocked: false, completedAt: null, createdAt: now, updatedAt: now, sync: makeSync(deviceId),
    };
    await repos.tasks.upsert(item); await refresh();
  }, [userId,refresh]);

  const updateTaskStatus = useCallback(async (task: FocusTask, status: FocusTask["status"]) => {
    const repos = await createFocusOSLocalRepositories();
    await repos.tasks.upsert({ ...task, status, completedAt: status === "completed" ? new Date().toISOString() : null, updatedAt: new Date().toISOString() });
    await refresh();
  }, [refresh]);

  return { goals,projects,tasks,loading,error,userId,refresh,createGoal,createProject,createTask,updateTaskStatus };
}

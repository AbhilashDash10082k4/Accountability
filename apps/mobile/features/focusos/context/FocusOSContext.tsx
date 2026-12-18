import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { FocusGoal, FocusProject, FocusTask, FocusTaskSession, PlanHorizon } from "@repo/types";
import { useFocusOSData } from "../hooks/useFocusOSData";

export type NoticeState = { kind: "success" | "error"; message: string } | null;

type FocusOSStoreValue = ReturnType<typeof useFocusOSData> & {
  activeSession: FocusTaskSession | null;
  sessionElapsed: number;
  recentSessions: FocusTaskSession[];
  notice: NoticeState;
  setNotice: (notice: NoticeState) => void;
  goalEditor: FocusGoal | null | undefined;
  projectEditor: FocusProject | null | undefined;
  taskEditor: FocusTask | null | undefined;
  taskDefaultProjectId: string | null;
  pendingPlannerAssignment: { horizon: PlanHorizon; periodStart: string; periodEnd: string | null } | null;
  syncModalOpen: boolean;
  setSyncModalOpen: (open: boolean) => void;
  openNewGoal: () => void;
  openEditGoal: (goal: FocusGoal) => void;
  closeGoalEditor: () => void;
  openNewProject: () => void;
  openEditProject: (project: FocusProject) => void;
  closeProjectEditor: () => void;
  openNewTask: (defaultProjectId?: string | null) => void;
  openNewTaskForPlan: (horizon: PlanHorizon, period: { start: string; end: string | null }) => void;
  openEditTask: (task: FocusTask) => void;
  closeTaskEditor: () => void;
};

const FocusOSContext = createContext<FocusOSStoreValue | null>(null);

export function FocusOSProvider({ children }: { children: React.ReactNode }) {
  const data = useFocusOSData();
  const [nowTick, setNowTick] = useState(Date.now());
  const [notice, setNotice] = useState<NoticeState>(null);
  const [goalEditor, setGoalEditor] = useState<FocusGoal | null | undefined>(undefined);
  const [projectEditor, setProjectEditor] = useState<FocusProject | null | undefined>(undefined);
  const [taskEditor, setTaskEditor] = useState<FocusTask | null | undefined>(undefined);
  const [taskDefaultProjectId, setTaskDefaultProjectId] = useState<string | null>(null);
  const [pendingPlannerAssignment, setPendingPlannerAssignment] = useState<{
    horizon: PlanHorizon;
    periodStart: string;
    periodEnd: string | null;
  } | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const activeSession = useMemo(
    () =>
      data.sessions
        .filter((s) => s.status === "active" || s.status === "paused")
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null,
    [data.sessions],
  );

  const recentSessions = useMemo(
    () =>
      data.sessions
        .filter((s) => s.status === "completed" || s.status === "cancelled")
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, 8),
    [data.sessions],
  );

  useEffect(() => {
    if (activeSession?.status !== "active") return;
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeSession?.id, activeSession?.status, activeSession?.lastResumedAt]);

  const sessionElapsed = useMemo(() => {
    if (!activeSession) return 0;
    const running =
      activeSession.status === "active" && activeSession.lastResumedAt
        ? Math.max(0, Math.floor((nowTick - new Date(activeSession.lastResumedAt).getTime()) / 1000))
        : 0;
    return activeSession.elapsedSeconds + running;
  }, [activeSession, nowTick]);

  const openNewGoal = useCallback(() => setGoalEditor(null), []);
  const openEditGoal = useCallback((goal: FocusGoal) => setGoalEditor(goal), []);
  const closeGoalEditor = useCallback(() => setGoalEditor(undefined), []);

  const openNewProject = useCallback(() => setProjectEditor(null), []);
  const openEditProject = useCallback((project: FocusProject) => setProjectEditor(project), []);
  const closeProjectEditor = useCallback(() => setProjectEditor(undefined), []);

  const openNewTask = useCallback((defaultProjectId: string | null = null) => {
    setPendingPlannerAssignment(null);
    setTaskDefaultProjectId(defaultProjectId);
    setTaskEditor(null);
  }, []);

  const openNewTaskForPlan = useCallback((horizon: PlanHorizon, period: { start: string; end: string | null }) => {
    setTaskDefaultProjectId(null);
    setPendingPlannerAssignment({ horizon, periodStart: period.start, periodEnd: period.end });
    setTaskEditor(null);
  }, []);

  const openEditTask = useCallback((task: FocusTask) => {
    setPendingPlannerAssignment(null);
    setTaskDefaultProjectId(null);
    setTaskEditor(task);
  }, []);

  const closeTaskEditor = useCallback(() => {
    setTaskEditor(undefined);
    setTaskDefaultProjectId(null);
    setPendingPlannerAssignment(null);
  }, []);

  const value: FocusOSStoreValue = {
    ...data,
    activeSession,
    sessionElapsed,
    recentSessions,
    notice,
    setNotice,
    goalEditor,
    projectEditor,
    taskEditor,
    taskDefaultProjectId,
    pendingPlannerAssignment,
    syncModalOpen,
    setSyncModalOpen,
    openNewGoal,
    openEditGoal,
    closeGoalEditor,
    openNewProject,
    openEditProject,
    closeProjectEditor,
    openNewTask,
    openNewTaskForPlan,
    openEditTask,
    closeTaskEditor,
  };

  return <FocusOSContext.Provider value={value}>{children}</FocusOSContext.Provider>;
}

export function useFocusOS() {
  const ctx = useContext(FocusOSContext);
  if (!ctx) throw new Error("useFocusOS must be used inside FocusOSProvider.");
  return ctx;
}

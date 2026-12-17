/**
 * Canonical cross-platform FocusOS contracts.
 * Transport-neutral DTOs; they do not mirror either local database.
 * Dates are ISO-8601 strings so JSON persistence is deterministic.
 */
export type FocusGoalStatus = "active" | "paused" | "completed" | "archived";
export type FocusProjectStatus = "active" | "paused" | "completed" | "archived";
export type FocusTaskStatus = "todo" | "in_progress" | "blocked" | "completed";
export type FocusPriority = "P0" | "P1" | "P2" | "P3";
export type PlanHorizon = "week" | "month" | "year" | "long_term";
export type SyncEntityType =
  | "goal"
  | "project"
  | "task"
  | "taskSession"
  | "plannerEntry"
  | "scheduleSettings";

export interface SyncMetadata {
  /** Server-authoritative revision used for optimistic concurrency. */
  serverVersion: number;
  /** Per-device local mutation counter; never compare across devices. */
  localRevision: number;
  updatedAt: string;
  deletedAt: string | null;
  deviceId: string;
}

export interface FocusGoal {
  id: string; userId: string; title: string; description: string | null;
  category: string; status: FocusGoalStatus; targetDate: string | null;
  progressMode: "manual" | "tasks"; progressPercent: number;
  createdAt: string; updatedAt: string; sync: SyncMetadata;
}
export interface FocusProject {
  id: string; userId: string; goalId: string | null; name: string;
  description: string | null; status: FocusProjectStatus; targetDate: string | null;
  createdAt: string; updatedAt: string; sync: SyncMetadata;
}
export interface FocusTask {
  id: string; userId: string; projectId: string | null; goalId: string | null;
  title: string; description: string | null; category: string; priority: FocusPriority;
  estimatedMinutes: number; plannedMinutes: number; dueDate: string | null;
  completionCriteria: string | null; status: FocusTaskStatus;
  scheduledDate: string | null; scheduledStart: string | null; scheduledEnd: string | null;
  isLocked: boolean; completedAt: string | null; createdAt: string; updatedAt: string;
  sync: SyncMetadata;
}
export interface FocusTaskSession {
  id: string; userId: string; taskId: string; startedAt: string; endedAt: string | null;
  status: "active" | "paused" | "completed" | "cancelled";
  elapsedSeconds: number; focusSeconds: number; lastResumedAt: string | null;
  sessionDay: string; createdAt: string; updatedAt: string;
  sync: SyncMetadata;
}
export interface DailyScheduleSettings {
  mode: "manual" | "automatic"; dayStart: string; dayEnd: string;
  dailyTargetMinutes: number; breakMinutes: number;
}
export interface FocusScheduleSettingsRecord extends DailyScheduleSettings {
  id: string; userId: string; updatedAt: string; sync: SyncMetadata;
}
export interface PlannedTaskBlock {
  taskId: string; date: string; start: string; end: string;
  durationMinutes: number; locked: boolean;
}
export interface PlannerEntry {
  id: string; userId: string; taskId: string; horizon: PlanHorizon;
  periodStart: string; periodEnd: string | null; note: string | null;
  createdAt: string; updatedAt: string; sync: SyncMetadata;
}
export interface SyncOperation<TPayload = unknown> {
  operationId: string;
  entity: SyncEntityType;
  entityId: string;
  operation: "upsert" | "delete";
  payload: TPayload | null;
  baseVersion: number | null;
  createdAt: string;
  deviceId: string;
  attempts: number;
}
export interface SyncChange<TPayload = unknown> {
  seq: number;
  entity: SyncEntityType;
  entityId: string;
  operation: "upsert" | "delete";
  payload: TPayload | null;
  serverVersion: number;
  updatedAt: string;
  deletedAt: string | null;
  deviceId: string;
}

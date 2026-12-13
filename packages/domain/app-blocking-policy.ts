import type { FocusTask } from "@repo/types";

/** Shared policy state. Platform runtimes own app identifiers and enforcement. */
export type AppBlockStatus = "not_configured" | "armed" | "active" | "released";

export interface AppBlockPolicyState {
  date: string;
  selectedAppIds: readonly string[];
  requiredTaskIds: readonly string[];
  status: AppBlockStatus;
  activatedAt: string | null;
  releasedAt: string | null;
}

export interface AppBlockPolicyInput {
  state: AppBlockPolicyState;
  tasks: readonly Pick<FocusTask, "id" | "status" | "scheduledDate" | "scheduledStart">[];
  now: Date;
}

/** Convert a local day and HH:mm time to a local Date. */
function scheduledDateTime(day: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const dayParts = day.split("-");
  const timeParts = time.split(":");
  const year = Number(dayParts[0]);
  const month = Number(dayParts[1]);
  const date = Number(dayParts[2]);
  const hours = Number(timeParts[0]);
  const minutes = Number(timeParts[1]);
  if (![year, month, date, hours, minutes].every(Number.isFinite)) return null;
  if (month < 1 || month > 12 || date < 1 || date > 31 || hours > 23 || minutes > 59) return null;
  const value = new Date(year, month - 1, date, hours, minutes, 0, 0);
  return value.getFullYear() === year && value.getMonth() === month - 1 && value.getDate() === date
    ? value
    : null;
}

/**
 * Deterministic daily blocking policy.
 * - App selection + at least one scheduled task arms the policy.
 * - First scheduled start activates it.
 * - Active state survives schedule edits; only manual completion of all
 *   currently scheduled tasks releases it.
 */
export function evaluateAppBlockPolicy(input: AppBlockPolicyInput): AppBlockPolicyState {
  const { state, tasks, now } = input;
  const selectedAppIds = [...new Set(state.selectedAppIds)].filter(Boolean);
  const todayTasks = tasks.filter((task) => task.scheduledDate === state.date);
  const scheduledTasks = todayTasks.filter((task) => task.scheduledStart !== null);
  const base = { ...state, selectedAppIds, requiredTaskIds: [...new Set(state.requiredTaskIds ?? [])] };

  if (state.status === "active") {
    const requiredTaskIds = [...new Set([...base.requiredTaskIds, ...todayTasks.map((task) => task.id)])];
    const requiredTasks = requiredTaskIds.map((id) => tasks.find((task) => task.id === id));
    const allRequiredCompleted = requiredTaskIds.length > 0 && requiredTasks.every((task) => task?.status === "completed");
    if (allRequiredCompleted) return { ...base, requiredTaskIds, status: "released", releasedAt: state.releasedAt ?? now.toISOString() };
    return { ...base, requiredTaskIds, status: "active" };
  }

  if (selectedAppIds.length > 0 && todayTasks.length > 0 && todayTasks.every((task) => task.status === "completed")) {
    return { ...base, requiredTaskIds: todayTasks.map((task) => task.id), status: "released", releasedAt: state.releasedAt ?? now.toISOString() };
  }

  if (state.status === "released" && todayTasks.length > 0 && todayTasks.every((task) => task.status === "completed")) {
    return base;
  }
  if (selectedAppIds.length === 0 || todayTasks.length === 0) {
    return { ...base, status: "not_configured" };
  }

  const firstStart = scheduledTasks
    .map((task) => task.scheduledStart ? scheduledDateTime(state.date, task.scheduledStart) : null)
    .filter((value): value is Date => value !== null)
    .sort((a, b) => a.getTime() - b.getTime())[0];

  if (!firstStart) return { ...base, status: "armed" };
  if (now.getTime() >= firstStart.getTime()) {
    return {
      ...base,
      status: "active",
      activatedAt: now.toISOString(),
      releasedAt: null,
    };
  }
  return { ...base, status: "armed", activatedAt: null, releasedAt: null };
}

export function createAppBlockPolicyState(
  date: string,
  selectedAppIds: readonly string[],
): AppBlockPolicyState {
  return {
    date,
    selectedAppIds: [...new Set(selectedAppIds)].filter(Boolean),
    requiredTaskIds: [],
    status: "not_configured",
    activatedAt: null,
    releasedAt: null,
  };
}

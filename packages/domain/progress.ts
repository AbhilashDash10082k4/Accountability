import type { FocusGoal, FocusTask } from "@repo/types";

export function calculateTaskProgress(tasks: readonly Pick<FocusTask, "status">[]): number {
  if (tasks.length === 0) return 0;
  const completed = tasks.filter((task) => task.status === "completed").length;
  return Math.round((completed / tasks.length) * 100);
}

export function calculateGoalProgress(
  goal: Pick<FocusGoal, "progressMode" | "progressPercent">,
  tasks: readonly Pick<FocusTask, "status">[],
): number {
  if (goal.progressMode === "manual") {
    return clampPercent(goal.progressPercent);
  }
  return calculateTaskProgress(tasks);
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

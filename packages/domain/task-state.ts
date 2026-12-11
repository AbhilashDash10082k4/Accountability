import type { FocusTaskStatus } from "@repo/types";

const transitions: Record<FocusTaskStatus, readonly FocusTaskStatus[]> = {
  todo: ["in_progress", "blocked", "completed"],
  in_progress: ["todo", "blocked", "completed"],
  blocked: ["todo", "in_progress"],
  completed: ["todo"],
};

export function canTransitionTask(
  current: FocusTaskStatus,
  next: FocusTaskStatus,
): boolean {
  return current === next || transitions[current].includes(next);
}

export function assertTaskTransition(
  current: FocusTaskStatus,
  next: FocusTaskStatus,
): void {
  if (!canTransitionTask(current, next)) {
    throw new Error(`Invalid task status transition: ${current} -> ${next}`);
  }
}

export function isOpenTask(status: FocusTaskStatus): boolean {
  return status !== "completed";
}

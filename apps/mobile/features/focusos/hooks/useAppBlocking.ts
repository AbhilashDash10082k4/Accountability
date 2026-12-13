import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";
import type { FocusTask } from "@repo/types";
import {
  createAppBlockPolicyState,
  evaluateAppBlockPolicy,
  type AppBlockPolicyState,
} from "@repo/domain";
import {
  getDailyAppBlockPolicy,
  saveDailyAppBlockPolicy,
} from "@/lib/app-blocking-policy-store";

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function firstScheduledStartAt(tasks: readonly FocusTask[], date: string): number | null {
  const starts = tasks
    .filter((task) => task.scheduledDate === date && task.scheduledStart)
    .map((task) => {
      const match = /^(\d{2}):(\d{2})$/.exec(task.scheduledStart ?? "");
      if (!match) return null;
      const hours = Number(match[1]);
      const minutes = Number(match[2]);
      if (hours > 23 || minutes > 59) return null;
      const [year, month, day] = date.split("-").map(Number);
      const value = new Date(year, month - 1, day, hours, minutes).getTime();
      return Number.isFinite(value) ? value : null;
    })
    .filter((value): value is number => value !== null);
  return starts.length ? Math.min(...starts) : null;
}

function pendingTaskLabel(tasks: readonly FocusTask[], date: string): string {
  const pending = tasks.filter(
    (task) => task.scheduledDate === date && task.status !== "completed",
  );
  return pending.map((task) => task.title).join(", ") || "Pending tasks";
}

export function useAppBlocking(userId: string | null, tasks: readonly FocusTask[]) {
  const [policy, setPolicy] = useState<AppBlockPolicyState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = localDateKey(new Date());
  const todayTasks = useMemo(
    () => tasks.filter((task) => task.scheduledDate === today),
    [tasks, today],
  );

  const reconcile = useCallback(async () => {
    if (!userId) {
      setPolicy(null);
      setLoading(false);
      return;
    }
    try {
      const now = new Date();
      const date = localDateKey(now);
      const stored = await getDailyAppBlockPolicy(userId, date);
      const current = stored ?? createAppBlockPolicyState(date, []);
      const next = evaluateAppBlockPolicy({ state: current, tasks, now });
      await saveDailyAppBlockPolicy(userId, next);
      setPolicy(next);

      if (Platform.OS === "android") {
        const nativeBlocker = await import("@/modules/block-distractions");
        if (next.status === "active" && next.selectedAppIds.length > 0) {
          nativeBlocker.cancelBlockActivation();
          nativeBlocker.setBlockedApps([...next.selectedAppIds]);
          nativeBlocker.setPendingTasks(pendingTaskLabel(tasks, date));
        } else if (next.status === "armed" && next.selectedAppIds.length > 0) {
          const triggerAt = firstScheduledStartAt(tasks, date);
          if (triggerAt !== null) {
            nativeBlocker.scheduleBlockActivation(
              triggerAt,
              date,
              [...next.selectedAppIds],
              pendingTaskLabel(tasks, date),
            );
          } else {
            nativeBlocker.cancelBlockActivation();
          }
          nativeBlocker.setBlockedApps([]);
          nativeBlocker.setPendingTasks("");
        } else {
          nativeBlocker.cancelBlockActivation();
          // Clear only when the persisted policy is not active.
          nativeBlocker.setBlockedApps([]);
          nativeBlocker.setPendingTasks("");
        }
      }
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update app-blocking policy.");
    } finally {
      setLoading(false);
    }
  }, [userId, tasks]);

  const saveSelection = useCallback(async (selectedAppIds: string[]) => {
    if (!userId) throw new Error("Sign in to configure app blocking.");
    const date = localDateKey(new Date());
    const previous = await getDailyAppBlockPolicy(userId, date);
    if (previous?.status === "active") {
      throw new Error("App selection cannot be changed after today's block has activated.");
    }
    const next = createAppBlockPolicyState(date, selectedAppIds);
    await saveDailyAppBlockPolicy(userId, next);
    setPolicy(next);
    await reconcile();
  }, [userId, reconcile]);

  useEffect(() => {
    void reconcile();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void reconcile();
    });
    // While the app is foregrounded, check scheduled starts without requiring
    // the user to navigate away and return. Android's native service enforces
    // only after this policy has been activated.
    const interval = setInterval(() => {
      if (AppState.currentState === "active") void reconcile();
    }, 15_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [reconcile]);

  return {
    policy,
    loading,
    error,
    todayTasks,
    saveSelection,
    refresh: reconcile,
    isAndroid: Platform.OS === "android",
  };
}

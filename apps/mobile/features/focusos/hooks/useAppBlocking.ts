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

      if (Platform.OS === "android") {\n        const nativeBlocker = await import("@/modules/block-distractions");\n        if (next.status === "active" && next.selectedAppIds.length > 0) {\n          nativeBlocker.setBlockedApps([...next.selectedAppIds]);\n          nativeBlocker.setPendingTasks(pendingTaskLabel(tasks, date));\n        } else {\n          // Keep the native service in sync with the persisted daily policy.\n          nativeBlocker.setBlockedApps([]);\n          nativeBlocker.setPendingTasks("");\n        }\n      }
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

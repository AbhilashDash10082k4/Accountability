import { useCallback, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import type { FocusTask } from "@repo/types";
import { createAppBlockPolicyState, type AppBlockPolicyState } from "@repo/domain";
import { getDailyAppBlockPolicy, saveDailyAppBlockPolicy } from "@/lib/app-blocking-policy-store";

const INDEPENDENT_POLICY_KEY = "independent";

function activeTaskSummary(tasks: readonly FocusTask[]): string {
  const open = tasks.filter((t) => t.status !== "completed");
  return open.length > 0 ? open.slice(0, 4).map((t) => t.title).join(", ") : "FocusOS Distraction Shield Active";
}

export function useAppBlocking(userId: string | null, tasks: readonly FocusTask[]) {
  const [policy, setPolicy] = useState<AppBlockPolicyState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const syncNative = useCallback(async (next: AppBlockPolicyState, currentTasks: readonly FocusTask[]) => {
    if (Platform.OS !== "android") return;
    const nativeBlocker = await import("@/modules/block-distractions");
    nativeBlocker.cancelBlockActivation();
    if (next.status === "active" && next.selectedAppIds.length > 0) {
      nativeBlocker.setBlockedApps([...next.selectedAppIds]);
      nativeBlocker.setPendingTasks(activeTaskSummary(currentTasks));
    } else {
      nativeBlocker.setBlockedApps([]);
      nativeBlocker.setPendingTasks("");
    }
  }, []);

  const refresh = useCallback(async () => {
    const scopeId = userId || "local-workspace";
    try {
      const stored = await getDailyAppBlockPolicy(scopeId, INDEPENDENT_POLICY_KEY);
      let current = stored ?? createAppBlockPolicyState(INDEPENDENT_POLICY_KEY, []);

      if (Platform.OS === "android" && current.selectedAppIds.length === 0) {
        const nativeBlocker = await import("@/modules/block-distractions");
        const nativeApps = nativeBlocker.getBlockedApps();
        if (nativeApps.length > 0) {
          current = {
            ...current,
            selectedAppIds: nativeApps,
            status: "active",
            activatedAt: current.activatedAt ?? new Date().toISOString(),
          };
          await saveDailyAppBlockPolicy(scopeId, current);
        }
      }

      setPolicy(current);
      await syncNative(current, tasks);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load app-blocking settings.");
    } finally {
      setLoading(false);
    }
  }, [userId, tasks, syncNative]);

  const saveSelection = useCallback(async (selectedAppIds: string[]) => {
    const scopeId = userId || "local-workspace";
    const normalized = [...new Set(selectedAppIds)].filter(Boolean);
    const existing = await getDailyAppBlockPolicy(scopeId, INDEPENDENT_POLICY_KEY);
    const next: AppBlockPolicyState = {
      ...(existing ?? createAppBlockPolicyState(INDEPENDENT_POLICY_KEY, normalized)),
      selectedAppIds: normalized,
      status: existing?.status === "active" && normalized.length > 0 ? "active" : normalized.length > 0 ? "armed" : "not_configured",
    };
    await saveDailyAppBlockPolicy(scopeId, next);
    setPolicy(next);
    await syncNative(next, tasks);
  }, [userId, tasks, syncNative]);

  const activateBlocking = useCallback(async (selectedAppIds?: string[]) => {
    const scopeId = userId || "local-workspace";
    const existing = await getDailyAppBlockPolicy(scopeId, INDEPENDENT_POLICY_KEY);
    const ids = [...new Set(selectedAppIds ?? existing?.selectedAppIds ?? [])].filter(Boolean);
    if (ids.length === 0) throw new Error("Select at least one app to block.");

    const next: AppBlockPolicyState = {
      date: INDEPENDENT_POLICY_KEY,
      selectedAppIds: ids,
      requiredTaskIds: [],
      status: "active",
      activatedAt: new Date().toISOString(),
      releasedAt: null,
    };
    await saveDailyAppBlockPolicy(scopeId, next);
    setPolicy(next);
    await syncNative(next, tasks);
  }, [userId, tasks, syncNative]);

  const deactivateBlocking = useCallback(async () => {
    const scopeId = userId || "local-workspace";
    const existing = await getDailyAppBlockPolicy(scopeId, INDEPENDENT_POLICY_KEY);
    const next: AppBlockPolicyState = {
      date: INDEPENDENT_POLICY_KEY,
      selectedAppIds: existing?.selectedAppIds ?? [],
      requiredTaskIds: [],
      status: "released",
      activatedAt: existing?.activatedAt ?? null,
      releasedAt: new Date().toISOString(),
    };
    await saveDailyAppBlockPolicy(scopeId, next);
    setPolicy(next);
    await syncNative(next, tasks);
  }, [userId, tasks, syncNative]);

  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  return {
    policy,
    loading,
    error,
    isBlocking: policy?.status === "active" && (policy?.selectedAppIds.length ?? 0) > 0,
    saveSelection,
    activateBlocking,
    deactivateBlocking,
    refresh,
    isAndroid: Platform.OS === "android",
  };
}

import { Platform } from "react-native";
import {
  createHttpSyncTransport,
  runSyncCycle,
  type SyncCycleResult,
  type SyncLocalAdapter,
} from "@repo/api-client";
import type { SyncChange, SyncEntityType, SyncOperation } from "@repo/types";
import type { SyncAcknowledgement } from "@repo/repository-contracts";
import { getAppDatabase } from "./database/app-database";
import { createFocusOSLocalRepositories, getFocusOSDeviceId } from "./focusos-repositories";

const DEFAULT_SYNC_URL =
  process.env.EXPO_PUBLIC_SYNC_URL ||
  (Platform.OS === "android" ? "http://10.0.2.2:4040" : "http://127.0.0.1:4040");

const STATE_CURSOR = "global:cursor";
const STATE_URL = "global:sync_url";
const STATE_USER = "global:sync_user_id";
const STATE_LAST_AT = "global:last_synced_at";

export interface MobileSyncConfig {
  syncUrl: string;
  userId: string;
  deviceId: string;
  cursor: string | null;
  lastSyncedAt: string | null;
  pendingOps: number;
}

async function getState(key: string): Promise<string | null> {
  const db = await getAppDatabase();
  const row = await db.getFirstAsync<{ cursor: string | null }>("SELECT cursor FROM focus_sync_state WHERE entity=?", key);
  return row?.cursor ?? null;
}

async function setState(key: string, value: string): Promise<void> {
  const db = await getAppDatabase();
  await db.runAsync(
    "INSERT INTO focus_sync_state(entity,cursor) VALUES(?,?) ON CONFLICT(entity) DO UPDATE SET cursor=excluded.cursor",
    key,
    value,
  );
}

export async function getMobileSyncConfig(fallbackUserId = "local-workspace"): Promise<MobileSyncConfig> {
  const db = await getAppDatabase();
  const deviceId = await getFocusOSDeviceId();
  const [syncUrl, storedUser, cursor, lastSyncedAt, pendingRow] = await Promise.all([
    getState(STATE_URL),
    getState(STATE_USER),
    getState(STATE_CURSOR),
    getState(STATE_LAST_AT),
    db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM focus_sync_outbox"),
  ]);
  return {
    syncUrl: syncUrl || DEFAULT_SYNC_URL,
    userId: storedUser || fallbackUserId,
    deviceId,
    cursor: cursor || null,
    lastSyncedAt: lastSyncedAt || null,
    pendingOps: pendingRow?.count ?? 0,
  };
}

const ENTITY_RANK: Record<SyncEntityType, number> = {
  goal: 0,
  project: 1,
  task: 2,
  taskSession: 3,
  plannerEntry: 4,
  scheduleSettings: 5,
};

export async function setMobileSyncConfig(patch: { syncUrl?: string; userId?: string }): Promise<MobileSyncConfig> {
  const current = await getMobileSyncConfig();
  if (patch.syncUrl?.trim()) await setState(STATE_URL, patch.syncUrl.trim());
  const nextUser = patch.userId?.trim();
  if (nextUser && nextUser !== current.userId) {
    const db = await getAppDatabase();
    for (const table of ["focus_goals", "focus_projects", "focus_tasks", "focus_task_sessions", "focus_planner_entries", "focus_schedule_settings"]) {
      await db.runAsync(`UPDATE ${table} SET user_id=? WHERE user_id=?`, nextUser, current.userId);
    }
    await setState(STATE_USER, nextUser);
    await setState(STATE_CURSOR, "");
  }
  return getMobileSyncConfig();
}

export async function runMobileSync(fallbackUserId?: string): Promise<SyncCycleResult> {
  const config = await getMobileSyncConfig(fallbackUserId);
  const repos = await createFocusOSLocalRepositories();

  const repoMap: Record<SyncEntityType, typeof repos.goals | typeof repos.projects | typeof repos.tasks | typeof repos.sessions | typeof repos.plannerEntries | typeof repos.scheduleSettings> = {
    goal: repos.goals,
    project: repos.projects,
    task: repos.tasks,
    taskSession: repos.sessions,
    plannerEntry: repos.plannerEntries,
    scheduleSettings: repos.scheduleSettings,
  };

  const localAdapter: SyncLocalAdapter = {
    async peekOutbox(limit) {
      const db = await getAppDatabase();
      const rows = await db.getAllAsync<{
        operation_id: string;
        entity: SyncEntityType;
        entity_id: string;
        operation: "upsert" | "delete";
        payload: string | null;
        base_version: number | null;
        created_at: string;
        device_id: string;
        attempts: number;
      }>("SELECT * FROM focus_sync_outbox ORDER BY created_at ASC LIMIT ?", Math.max(1, limit));
      return rows.map((row): SyncOperation => ({
        operationId: row.operation_id,
        entity: row.entity,
        entityId: row.entity_id,
        operation: row.operation,
        payload: row.payload ? JSON.parse(row.payload) : null,
        baseVersion: row.base_version,
        createdAt: row.created_at,
        deviceId: row.device_id,
        attempts: row.attempts,
      }));
    },
    async acknowledgeOps(acks: SyncAcknowledgement[]) {
      const grouped = new Map<SyncEntityType, SyncAcknowledgement[]>();
      for (const ack of acks) {
        const list = grouped.get(ack.entity) ?? [];
        list.push(ack);
        grouped.set(ack.entity, list);
      }
      for (const [entity, list] of grouped) {
        await repoMap[entity].acknowledge(list);
      }
    },
    async recordFailure(operationId, attempts) {
      const db = await getAppDatabase();
      await db.runAsync("UPDATE focus_sync_outbox SET attempts=? WHERE operation_id=?", attempts, operationId);
    },
    async getCursor() {
      const value = await getState(STATE_CURSOR);
      return value || null;
    },
    async setCursor(cursor) {
      await setState(STATE_CURSOR, cursor);
    },
    async applyRemoteChanges(changes: SyncChange[]) {
      const ordered = [...changes].sort((a, b) => (ENTITY_RANK[a.entity] ?? 9) - (ENTITY_RANK[b.entity] ?? 9));
      let applied = 0;
      for (const change of ordered) {
        const repo = repoMap[change.entity];
        if (!repo) continue;
        if (change.operation === "delete" || change.deletedAt) {
          await repo.applyRemoteTombstone(
            change.entityId,
            change.serverVersion,
            change.deletedAt ?? change.updatedAt,
            change.updatedAt,
          );
          applied += 1;
          continue;
        }
        if (change.payload) {
          const payload = {
            ...(change.payload as Record<string, unknown>),
            id: change.entityId,
            userId: config.userId,
            sync: {
              ...(((change.payload as Record<string, unknown>).sync as Record<string, unknown>) ?? {}),
              serverVersion: change.serverVersion,
              localRevision: 0,
              updatedAt: change.updatedAt,
              deletedAt: null,
              deviceId: change.deviceId,
            },
          };
          await repo.applyRemote(payload as never);
          applied += 1;
        }
      }
      return applied;
    },
  };

  const transport = createHttpSyncTransport({
    baseUrl: config.syncUrl,
    userId: config.userId,
    deviceId: config.deviceId,
  });

  try {
    const result = await runSyncCycle(localAdapter, transport);
    await setState(STATE_LAST_AT, result.syncedAt);
    return result;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/network request failed|failed to fetch/i.test(msg)) {
      throw new Error(
        `Cannot reach ${config.syncUrl}. Ensure sync-server is running, Windows Firewall allows port 4040 (or use "adb reverse tcp:4040 tcp:4040" + http://127.0.0.1:4040).`,
      );
    }
    throw error;
  }
}

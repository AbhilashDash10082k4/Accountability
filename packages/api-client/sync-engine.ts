import type { SyncChange, SyncOperation } from "@repo/types";
import type { SyncAcknowledgement, SyncTransport } from "@repo/repository-contracts";

export interface SyncLocalAdapter {
  peekOutbox(limit: number): Promise<SyncOperation[]>;
  acknowledgeOps(acknowledgements: SyncAcknowledgement[]): Promise<void>;
  recordFailure(operationId: string, attempts: number): Promise<void>;
  getCursor(): Promise<string | null>;
  setCursor(cursor: string): Promise<void>;
  applyRemoteChanges(changes: SyncChange[]): Promise<number>;
}

export interface SyncCycleResult {
  pushed: number;
  pulled: number;
  conflicts: number;
  cursor: string | null;
  syncedAt: string;
}

export interface HttpSyncTransportOptions {
  baseUrl: string;
  userId: string;
  deviceId: string;
  getHeaders?: () => Promise<Record<string, string>> | Record<string, string>;
}

export function createHttpSyncTransport(options: HttpSyncTransportOptions): SyncTransport {
  const cleanBase = options.baseUrl.replace(/\/+$/, "");

  const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const extraHeaders = options.getHeaders ? await options.getHeaders() : {};
    const response = await fetch(`${cleanBase}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...extraHeaders,
        ...(init?.headers ?? {}),
      },
    });
    const json = (await response.json()) as { success?: boolean; data?: T; message?: string };
    if (!response.ok || json.success === false || json.data === undefined) {
      throw new Error(json.message || `Sync HTTP ${response.status}`);
    }
    return json.data;
  };

  return {
    push(operations) {
      return request("/sync/push", {
        method: "POST",
        body: JSON.stringify({
          userId: options.userId,
          deviceId: options.deviceId,
          operations,
        }),
      });
    },
    pull(cursor) {
      const params = new URLSearchParams({ userId: options.userId });
      if (cursor !== null) params.set("cursor", cursor);
      return request(`/sync/pull?${params.toString()}`);
    },
  };
}

/**
 * Shared local-first sync loop for both mobile (Expo SQLite) and desktop (Tauri SQLite).
 * 1. Push pending outbox operations in batches and acknowledge server revisions.
 * 2. Pull incremental server changes from the saved cursor and apply non-conflicting records.
 */
export async function runSyncCycle(
  local: SyncLocalAdapter,
  transport: SyncTransport,
  batchSize = 50,
): Promise<SyncCycleResult> {
  let pushed = 0;
  let conflicts = 0;

  while (true) {
    const ops = await local.peekOutbox(batchSize);
    if (ops.length === 0) break;

    try {
      const result = await transport.push(ops);
      if (result.acknowledgements.length > 0) {
        await local.acknowledgeOps(result.acknowledgements);
        pushed += result.acknowledgements.length;
      }
      if (result.resolvedChanges?.length) {
        await local.applyRemoteChanges(result.resolvedChanges);
      }
      conflicts += result.conflicts.length;
      if (result.acknowledgements.length === 0) break;
    } catch (error) {
      await Promise.all(ops.map((op) => local.recordFailure(op.operationId, op.attempts + 1)));
      throw error;
    }
  }

  let pulled = 0;
  let cursor = await local.getCursor();
  while (true) {
    const page = await transport.pull(cursor);
    if (page.changes.length > 0) {
      pulled += await local.applyRemoteChanges(page.changes);
    }
    if (page.nextCursor && page.nextCursor !== cursor) {
      cursor = page.nextCursor;
      await local.setCursor(cursor);
    }
    if (page.changes.length === 0 || !page.nextCursor) break;
  }

  return { pushed, pulled, conflicts, cursor, syncedAt: new Date().toISOString() };
}

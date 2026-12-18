import { api } from './api';

export interface DesktopSyncStatus {
  user_id: string;
  device_id: string;
  sync_url: string;
  lan_sync_url?: string | null;
  cursor: string | null;
  last_synced_at: string | null;
  pending_ops: number;
}

export interface DesktopSyncResult {
  pushed: number;
  pulled: number;
  syncedAt: string;
}

async function syncFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const json = (await res.json()) as { success?: boolean; data?: T; message?: string };
  if (!res.ok || json.success === false || json.data === undefined) {
    throw new Error(json.message || `Sync HTTP ${res.status}`);
  }
  return json.data;
}

export async function runDesktopSync(): Promise<DesktopSyncResult> {
  const config = await api.syncConfig();
  const baseUrl = config.sync_url.replace(/\/+$/, '');
  let pushed = 0;

  while (true) {
    const ops = (await api.pendingSyncOps(50)) as Array<{ operationId: string; attempts: number }>;
    if (ops.length === 0) break;
    try {
      const res = await syncFetch<{ acknowledgements: unknown[]; resolvedChanges?: unknown[] }>(`${baseUrl}/sync/push`, {
        method: 'POST',
        body: JSON.stringify({ userId: config.user_id, deviceId: config.device_id, operations: ops }),
      });
      if (res.acknowledgements.length > 0) {
        await api.ackSyncOps(res.acknowledgements);
        pushed += res.acknowledgements.length;
      }
      if (res.resolvedChanges?.length) {
        await api.applyRemoteSyncChanges(res.resolvedChanges);
      }
      if (res.acknowledgements.length === 0) break;
    } catch (error) {
      await Promise.all(ops.map((op) => api.recordSyncFailure(op.operationId, (op.attempts ?? 0) + 1)));
      throw error;
    }
  }

  let pulled = 0;
  let cursor = config.cursor;
  const syncedAt = new Date().toISOString();

  while (true) {
    const params = new URLSearchParams({ userId: config.user_id });
    if (cursor) params.set('cursor', cursor);
    const page = await syncFetch<{ changes: unknown[]; nextCursor: string | null }>(`${baseUrl}/sync/pull?${params.toString()}`);
    if (page.changes.length > 0) {
      pulled += await api.applyRemoteSyncChanges(page.changes);
    }
    if (page.nextCursor && page.nextCursor !== cursor) {
      cursor = page.nextCursor;
      await api.setSyncCursor(cursor, syncedAt);
    }
    if (page.changes.length === 0 || !page.nextCursor) break;
  }

  await api.setSyncCursor(cursor ?? '', syncedAt);
  return { pushed, pulled, syncedAt };
}

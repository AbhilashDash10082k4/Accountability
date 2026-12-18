import type { SyncChange, SyncEntityType, SyncOperation } from "@repo/types";
import type { SyncAcknowledgement, SyncConflict } from "@repo/repository-contracts";
import { SyncRepository, type StoredRecord } from "./repository.ts";

const TERMINAL_SESSION_STATUSES = new Set(["completed", "cancelled"]);

function extractUpdatedAt(op: SyncOperation): string {
  const payload = op.payload as Record<string, unknown> | null;
  const syncMeta = payload?.sync as Record<string, unknown> | undefined;
  const candidate = syncMeta?.updatedAt ?? payload?.updatedAt ?? op.createdAt;
  return typeof candidate === "string" && candidate ? candidate : op.createdAt;
}

function stripLocalRevision(payload: Record<string, unknown> | null): Record<string, unknown> {
  if (!payload) return {};
  const clone = { ...payload };
  if (clone.sync && typeof clone.sync === "object") {
    clone.sync = { ...(clone.sync as Record<string, unknown>), localRevision: 0 };
  }
  return clone;
}

function mergeTaskSession(
  remote: StoredRecord,
  incoming: Record<string, unknown>,
  incomingUpdatedAt: string,
  deviceId: string,
): Record<string, unknown> {
  const remoteStatus = String(remote.payload.status ?? "active");
  const incomingStatus = String(incoming.status ?? "active");
  const remoteTerminal = TERMINAL_SESSION_STATUSES.has(remoteStatus);
  const incomingTerminal = TERMINAL_SESSION_STATUSES.has(incomingStatus);

  const elapsedSeconds = Math.max(Number(remote.payload.elapsedSeconds ?? 0), Number(incoming.elapsedSeconds ?? 0));
  const focusSeconds = Math.max(Number(remote.payload.focusSeconds ?? 0), Number(incoming.focusSeconds ?? 0));

  const winner =
    remoteTerminal && !incomingTerminal ? remote.payload
    : !remoteTerminal && incomingTerminal ? incoming
    : incomingUpdatedAt >= remote.updatedAt ? incoming : remote.payload;

  return {
    ...winner,
    elapsedSeconds,
    focusSeconds,
    sync: {
      ...((winner.sync as Record<string, unknown>) ?? {}),
      serverVersion: remote.serverVersion + 1,
      localRevision: 0,
      updatedAt: incomingUpdatedAt > remote.updatedAt ? incomingUpdatedAt : remote.updatedAt,
      deletedAt: null,
      deviceId,
    },
  };
}

/** Service layer — owns conflict resolution, idempotency, and sync orchestration. */
export class SyncService {
  private readonly repository: SyncRepository;

  constructor(repository: SyncRepository) {
    this.repository = repository;
  }

  pushOperations(
    userId: string,
    deviceId: string,
    operations: SyncOperation[],
  ): { acknowledgements: SyncAcknowledgement[]; conflicts: SyncConflict[]; resolvedChanges: SyncChange[] } {
    const acknowledgements: SyncAcknowledgement[] = [];
    const conflicts: SyncConflict[] = [];
    const resolvedChanges: SyncChange[] = [];

    for (const op of operations) {
      const existingAck = this.repository.findAppliedOperation(op.operationId);
      if (existingAck) {
        acknowledgements.push(existingAck);
        continue;
      }

      const nowIso = new Date().toISOString();
      const current = this.repository.findRecord(userId, op.entity, op.entityId);
      const baseVersion = op.baseVersion ?? 0;
      const incomingUpdatedAt = extractUpdatedAt(op);
      const cleanPayload = stripLocalRevision((op.payload as Record<string, unknown> | null) ?? null);
      const hasConflict = current !== null && baseVersion < current.serverVersion;

      let nextPayload = cleanPayload;
      let nextOp: "upsert" | "delete" = op.operation;
      let nextDeletedAt: string | null = op.operation === "delete" ? incomingUpdatedAt : null;

      if (hasConflict && current) {
        conflicts.push({
          entity: op.entity,
          entityId: op.entityId,
          local: cleanPayload,
          remote: current.payload,
          localServerVersion: baseVersion,
          remoteServerVersion: current.serverVersion,
        });

        if (op.entity === "taskSession" && op.operation === "upsert") {
          nextPayload = mergeTaskSession(current, cleanPayload, incomingUpdatedAt, op.deviceId || deviceId);
        } else {
          const localWins =
            incomingUpdatedAt > current.updatedAt ||
            (incomingUpdatedAt === current.updatedAt && (op.deviceId || deviceId) >= current.deviceId);
          if (!localWins) {
            nextPayload = current.payload;
            nextOp = current.deletedAt ? "delete" : "upsert";
            nextDeletedAt = current.deletedAt;
          }
        }
      }

      const nextVersion = (current?.serverVersion ?? 0) + 1;
      const recordUpdatedAt =
        hasConflict && current && current.updatedAt > incomingUpdatedAt ? current.updatedAt : incomingUpdatedAt;

      const syncedPayload: Record<string, unknown> = {
        ...nextPayload,
        id: op.entityId,
        userId,
        sync: {
          ...((nextPayload.sync as Record<string, unknown>) ?? {}),
          serverVersion: nextVersion,
          localRevision: 0,
          updatedAt: recordUpdatedAt,
          deletedAt: nextDeletedAt,
          deviceId: op.deviceId || deviceId,
        },
      };

      const change = this.repository.commitOperation(
        op.operationId,
        {
          userId,
          entity: op.entity as SyncEntityType,
          entityId: op.entityId,
          payload: syncedPayload,
          serverVersion: nextVersion,
          updatedAt: recordUpdatedAt,
          deletedAt: nextDeletedAt,
          deviceId: op.deviceId || deviceId,
        },
        nextOp,
        nowIso,
      );

      acknowledgements.push({
        operationId: op.operationId,
        entity: op.entity,
        entityId: op.entityId,
        serverVersion: nextVersion,
        acknowledgedAt: nowIso,
      });

      if (hasConflict) {
        resolvedChanges.push(change);
      }
    }

    return { acknowledgements, conflicts, resolvedChanges };
  }

  pullChanges(userId: string, cursor: string | null, limit = 200): { changes: SyncChange[]; nextCursor: string | null } {
    const afterSeq = cursor ? Math.max(0, Number.parseInt(cursor, 10) || 0) : 0;
    const boundedLimit = Math.min(500, Math.max(1, limit));
    const changes = this.repository.pullChanges(userId, afterSeq, boundedLimit);
    const nextCursor = changes.length > 0 ? String(changes[changes.length - 1].seq) : cursor;
    return { changes, nextCursor };
  }
}

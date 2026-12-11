import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SyncOperation, SyncMetadata } from "@repo/types";
import type {
  SyncAcknowledgement,
  SyncCursorStore,
  SyncOutbox,
} from "@repo/repository-contracts";

type SyncEntity = SyncOperation["entity"];
type SyncRecord = { id: string; sync: SyncMetadata };

interface StorageEnvelope<T extends SyncRecord> {
  schemaVersion: 1;
  records: Record<string, T>;
  outbox: SyncOperation<T>[];
  cursor: string | null;
}

export interface AsyncStorageRepositoryOptions {
  /** Must be a stable per-install identifier, persisted by the caller. */
  deviceId: string;
  entity: SyncEntity;
  /** Inject UUID generation so this module has no platform-specific ID dependency. */
  createId: () => string;
  now?: () => Date;
}

/**
 * Local-first, single-key collection store for the new FocusOS workflow.
 * Entity records and their outbox operations are persisted together in one
 * AsyncStorage value, avoiding split writes between record and outbox.
 *
 * This adapter intentionally uses a separate key namespace and does not touch
 * the legacy calendar-task-storage Zustand store or blocking module storage.
 */
export class AsyncStorageLocalRepository<T extends SyncRecord>
  implements SyncOutbox<T>, SyncCursorStore {
  private readonly key: string;
  private readonly entity: SyncEntity;
  private readonly deviceId: string;
  private readonly createId: () => string;
  private readonly now: () => Date;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(options: AsyncStorageRepositoryOptions) {
    this.key = `focusos:v1:${options.entity}`;
    this.entity = options.entity;
    this.deviceId = options.deviceId;
    this.createId = options.createId;
    this.now = options.now ?? (() => new Date());
  }

  private async read(): Promise<StorageEnvelope<T>> {
    const raw = await AsyncStorage.getItem(this.key);
    if (!raw) return { schemaVersion: 1, records: {}, outbox: [], cursor: null };
    const parsed = JSON.parse(raw) as StorageEnvelope<T>;
    if (parsed.schemaVersion !== 1) throw new Error("Unsupported FocusOS local-store schema");
    return parsed;
  }

  private serializeWrite<R>(work: () => Promise<R>): Promise<R> {
    const result = this.writeQueue.then(work, work);
    this.writeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private async persist(envelope: StorageEnvelope<T>): Promise<void> {
    await AsyncStorage.setItem(this.key, JSON.stringify(envelope));
  }

  async getById(id: string): Promise<T | null> {
    await this.writeQueue;
    const envelope = await this.read();
    const record = envelope.records[id];
    return !record || record.sync.deletedAt ? null : record;
  }

  async getAll(): Promise<T[]> {
    await this.writeQueue;
    const envelope = await this.read();
    return Object.values(envelope.records).filter((record) => !record.sync.deletedAt);
  }

  async upsert(record: T): Promise<T> {
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      const previous = envelope.records[record.id];
      const timestamp = this.now().toISOString();
      const next = {
        ...record,
        sync: {
          serverVersion: previous?.sync.serverVersion ?? record.sync.serverVersion ?? 0,
          localRevision: (previous?.sync.localRevision ?? 0) + 1,
          updatedAt: timestamp,
          deletedAt: null,
          deviceId: this.deviceId,
        },
      } as T;
      envelope.records[next.id] = next;
      envelope.outbox.push({
        operationId: this.createId(),
        entity: this.entity,
        entityId: next.id,
        operation: "upsert",
        payload: next,
        baseVersion: previous?.sync.serverVersion ?? null,
        createdAt: timestamp,
        deviceId: this.deviceId,
        attempts: 0,
      });
      await this.persist(envelope);
      return next;
    });
  }

  async softDelete(id: string): Promise<void> {
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      const previous = envelope.records[id];
      if (!previous || previous.sync.deletedAt) return;
      const timestamp = this.now().toISOString();
      envelope.records[id] = {
        ...previous,
        sync: {
          ...previous.sync,
          serverVersion: previous.sync.serverVersion,
          localRevision: previous.sync.localRevision + 1,
          updatedAt: timestamp,
          deletedAt: timestamp,
          deviceId: this.deviceId,
        },
      };
      envelope.outbox.push({
        operationId: this.createId(),
        entity: this.entity,
        entityId: id,
        operation: "delete",
        payload: null,
        baseVersion: previous.sync.serverVersion,
        createdAt: timestamp,
        deviceId: this.deviceId,
        attempts: 0,
      });
      await this.persist(envelope);
    });
  }

  async enqueue(operation: SyncOperation<T>): Promise<void> {
    if (operation.entity !== this.entity) {
      throw new Error(`Cannot enqueue ${operation.entity} in ${this.entity} repository`);
    }
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      if (!envelope.outbox.some((item) => item.operationId === operation.operationId)) {
        envelope.outbox.push(operation);
        await this.persist(envelope);
      }
    });
  }

  async peek(limit: number): Promise<SyncOperation<T>[]> {
    await this.writeQueue;
    const envelope = await this.read();
    return envelope.outbox.slice(0, Math.max(0, limit));
  }

  async acknowledge(
    acknowledgements: SyncAcknowledgement[],
  ): Promise<void> {
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      const acknowledged = new Set(acknowledgements.map((ack) => ack.operationId));
      const latestAckByEntity = new Map<string, SyncAcknowledgement>();
      for (const ack of acknowledgements) {
        const previousAck = latestAckByEntity.get(ack.entityId);
        if (!previousAck || ack.serverVersion > previousAck.serverVersion) {
          latestAckByEntity.set(ack.entityId, ack);
        }
      }
      for (const ack of latestAckByEntity.values()) {
        const record = envelope.records[ack.entityId];
        if (!record) continue;
        envelope.records[ack.entityId] = {
          ...record,
          sync: {
            ...record.sync,
            serverVersion: Math.max(record.sync.serverVersion, ack.serverVersion),
          },
        };
      }
      envelope.outbox = envelope.outbox
        .filter((op) => !acknowledged.has(op.operationId))
        .map((op) => {
          const ack = latestAckByEntity.get(op.entityId);
          return ack && (op.baseVersion === null || op.baseVersion < ack.serverVersion)
            ? { ...op, baseVersion: ack.serverVersion }
            : op;
        });
      await this.persist(envelope);
    });
  }

  async recordFailure(operationId: string, attempts: number): Promise<void> {
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      envelope.outbox = envelope.outbox.map((op) =>
        op.operationId === operationId ? { ...op, attempts } : op,
      );
      await this.persist(envelope);
    });
  }

  async getCursor(): Promise<string | null> {
    await this.writeQueue;
    return (await this.read()).cursor;
  }

  async setCursor(cursor: string): Promise<void> {
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      envelope.cursor = cursor;
      await this.persist(envelope);
    });
  }

  async applyRemote(record: T): Promise<void> {
    return this.serializeWrite(async () => {
      const envelope = await this.read();
      const local = envelope.records[record.id];
      // Do not overwrite a local record with pending mutations.
      const hasPending = envelope.outbox.some((op) => op.entityId === record.id);
      if (hasPending || (local && local.sync.serverVersion > record.sync.serverVersion)) return;
      envelope.records[record.id] = {
        ...record,
        sync: {
          ...record.sync,
          // A remote device's local counter is not meaningful on this device.
          localRevision: local?.sync.localRevision ?? 0,
        },
      };
      await this.persist(envelope);
    });
  }
}

import type { DatabaseSync } from "node:sqlite";
import type { SyncChange, SyncEntityType } from "@repo/types";
import type { SyncAcknowledgement } from "@repo/repository-contracts";

export interface StoredRecord {
  userId: string;
  entity: SyncEntityType;
  entityId: string;
  payload: Record<string, unknown>;
  serverVersion: number;
  updatedAt: string;
  deletedAt: string | null;
  deviceId: string;
}

/** Repository layer — direct SQLite persistence ONLY, invoked exclusively by SyncService. */
export class SyncRepository {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  findAppliedOperation(operationId: string): SyncAcknowledgement | null {
    const row = this.db
      .prepare("SELECT operation_id, entity, entity_id, server_version, acknowledged_at FROM sync_applied_ops WHERE operation_id = ?")
      .get(operationId) as {
        operation_id: string;
        entity: SyncEntityType;
        entity_id: string;
        server_version: number;
        acknowledged_at: string;
      } | undefined;
    if (!row) return null;
    return {
      operationId: row.operation_id,
      entity: row.entity,
      entityId: row.entity_id,
      serverVersion: row.server_version,
      acknowledgedAt: row.acknowledged_at,
    };
  }

  findRecord(userId: string, entity: SyncEntityType, entityId: string): StoredRecord | null {
    const row = this.db
      .prepare(
        "SELECT user_id, entity, entity_id, payload, server_version, updated_at, deleted_at, device_id FROM sync_records WHERE user_id = ? AND entity = ? AND entity_id = ?",
      )
      .get(userId, entity, entityId) as {
        user_id: string;
        entity: SyncEntityType;
        entity_id: string;
        payload: string;
        server_version: number;
        updated_at: string;
        deleted_at: string | null;
        device_id: string;
      } | undefined;
    if (!row) return null;
    return {
      userId: row.user_id,
      entity: row.entity,
      entityId: row.entity_id,
      payload: JSON.parse(row.payload) as Record<string, unknown>,
      serverVersion: row.server_version,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      deviceId: row.device_id,
    };
  }

  commitOperation(
    operationId: string,
    record: StoredRecord,
    operation: "upsert" | "delete",
    acknowledgedAt: string,
  ): SyncChange {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const payloadJson = JSON.stringify(record.payload);
      this.db
        .prepare(
          `INSERT INTO sync_records(user_id, entity, entity_id, payload, server_version, updated_at, deleted_at, device_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, entity, entity_id) DO UPDATE SET
             payload = excluded.payload,
             server_version = excluded.server_version,
             updated_at = excluded.updated_at,
             deleted_at = excluded.deleted_at,
             device_id = excluded.device_id`,
        )
        .run(
          record.userId,
          record.entity,
          record.entityId,
          payloadJson,
          record.serverVersion,
          record.updatedAt,
          record.deletedAt,
          record.deviceId,
        );

      const changeRes = this.db
        .prepare(
          `INSERT INTO sync_changes(user_id, entity, entity_id, operation, payload, server_version, updated_at, deleted_at, device_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          record.userId,
          record.entity,
          record.entityId,
          operation,
          operation === "upsert" ? payloadJson : null,
          record.serverVersion,
          record.updatedAt,
          record.deletedAt,
          record.deviceId,
        );

      this.db
        .prepare(
          `INSERT OR IGNORE INTO sync_applied_ops(operation_id, user_id, entity, entity_id, server_version, acknowledged_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(operationId, record.userId, record.entity, record.entityId, record.serverVersion, acknowledgedAt);

      this.db.exec("COMMIT");
      return {
        seq: Number(changeRes.lastInsertRowid),
        entity: record.entity,
        entityId: record.entityId,
        operation,
        payload: operation === "upsert" ? record.payload : null,
        serverVersion: record.serverVersion,
        updatedAt: record.updatedAt,
        deletedAt: record.deletedAt,
        deviceId: record.deviceId,
      };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  pullChanges(userId: string, afterSeq: number, limit: number): SyncChange[] {
    const rows = this.db
      .prepare(
        `SELECT seq, entity, entity_id, operation, payload, server_version, updated_at, deleted_at, device_id
         FROM sync_changes
         WHERE user_id = ? AND seq > ?
         ORDER BY seq ASC
         LIMIT ?`,
      )
      .all(userId, afterSeq, limit) as {
        seq: number;
        entity: SyncEntityType;
        entity_id: string;
        operation: "upsert" | "delete";
        payload: string | null;
        server_version: number;
        updated_at: string;
        deleted_at: string | null;
        device_id: string;
      }[];

    return rows.map((row) => ({
      seq: row.seq,
      entity: row.entity,
      entityId: row.entity_id,
      operation: row.operation,
      payload: row.payload ? (JSON.parse(row.payload) as Record<string, unknown>) : null,
      serverVersion: row.server_version,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at,
      deviceId: row.device_id,
    }));
  }
}

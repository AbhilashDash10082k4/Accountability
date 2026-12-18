import type { SyncEntityType, SyncMetadata, SyncOperation } from "@repo/types";
import type { SyncAcknowledgement, SyncCursorStore, SyncOutbox } from "@repo/repository-contracts";
import { getAppDatabase } from "./database/app-database";

type SyncRecord = { id: string; sync: SyncMetadata };
type SqlRow = Record<string, string | number | null>;

const TABLES: Record<SyncEntityType, string> = {
  goal: "focus_goals",
  project: "focus_projects",
  task: "focus_tasks",
  taskSession: "focus_task_sessions",
  plannerEntry: "focus_planner_entries",
  scheduleSettings: "focus_schedule_settings",
};

const COLUMNS: Record<SyncEntityType, readonly string[]> = {
  goal: ["id","user_id","title","description","category","status","target_date","progress_mode","progress_percent","created_at","updated_at"],
  project: ["id","user_id","goal_id","name","description","status","target_date","created_at","updated_at"],
  task: ["id","user_id","project_id","goal_id","title","description","category","priority","estimated_minutes","planned_minutes","due_date","completion_criteria","status","scheduled_date","scheduled_start","scheduled_end","is_locked","completed_at","created_at","updated_at"],
  taskSession: ["id","user_id","task_id","started_at","ended_at","status","elapsed_seconds","focus_seconds","last_resumed_at","session_day","created_at","updated_at"],
  plannerEntry: ["id","user_id","task_id","horizon","period_start","period_end","note","created_at","updated_at"],
  scheduleSettings: ["id","user_id","mode","day_start","day_end","daily_target_minutes","break_minutes","updated_at"],
};

const FIELD_NAMES: Record<SyncEntityType, readonly string[]> = {
  goal: ["id","userId","title","description","category","status","targetDate","progressMode","progressPercent","createdAt","updatedAt"],
  project: ["id","userId","goalId","name","description","status","targetDate","createdAt","updatedAt"],
  task: ["id","userId","projectId","goalId","title","description","category","priority","estimatedMinutes","plannedMinutes","dueDate","completionCriteria","status","scheduledDate","scheduledStart","scheduledEnd","isLocked","completedAt","createdAt","updatedAt"],
  taskSession: ["id","userId","taskId","startedAt","endedAt","status","elapsedSeconds","focusSeconds","lastResumedAt","sessionDay","createdAt","updatedAt"],
  plannerEntry: ["id","userId","taskId","horizon","periodStart","periodEnd","note","createdAt","updatedAt"],
  scheduleSettings: ["id","userId","mode","dayStart","dayEnd","dailyTargetMinutes","breakMinutes","updatedAt"],
};

function toSqlValues(entity: SyncEntityType, record: SyncRecord): unknown[] {
  const r = record as unknown as Record<string, unknown>;
  const sync = record.sync;
  const values = FIELD_NAMES[entity].map((key) => (key === "isLocked" ? (r[key] ? 1 : 0) : r[key] ?? null));
  return [...values, sync.serverVersion, sync.localRevision, sync.updatedAt, sync.deletedAt, sync.deviceId];
}

function fromSqlRow<T extends SyncRecord>(entity: SyncEntityType, row: SqlRow): T {
  const result: Record<string, unknown> = {};
  const cols = COLUMNS[entity];
  const fields = FIELD_NAMES[entity];
  for (let i = 0; i < cols.length; i += 1) {
    const col = cols[i];
    const key = fields[i];
    result[key] = col === "is_locked" ? Boolean(row[col]) : row[col];
  }
  result.sync = {
    serverVersion: Number(row.server_version ?? 0),
    localRevision: Number(row.local_revision ?? 0),
    updatedAt: String(row.sync_updated_at),
    deletedAt: row.deleted_at === null ? null : String(row.deleted_at),
    deviceId: String(row.device_id),
  };
  return result as T;
}

export interface SQLiteStorageRepositoryOptions {
  deviceId: string;
  entity: SyncEntityType;
  createId: () => string;
  now?: () => Date;
}

/** SQLite repository using normalized entity tables and a transactional sync outbox. */
export class SQLiteLocalRepository<T extends SyncRecord> implements SyncOutbox<T>, SyncCursorStore {
  private readonly entity: SyncEntityType;
  private readonly deviceId: string;
  private readonly createId: () => string;
  private readonly now: () => Date;
  private queue: Promise<void> = Promise.resolve();

  constructor(options: SQLiteStorageRepositoryOptions) {
    this.entity = options.entity;
    this.deviceId = options.deviceId;
    this.createId = options.createId;
    this.now = options.now ?? (() => new Date());
  }

  private serialize<R>(work: () => Promise<R>): Promise<R> {
    const result = this.queue.then(work, work);
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }

  private async writeRecord(record: T, operation: "upsert" | "delete", enqueue = true): Promise<void> {
    const db = await getAppDatabase();
    const table = TABLES[this.entity];
    const columns = [...COLUMNS[this.entity], "server_version","local_revision","sync_updated_at","deleted_at","device_id"];
    const values = toSqlValues(this.entity, record);
    const updates = columns.filter((column) => column !== "id").map((column) => `${column}=excluded.${column}`).join(",");
    await db.runAsync(
      `INSERT INTO ${table} (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
      ...(values as (string | number | null)[]),
    );
    if (enqueue) {
      await db.runAsync(
        "INSERT INTO focus_sync_outbox(operation_id,entity,entity_id,operation,payload,base_version,created_at,device_id,attempts) VALUES(?,?,?,?,?,?,?,?,0)",
        this.createId(), this.entity, record.id, operation,
        operation === "upsert" ? JSON.stringify(record) : null,
        record.sync.serverVersion, this.now().toISOString(), this.deviceId,
      );
    }
  }

  async getById(id: string): Promise<T | null> {
    await this.queue;
    const db = await getAppDatabase();
    const row = await db.getFirstAsync<SqlRow>(`SELECT * FROM ${TABLES[this.entity]} WHERE id=? AND deleted_at IS NULL`, id);
    return row ? fromSqlRow<T>(this.entity, row) : null;
  }

  async getAll(): Promise<T[]> {
    await this.queue;
    const db = await getAppDatabase();
    const orderBy = this.entity === "scheduleSettings" ? "updated_at DESC" : "created_at DESC";
    const rows = await db.getAllAsync<SqlRow>(`SELECT * FROM ${TABLES[this.entity]} WHERE deleted_at IS NULL ORDER BY ${orderBy}`);
    return rows.map((row) => fromSqlRow<T>(this.entity, row));
  }

  async upsert(record: T): Promise<T> {
    return this.serialize(async () => {
      const db = await getAppDatabase();
      const table = TABLES[this.entity];
      const previousRow = await db.getFirstAsync<SqlRow>(`SELECT * FROM ${table} WHERE id=?`, record.id);
      const previous = previousRow ? fromSqlRow<T>(this.entity, previousRow) : null;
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
      await db.withTransactionAsync(async () => {
        await this.writeRecord(next, "upsert");
      });
      return next;
    });
  }

  async softDelete(id: string): Promise<void> {
    return this.serialize(async () => {
      const db = await getAppDatabase();
      const existingRow = await db.getFirstAsync<SqlRow>(`SELECT * FROM ${TABLES[this.entity]} WHERE id=? AND deleted_at IS NULL`, id);
      if (!existingRow) return;
      const existing = fromSqlRow<T>(this.entity, existingRow);
      const timestamp = this.now().toISOString();
      const deleted = {
        ...existing,
        sync: {
          ...existing.sync,
          localRevision: existing.sync.localRevision + 1,
          updatedAt: timestamp,
          deletedAt: timestamp,
          deviceId: this.deviceId,
        },
      } as T;
      await db.withTransactionAsync(async () => {
        await this.writeRecord(deleted, "delete");
      });
    });
  }

  async enqueue(operation: SyncOperation<T>): Promise<void> {
    if (operation.entity !== this.entity) throw new Error(`Cannot enqueue ${operation.entity} in ${this.entity} repository`);
    return this.serialize(async () => {
      const db = await getAppDatabase();
      await db.runAsync(
        "INSERT OR IGNORE INTO focus_sync_outbox(operation_id,entity,entity_id,operation,payload,base_version,created_at,device_id,attempts) VALUES(?,?,?,?,?,?,?,?,?)",
        operation.operationId, operation.entity, operation.entityId, operation.operation,
        operation.payload === null ? null : JSON.stringify(operation.payload), operation.baseVersion,
        operation.createdAt, operation.deviceId, operation.attempts,
      );
    });
  }

  async peek(limit: number): Promise<SyncOperation<T>[]> {
    await this.queue;
    const db = await getAppDatabase();
    const rows = await db.getAllAsync<SqlRow>("SELECT * FROM focus_sync_outbox WHERE entity=? ORDER BY created_at LIMIT ?", this.entity, Math.max(0, limit));
    return rows.map((row) => ({
      operationId: String(row.operation_id),
      entity: this.entity,
      entityId: String(row.entity_id),
      operation: row.operation as "upsert" | "delete",
      payload: row.payload ? (JSON.parse(String(row.payload)) as T) : null,
      baseVersion: row.base_version === null ? null : Number(row.base_version),
      createdAt: String(row.created_at),
      deviceId: String(row.device_id),
      attempts: Number(row.attempts),
    }));
  }

  async acknowledge(acks: SyncAcknowledgement[]): Promise<void> {
    return this.serialize(async () => {
      const db = await getAppDatabase();
      await db.withTransactionAsync(async () => {
        for (const ack of acks) {
          await db.runAsync("DELETE FROM focus_sync_outbox WHERE operation_id=? AND entity=?", ack.operationId, this.entity);
          await db.runAsync(`UPDATE ${TABLES[this.entity]} SET server_version=MAX(server_version,?) WHERE id=?`, ack.serverVersion, ack.entityId);
        }
      });
    });
  }

  async recordFailure(operationId: string, attempts: number): Promise<void> {
    const db = await getAppDatabase();
    await db.runAsync("UPDATE focus_sync_outbox SET attempts=? WHERE operation_id=?", attempts, operationId);
  }

  async getCursor(): Promise<string | null> {
    const db = await getAppDatabase();
    const row = await db.getFirstAsync<{ cursor: string | null }>("SELECT cursor FROM focus_sync_state WHERE entity=?", this.entity);
    return row?.cursor ?? null;
  }

  async setCursor(cursor: string): Promise<void> {
    const db = await getAppDatabase();
    await db.runAsync("INSERT INTO focus_sync_state(entity,cursor) VALUES(?,?) ON CONFLICT(entity) DO UPDATE SET cursor=excluded.cursor", this.entity, cursor);
  }

  async applyRemote(record: T): Promise<void> {
    return this.serialize(async () => {
      const db = await getAppDatabase();
      const pending = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM focus_sync_outbox WHERE entity=? AND entity_id=?", this.entity, record.id);
      if ((pending?.count ?? 0) > 0) return;
      const localRow = await db.getFirstAsync<SqlRow>(`SELECT * FROM ${TABLES[this.entity]} WHERE id=?`, record.id);
      const local = localRow ? fromSqlRow<T>(this.entity, localRow) : null;
      if (local && local.sync.serverVersion > record.sync.serverVersion) return;
      const remote = { ...record, sync: { ...record.sync, localRevision: local?.sync.localRevision ?? 0 } } as T;
      await this.writeRecord(remote, record.sync.deletedAt ? "delete" : "upsert", false);
    });
  }

  async applyRemoteTombstone(entityId: string, serverVersion: number, deletedAt: string, updatedAt: string): Promise<void> {
    return this.serialize(async () => {
      const db = await getAppDatabase();
      const pending = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM focus_sync_outbox WHERE entity=? AND entity_id=?", this.entity, entityId);
      if ((pending?.count ?? 0) > 0) return;
      await db.runAsync(
        `UPDATE ${TABLES[this.entity]} SET deleted_at=?, server_version=MAX(server_version,?), sync_updated_at=? WHERE id=?`,
        deletedAt, serverVersion, updatedAt, entityId,
      );
    });
  }
}

import assert from "node:assert/strict";
import test from "node:test";
import { createSyncDatabase } from "./db.ts";
import { SyncRepository } from "./repository.ts";
import { SyncService } from "./service.ts";

test("sync service pushes idempotently, resolves session conflicts, and pulls incrementally", () => {
  const db = createSyncDatabase(":memory:");
  const service = new SyncService(new SyncRepository(db));

  const push1 = service.pushOperations("user-1", "desktop-1", [
    {
      operationId: "op-1",
      entity: "task",
      entityId: "task-1",
      operation: "upsert",
      payload: { id: "task-1", title: "Ship sync", status: "todo", sync: { updatedAt: "2026-12-17T10:00:00Z" } },
      baseVersion: 0,
      createdAt: "2026-12-17T10:00:00Z",
      deviceId: "desktop-1",
      attempts: 0,
    },
    {
      operationId: "op-2",
      entity: "taskSession",
      entityId: "sess-1",
      operation: "upsert",
      payload: { id: "sess-1", taskId: "task-1", status: "completed", elapsedSeconds: 300, focusSeconds: 300 },
      baseVersion: 0,
      createdAt: "2026-12-17T10:05:00Z",
      deviceId: "desktop-1",
      attempts: 0,
    },
  ]);

  assert.equal(push1.acknowledgements.length, 2);
  assert.equal(push1.conflicts.length, 0);

  // Idempotent retry
  const retry = service.pushOperations("user-1", "desktop-1", [
    {
      operationId: "op-1",
      entity: "task",
      entityId: "task-1",
      operation: "upsert",
      payload: { id: "task-1", title: "Ship sync" },
      baseVersion: 0,
      createdAt: "2026-12-17T10:00:00Z",
      deviceId: "desktop-1",
      attempts: 1,
    },
  ]);
  assert.equal(retry.acknowledgements[0].serverVersion, 1);

  // Conflicting session from mobile with stale baseVersion=0 stays completed and preserves max elapsedSeconds
  const push2 = service.pushOperations("user-1", "mobile-1", [
    {
      operationId: "op-3",
      entity: "taskSession",
      entityId: "sess-1",
      operation: "upsert",
      payload: { id: "sess-1", taskId: "task-1", status: "paused", elapsedSeconds: 420, focusSeconds: 420 },
      baseVersion: 0,
      createdAt: "2026-12-17T10:06:00Z",
      deviceId: "mobile-1",
      attempts: 0,
    },
  ]);
  assert.equal(push2.conflicts.length, 1);
  assert.equal((push2.resolvedChanges[0].payload as Record<string, unknown>).status, "completed");
  assert.equal((push2.resolvedChanges[0].payload as Record<string, unknown>).elapsedSeconds, 420);

  const pull = service.pullChanges("user-1", null);
  assert.equal(pull.changes.length, 3);
  assert.equal(pull.nextCursor, "3");
});

import assert from "node:assert/strict";
import test from "node:test";
import type { FocusTask } from "@repo/types";
import {
  createAppBlockPolicyState,
  evaluateAppBlockPolicy,
} from "./app-blocking-policy";

const date = "2026-12-13";
const task = (id: string, start: string, status: FocusTask["status"] = "todo") =>
  ({
    id,
    status,
    scheduledDate: date,
    scheduledStart: start,
  }) satisfies Pick<FocusTask, "id" | "status" | "scheduledDate" | "scheduledStart">;

test("arms before the first scheduled task start", () => {
  const result = evaluateAppBlockPolicy({
    state: createAppBlockPolicyState(date, ["com.example.social"]),
    tasks: [task("a", "09:00")],
    now: new Date(2026, 11, 13, 8, 59),
  });
  assert.equal(result.status, "armed");
  assert.equal(result.activatedAt, null);
});

test("activates at the first scheduled task start", () => {
  const result = evaluateAppBlockPolicy({
    state: createAppBlockPolicyState(date, ["com.example.social"]),
    tasks: [task("a", "09:00"), task("b", "11:00")],
    now: new Date(2026, 11, 13, 9, 0),
  });
  assert.equal(result.status, "active");
  assert.ok(result.activatedAt);
});

test("keeps an active block until every daily task is completed", () => {
  const active = {
    ...createAppBlockPolicyState(date, ["com.example.social"]),
    status: "active" as const,
    activatedAt: new Date(2026, 11, 13, 9, 0).toISOString(),
  };
  const partial = evaluateAppBlockPolicy({
    state: active,
    tasks: [task("a", "09:00", "completed"), task("b", "11:00", "todo")],
    now: new Date(2026, 11, 13, 12, 0),
  });
  assert.equal(partial.status, "active");

  const complete = evaluateAppBlockPolicy({
    state: active,
    tasks: [task("a", "09:00", "completed"), task("b", "11:00", "completed")],
    now: new Date(2026, 11, 13, 12, 0),
  });
  assert.equal(complete.status, "released");
  assert.ok(complete.releasedAt);
});

test("does not activate when all tasks were completed before the start time", () => {
  const result = evaluateAppBlockPolicy({
    state: createAppBlockPolicyState(date, ["com.example.social"]),
    tasks: [task("a", "09:00", "completed")],
    now: new Date(2026, 11, 13, 8, 0),
  });
  assert.equal(result.status, "released");
});

test("keeps a moved task in the activation snapshot until it is completed", () => {
  const active = {
    ...createAppBlockPolicyState(date, ["com.example.social"]),
    status: "active" as const,
    requiredTaskIds: ["a", "b"],
    activatedAt: new Date(2026, 11, 13, 9, 0).toISOString(),
  };
  const moved = evaluateAppBlockPolicy({
    state: active,
    tasks: [
      task("a", "09:00", "completed"),
      { ...task("b", "11:00", "todo"), scheduledDate: "2026-12-14" },
    ],
    now: new Date(2026, 11, 13, 13, 0),
  });
  assert.equal(moved.status, "active");
  const completed = evaluateAppBlockPolicy({
    state: moved,
    tasks: [
      task("a", "09:00", "completed"),
      { ...task("b", "11:00", "completed"), scheduledDate: "2026-12-14" },
    ],
    now: new Date(2026, 11, 13, 14, 0),
  });
  assert.equal(completed.status, "released");
});

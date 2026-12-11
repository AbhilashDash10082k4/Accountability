import type { SyncOperation } from "@repo/types";

export interface SyncOutbox {
  enqueue(operation: SyncOperation): Promise<void>;
  peek(limit: number): Promise<SyncOperation[]>;
  acknowledge(operationIds: string[]): Promise<void>;
  recordFailure(operationId: string, attempts: number): Promise<void>;
}

export interface SyncCursorStore {
  getCursor(): Promise<string | null>;
  setCursor(cursor: string): Promise<void>;
}

export interface SyncConflict<T = unknown> {
  entity: SyncOperation["entity"];
  entityId: string;
  local: T;
  remote: T;
  localVersion: number;
  remoteVersion: number;
}

export type ConflictResolution<T> =
  | { strategy: "accept_remote"; value: T }
  | { strategy: "keep_local"; value: T }
  | { strategy: "merge"; value: T }
  | { strategy: "manual"; value: null };

export interface SyncTransport {
  push(operations: SyncOperation[]): Promise<{
    acknowledgedOperationIds: string[];
    conflicts: SyncConflict[];
  }>;
  pull(cursor: string | null): Promise<{
    changes: SyncOperation[];
    nextCursor: string | null;
  }>;
}

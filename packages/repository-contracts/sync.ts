import type { SyncChange, SyncEntityType, SyncOperation } from "@repo/types";

export interface SyncAcknowledgement {
  operationId: string;
  entity: SyncEntityType;
  entityId: string;
  serverVersion: number;
  acknowledgedAt: string;
}

export interface SyncOutbox<TPayload = unknown> {
  enqueue(operation: SyncOperation<TPayload>): Promise<void>;
  peek(limit: number): Promise<SyncOperation<TPayload>[]>;
  acknowledge(acknowledgements: SyncAcknowledgement[]): Promise<void>;
  recordFailure(operationId: string, attempts: number): Promise<void>;
}

export interface SyncCursorStore {
  getCursor(): Promise<string | null>;
  setCursor(cursor: string): Promise<void>;
}

export interface SyncConflict<T = unknown> {
  entity: SyncEntityType;
  entityId: string;
  local: T;
  remote: T;
  localServerVersion: number;
  remoteServerVersion: number;
}

export type ConflictResolution<T> =
  | { strategy: "accept_remote"; value: T }
  | { strategy: "keep_local"; value: T }
  | { strategy: "merge"; value: T }
  | { strategy: "manual"; value: null };

export interface SyncTransport {
  push(operations: SyncOperation[]): Promise<{
    acknowledgements: SyncAcknowledgement[];
    conflicts: SyncConflict[];
    resolvedChanges?: SyncChange[];
  }>;
  pull(cursor: string | null): Promise<{
    changes: SyncChange[];
    nextCursor: string | null;
  }>;
}

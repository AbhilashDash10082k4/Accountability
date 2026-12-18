/**
 * Transport-neutral remote data gateway.
 * The app-specific adapter wraps Supabase; this package does not instantiate
 * clients, read environment variables, or own authentication.
 */
export type RemoteTable =
  | "goals"
  | "projects"
  | "tasks"
  | "task_sessions"
  | "planner_entries"
  | "sync_changes";

type ComparisonFilter = {
  column: string;
  operator: "eq" | "neq" | "gt" | "gte" | "lt" | "lte";
  value: string | number | boolean | null;
};

type IsFilter = {
  column: string;
  operator: "is";
  value: null | boolean;
};

export type RemoteFilter = ComparisonFilter | IsFilter;

export interface RemoteDataGateway {
  select<T>(table: RemoteTable, filters: readonly RemoteFilter[]): Promise<T[]>;
  upsert<T>(table: RemoteTable, rows: readonly T[], conflictColumns: readonly string[]): Promise<void>;
  update<T>(table: RemoteTable, values: Partial<T>, filters: readonly RemoteFilter[]): Promise<void>;
  delete(table: RemoteTable, filters: readonly RemoteFilter[]): Promise<void>;
}

export interface ApiClient {
  readonly data: RemoteDataGateway;
}

export function createApiClient(data: RemoteDataGateway): ApiClient {
  return { data };
}

import type {
  RemoteDataGateway,
  RemoteFilter,
  RemoteTable,
} from "@repo/api-client";
import { supabase } from "@/lib/supabase";

interface SupabaseResult<T> {
  data: T | null;
  error: { message: string } | null;
}

interface SupabaseQuery extends PromiseLike<SupabaseResult<unknown>> {
  select(columns?: string): SupabaseQuery;
  eq(column: string, value: unknown): SupabaseQuery;
  neq(column: string, value: unknown): SupabaseQuery;
  gt(column: string, value: unknown): SupabaseQuery;
  gte(column: string, value: unknown): SupabaseQuery;
  lt(column: string, value: unknown): SupabaseQuery;
  lte(column: string, value: unknown): SupabaseQuery;
  is(column: string, value: null | boolean): SupabaseQuery;
  upsert(rows: readonly unknown[], options?: { onConflict?: string }): SupabaseQuery;
  update(values: Record<string, unknown>): SupabaseQuery;
  delete(): SupabaseQuery;
}

interface SupabaseClientLike {
  from(table: string): SupabaseQuery;
}

function applyFilters(query: SupabaseQuery, filters: readonly RemoteFilter[]): SupabaseQuery {
  return filters.reduce((current, filter) => {
    switch (filter.operator) {
      case "eq": return current.eq(filter.column, filter.value);
      case "neq": return current.neq(filter.column, filter.value);
      case "gt": return current.gt(filter.column, filter.value);
      case "gte": return current.gte(filter.column, filter.value);
      case "lt": return current.lt(filter.column, filter.value);
      case "lte": return current.lte(filter.column, filter.value);
      case "is": return current.is(filter.column, filter.value as null | boolean);
    }
  }, query);
}

function throwOnError(error: SupabaseResult<unknown>["error"]): void {
  if (error) throw new Error(`Supabase request failed: ${error.message}`);
}

/**
 * Supabase/PostgREST adapter for the shared remote gateway.
 * It uses the user's authenticated client session and relies on RLS.
 * It must only be used after the FocusOS sync tables and policies are migrated.
 */
export function createSupabaseDataGateway(
  client: SupabaseClientLike = supabase as unknown as SupabaseClientLike,
): RemoteDataGateway {
  return {
    async select<T>(table: RemoteTable, filters: readonly RemoteFilter[]): Promise<T[]> {
      const response = await applyFilters(client.from(table).select("*"), filters);
      throwOnError(response.error);
      return (response.data ?? []) as T[];
    },

    async upsert<T>(
      table: RemoteTable,
      rows: readonly T[],
      conflictColumns: readonly string[],
    ): Promise<void> {
      const query = conflictColumns.length
        ? client.from(table).upsert(rows, { onConflict: conflictColumns.join(",") })
        : client.from(table).upsert(rows);
      const response = await query;
      throwOnError(response.error);
    },

    async update<T>(
      table: RemoteTable,
      values: Partial<T>,
      filters: readonly RemoteFilter[],
    ): Promise<void> {
      const response = await applyFilters(
        client.from(table).update(values as Record<string, unknown>),
        filters,
      );
      throwOnError(response.error);
    },

    async delete(table: RemoteTable, filters: readonly RemoteFilter[]): Promise<void> {
      const response = await applyFilters(client.from(table).delete(), filters);
      throwOnError(response.error);
    },
  };
}

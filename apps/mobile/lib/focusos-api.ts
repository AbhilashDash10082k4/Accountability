import { createApiClient } from "@repo/api-client";
import { createSupabaseDataGateway } from "./supabase-data-gateway";

/**
 * Remote gateway for FocusOS sync only. Local repositories remain the source
 * of truth for reads/writes; invoke this gateway from the future sync engine.
 */
export const focusosApi = createApiClient(createSupabaseDataGateway());

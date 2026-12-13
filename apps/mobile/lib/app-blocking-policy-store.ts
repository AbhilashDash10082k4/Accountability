import type { AppBlockPolicyState } from "@repo/domain";
import { getAppDatabase } from "./database/app-database";

interface PolicyRow {
  selected_app_ids: string;
  status: AppBlockPolicyState["status"];
  activated_at: string | null;
  released_at: string | null;
}

export async function getDailyAppBlockPolicy(
  userId: string,
  date: string,
): Promise<AppBlockPolicyState | null> {
  const db = await getAppDatabase();
  const row = await db.getFirstAsync<PolicyRow>(
    "SELECT selected_app_ids,status,activated_at,released_at FROM focus_app_blocking_policy WHERE user_id=? AND policy_date=?",
    userId,
    date,
  );
  if (!row) return null;
  let selectedAppIds: string[];
  try {
    const parsed: unknown = JSON.parse(row.selected_app_ids);
    selectedAppIds = Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    selectedAppIds = [];
  }
  return {
    date,
    selectedAppIds,
    status: row.status,
    activatedAt: row.activated_at,
    releasedAt: row.released_at,
  };
}

export async function saveDailyAppBlockPolicy(
  userId: string,
  state: AppBlockPolicyState,
): Promise<void> {
  const db = await getAppDatabase();
  await db.runAsync(
    `INSERT INTO focus_app_blocking_policy
      (user_id,policy_date,selected_app_ids,status,activated_at,released_at,updated_at)
     VALUES(?,?,?,?,?,?,?)
     ON CONFLICT(user_id,policy_date) DO UPDATE SET
      selected_app_ids=excluded.selected_app_ids,status=excluded.status,
      activated_at=excluded.activated_at,released_at=excluded.released_at,
      updated_at=excluded.updated_at`,
    userId,
    state.date,
    JSON.stringify(state.selectedAppIds),
    state.status,
    state.activatedAt,
    state.releasedAt,
    new Date().toISOString(),
  );
}

import * as SQLite from "expo-sqlite";

const DATABASE_NAME = "accountability.db";
let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getAppDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME).then(async (db) => {
      await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY NOT NULL,
          applied_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS focus_goals (
          id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, title TEXT NOT NULL,
          description TEXT, category TEXT NOT NULL, status TEXT NOT NULL,
          target_date TEXT, progress_mode TEXT NOT NULL, progress_percent INTEGER NOT NULL,
          created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
          server_version INTEGER NOT NULL DEFAULT 0, local_revision INTEGER NOT NULL DEFAULT 0,
          sync_updated_at TEXT NOT NULL, deleted_at TEXT, device_id TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_focus_goals_user_status ON focus_goals(user_id,status);

        CREATE TABLE IF NOT EXISTS focus_projects (
          id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, goal_id TEXT,
          name TEXT NOT NULL, description TEXT, status TEXT NOT NULL, target_date TEXT,
          created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
          server_version INTEGER NOT NULL DEFAULT 0, local_revision INTEGER NOT NULL DEFAULT 0,
          sync_updated_at TEXT NOT NULL, deleted_at TEXT, device_id TEXT NOT NULL,
          FOREIGN KEY(goal_id) REFERENCES focus_goals(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_focus_projects_user_goal ON focus_projects(user_id,goal_id);
        CREATE INDEX IF NOT EXISTS idx_focus_projects_target ON focus_projects(target_date);

        CREATE TABLE IF NOT EXISTS focus_tasks (
          id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, project_id TEXT, goal_id TEXT,
          title TEXT NOT NULL, description TEXT, category TEXT NOT NULL, priority TEXT NOT NULL,
          estimated_minutes INTEGER NOT NULL, planned_minutes INTEGER NOT NULL, due_date TEXT,
          completion_criteria TEXT, status TEXT NOT NULL, scheduled_date TEXT,
          scheduled_start TEXT, scheduled_end TEXT, is_locked INTEGER NOT NULL DEFAULT 0,
          completed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
          server_version INTEGER NOT NULL DEFAULT 0, local_revision INTEGER NOT NULL DEFAULT 0,
          sync_updated_at TEXT NOT NULL, deleted_at TEXT, device_id TEXT NOT NULL,
          FOREIGN KEY(project_id) REFERENCES focus_projects(id) ON DELETE SET NULL,
          FOREIGN KEY(goal_id) REFERENCES focus_goals(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_focus_tasks_user_day ON focus_tasks(user_id,scheduled_date,status);
        CREATE INDEX IF NOT EXISTS idx_focus_tasks_project ON focus_tasks(project_id);
        CREATE INDEX IF NOT EXISTS idx_focus_tasks_goal ON focus_tasks(goal_id);
        CREATE INDEX IF NOT EXISTS idx_focus_tasks_due ON focus_tasks(due_date,status);

        CREATE TABLE IF NOT EXISTS focus_task_sessions (
          id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, task_id TEXT NOT NULL,
          started_at TEXT NOT NULL, ended_at TEXT, status TEXT NOT NULL,
          elapsed_seconds INTEGER NOT NULL, focus_seconds INTEGER NOT NULL,
          last_resumed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
          server_version INTEGER NOT NULL DEFAULT 0, local_revision INTEGER NOT NULL DEFAULT 0,
          sync_updated_at TEXT NOT NULL, deleted_at TEXT, device_id TEXT NOT NULL,
          FOREIGN KEY(task_id) REFERENCES focus_tasks(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_focus_sessions_task ON focus_task_sessions(task_id,started_at);
        CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_status ON focus_task_sessions(user_id,status);

        CREATE TABLE IF NOT EXISTS focus_planner_entries (
          id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, task_id TEXT NOT NULL,
          horizon TEXT NOT NULL, period_start TEXT NOT NULL, period_end TEXT, note TEXT,
          created_at TEXT NOT NULL, server_version INTEGER NOT NULL DEFAULT 0,
          local_revision INTEGER NOT NULL DEFAULT 0, sync_updated_at TEXT NOT NULL,
          deleted_at TEXT, device_id TEXT NOT NULL,
          FOREIGN KEY(task_id) REFERENCES focus_tasks(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_focus_planner_period ON focus_planner_entries(user_id,horizon,period_start);

        CREATE TABLE IF NOT EXISTS focus_sync_outbox (
          operation_id TEXT PRIMARY KEY NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
          operation TEXT NOT NULL, payload TEXT, base_version INTEGER, created_at TEXT NOT NULL,
          device_id TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_focus_outbox_entity ON focus_sync_outbox(entity,entity_id,created_at);
        CREATE TABLE IF NOT EXISTS focus_sync_state (
          entity TEXT PRIMARY KEY NOT NULL, cursor TEXT
        );
        CREATE TABLE IF NOT EXISTS focus_app_blocking_policy (
          user_id TEXT NOT NULL, policy_date TEXT NOT NULL, selected_app_ids TEXT NOT NULL,
          required_task_ids TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL, activated_at TEXT, released_at TEXT, updated_at TEXT NOT NULL,
          PRIMARY KEY(user_id, policy_date)
        );
        INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES (1,datetime('now'));
      `);
      const policyColumns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(focus_app_blocking_policy)");
      if (!policyColumns.some((column) => column.name === "required_task_ids")) {
        await db.execAsync("ALTER TABLE focus_app_blocking_policy ADD COLUMN required_task_ids TEXT NOT NULL DEFAULT '[]'");
      }
      return db;
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

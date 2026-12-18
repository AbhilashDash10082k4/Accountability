//! SQLite storage layer.
//! Meaning: opens the per-user FocusOS database, configures low-overhead local
//! persistence, creates/updates schema and indexes, and contains schema tests.
//! Connected files: called by src-tauri/src/lib.rs during app startup; the
//! connection is shared through AppState and used by commands/mod.rs. Schema
//! records are represented in models/mod.rs; scheduler.rs uses task records.
use rusqlite::Connection;
use std::path::Path;

/// Opens the local SQLite file, applies safe performance pragmas and migrates schema v3 to v4.
pub fn open_database(path: &Path) -> Result<Connection, rusqlite::Error> {
    let connection = Connection::open(path)?;
    connection.pragma_update(None, "foreign_keys", "ON")?;
    connection.pragma_update(None, "journal_mode", "WAL")?;
    connection.pragma_update(None, "synchronous", "NORMAL")?;
    connection.pragma_update(None, "cache_size", -2000_i64)?;
    connection.pragma_update(None, "temp_store", "MEMORY")?;
    connection.busy_timeout(std::time::Duration::from_secs(5))?;
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS app_meta (
            key TEXT PRIMARY KEY NOT NULL,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        INSERT OR IGNORE INTO app_meta (key, value) VALUES ('schema_version', '4');

        CREATE TABLE IF NOT EXISTS goals (
            id TEXT PRIMARY KEY NOT NULL,
            title TEXT NOT NULL,
            description TEXT,
            category TEXT NOT NULL DEFAULT 'Personal',
            status TEXT NOT NULL DEFAULT 'active',
            target_date TEXT,
            progress_mode TEXT NOT NULL DEFAULT 'manual',
            progress_percent INTEGER NOT NULL DEFAULT 0 CHECK(progress_percent BETWEEN 0 AND 100),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY NOT NULL,
            goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL,
            name TEXT NOT NULL,
            description TEXT,
            status TEXT NOT NULL DEFAULT 'active',
            target_date TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY NOT NULL,
            project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
            goal_id TEXT REFERENCES goals(id) ON DELETE SET NULL,
            title TEXT NOT NULL,
            description TEXT,
            category TEXT NOT NULL DEFAULT 'General',
            priority TEXT NOT NULL DEFAULT 'P2' CHECK(priority IN ('P0','P1','P2','P3')),
            estimated_minutes INTEGER NOT NULL DEFAULT 60 CHECK(estimated_minutes > 0),
            planned_minutes INTEGER NOT NULL DEFAULT 0 CHECK(planned_minutes >= 0),
            due_date TEXT,
            completion_criteria TEXT,
            status TEXT NOT NULL DEFAULT 'todo',
            scheduled_date TEXT,
            scheduled_start TEXT,
            scheduled_end TEXT,
            is_locked INTEGER NOT NULL DEFAULT 0,
            completed_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS schedule_settings (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            mode TEXT NOT NULL DEFAULT 'manual',
            day_start TEXT NOT NULL DEFAULT '09:00',
            day_end TEXT NOT NULL DEFAULT '18:00',
            daily_target_minutes INTEGER NOT NULL DEFAULT 360,
            break_minutes INTEGER NOT NULL DEFAULT 10
        );
        INSERT OR IGNORE INTO schedule_settings (id) VALUES (1);

        CREATE TABLE IF NOT EXISTS task_sessions (
            id TEXT PRIMARY KEY NOT NULL,
            task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
            started_at TEXT NOT NULL,
            ended_at TEXT,
            last_resumed_at TEXT,
            status TEXT NOT NULL DEFAULT 'active',
            elapsed_seconds INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            session_day TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS task_plan_entries (
            id TEXT PRIMARY KEY NOT NULL,
            task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
            horizon TEXT NOT NULL CHECK(horizon IN ('week','month','year','long_term')),
            period_start TEXT NOT NULL,
            period_end TEXT,
            note TEXT,
            created_at TEXT NOT NULL,
            UNIQUE(task_id, horizon, period_start)
        );

        CREATE INDEX IF NOT EXISTS idx_tasks_status_priority ON tasks(status, priority, due_date);
        CREATE INDEX IF NOT EXISTS idx_tasks_schedule ON tasks(scheduled_date, scheduled_start);
        CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
        CREATE INDEX IF NOT EXISTS idx_tasks_completed_at ON tasks(completed_at);
        CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id, status);
        CREATE INDEX IF NOT EXISTS idx_tasks_goal ON tasks(goal_id);
        CREATE INDEX IF NOT EXISTS idx_projects_goal ON projects(goal_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_task ON task_sessions(task_id, started_at DESC);
        CREATE INDEX IF NOT EXISTS idx_plan_entries_scope ON task_plan_entries(horizon, period_start, task_id);
        DROP INDEX IF EXISTS idx_one_running_session;
        CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_session ON task_sessions ((1)) WHERE status IN ('active','paused');",
    )?;

    // Existing Phase 0/1 databases predate session_day. Add it in-place rather
    // than rebuilding tables; new sessions write the user's local date directly.
    let has_session_day = {
        let mut statement = connection.prepare("PRAGMA table_info(task_sessions)")?;
        let columns = statement.query_map([], |row| row.get::<_, String>(1))?;
        columns.collect::<Result<Vec<_>, _>>()?.iter().any(|name| name == "session_day")
    };
    if !has_session_day {
        connection.execute("ALTER TABLE task_sessions ADD COLUMN session_day TEXT NOT NULL DEFAULT ''", [])?;
    }
    connection.execute(
        "UPDATE task_sessions SET session_day = date(started_at, 'localtime') WHERE session_day = ''",
        [],
    )?;
    // Older rows may be marked completed without a completion timestamp. Use
    // their last update time as a one-time best-effort historical date.
    connection.execute(
        "UPDATE tasks SET completed_at = updated_at WHERE status = 'completed' AND completed_at IS NULL",
        [],
    )?;
    connection.execute("CREATE INDEX IF NOT EXISTS idx_sessions_day ON task_sessions(session_day)", [])?;

    migrate_to_sync_v5(&connection)?;
    Ok(connection)
}

fn ensure_column(conn: &Connection, table: &str, column: &str, definition: &str) -> Result<(), rusqlite::Error> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})"))?;
    let cols = stmt.query_map([], |row| row.get::<_, String>(1))?;
    let exists = cols.collect::<Result<Vec<_>, _>>()?.iter().any(|name| name == column);
    if !exists {
        conn.execute(&format!("ALTER TABLE {table} ADD COLUMN {column} {definition}"), [])?;
    }
    Ok(())
}

fn migrate_to_sync_v5(conn: &Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "INSERT OR IGNORE INTO app_meta (key, value) VALUES ('sync_user_id', 'local-workspace');
         INSERT OR IGNORE INTO app_meta (key, value) VALUES ('sync_url', 'http://127.0.0.1:4040');
         INSERT OR IGNORE INTO app_meta (key, value) VALUES ('sync_cursor', '');
         INSERT OR IGNORE INTO app_meta (key, value) VALUES ('sync_last_at', '');

         CREATE TABLE IF NOT EXISTS sync_outbox (
             operation_id TEXT PRIMARY KEY NOT NULL,
             entity TEXT NOT NULL,
             entity_id TEXT NOT NULL,
             operation TEXT NOT NULL,
             payload TEXT,
             base_version INTEGER,
             created_at TEXT NOT NULL,
             device_id TEXT NOT NULL,
             attempts INTEGER NOT NULL DEFAULT 0
         );
         CREATE INDEX IF NOT EXISTS idx_sync_outbox_entity ON sync_outbox(entity, entity_id, created_at);

         CREATE TABLE IF NOT EXISTS sync_state (
             entity TEXT PRIMARY KEY NOT NULL,
             cursor TEXT
         );",
    )?;

    let has_device_id: i64 = conn.query_row(
        "SELECT COUNT(*) FROM app_meta WHERE key = 'device_id'",
        [],
        |row| row.get(0),
    )?;
    if has_device_id == 0 {
        let id = uuid::Uuid::new_v4().to_string();
        conn.execute("INSERT INTO app_meta (key, value) VALUES ('device_id', ?1)", [&id])?;
    }

    for table in ["goals", "projects", "tasks", "task_sessions", "task_plan_entries", "schedule_settings"] {
        ensure_column(conn, table, "user_id", "TEXT NOT NULL DEFAULT 'local-workspace'")?;
        ensure_column(conn, table, "server_version", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(conn, table, "local_revision", "INTEGER NOT NULL DEFAULT 0")?;
        ensure_column(conn, table, "sync_updated_at", "TEXT NOT NULL DEFAULT ''")?;
        ensure_column(conn, table, "deleted_at", "TEXT")?;
        ensure_column(conn, table, "device_id", "TEXT NOT NULL DEFAULT ''")?;
    }
    ensure_column(conn, "task_sessions", "focus_seconds", "INTEGER NOT NULL DEFAULT 0")?;
    ensure_column(conn, "task_sessions", "updated_at", "TEXT NOT NULL DEFAULT ''")?;
    ensure_column(conn, "task_plan_entries", "updated_at", "TEXT NOT NULL DEFAULT ''")?;
    ensure_column(conn, "schedule_settings", "updated_at", "TEXT NOT NULL DEFAULT ''")?;

    conn.execute(
        "UPDATE task_sessions SET focus_seconds = elapsed_seconds WHERE focus_seconds = 0 AND elapsed_seconds > 0",
        [],
    )?;
    conn.execute(
        "UPDATE task_sessions SET updated_at = COALESCE(ended_at, last_resumed_at, started_at) WHERE updated_at = ''",
        [],
    )?;
    conn.execute("UPDATE task_plan_entries SET updated_at = created_at WHERE updated_at = ''", [])?;
    conn.execute("UPDATE schedule_settings SET updated_at = CURRENT_TIMESTAMP WHERE updated_at = ''", [])?;

    for table in ["goals", "projects", "tasks", "task_sessions", "schedule_settings"] {
        conn.execute(&format!("UPDATE {table} SET sync_updated_at = updated_at WHERE sync_updated_at = ''"), [])?;
    }
    conn.execute("UPDATE task_plan_entries SET sync_updated_at = updated_at WHERE sync_updated_at = ''", [])?;
    conn.execute(
        "UPDATE app_meta SET value = '5', updated_at = CURRENT_TIMESTAMP WHERE key = 'schema_version'",
        [],
    )?;
    let _ = crate::sync::backfill_unsynced_records(conn);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::open_database;

    #[test]
    fn creates_core_tables_and_metadata() {
        let connection = open_database(std::path::Path::new(":memory:")).expect("open database");
        let version: String = connection
            .query_row("SELECT value FROM app_meta WHERE key = 'schema_version'", [], |row| row.get(0))
            .expect("read schema version");
        assert_eq!(version, "5");
        let count: i64 = connection
            .query_row("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('goals','projects','tasks','task_sessions','task_plan_entries')", [], |row| row.get(0))
            .expect("count tables");
        assert_eq!(count, 5);
    }
}

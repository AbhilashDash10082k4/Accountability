//! Sync outbox, remote change application, and sync configuration commands.
//! Connected files: db/mod.rs initializes sync_outbox/sync_state/app_meta;
//! commands/mod.rs calls enqueue_sync_op after local mutations; src/lib/sync.ts
//! drives HTTP push/pull using these commands.

use crate::AppState;
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Serialize)]
pub struct SyncConfig {
    pub user_id: String,
    pub device_id: String,
    pub sync_url: String,
    pub lan_sync_url: Option<String>,
    pub cursor: Option<String>,
    pub last_synced_at: Option<String>,
    pub pending_ops: i64,
}

#[derive(Debug, Deserialize)]
pub struct SyncConfigInput {
    pub user_id: Option<String>,
    pub sync_url: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct OutboxOp {
    #[serde(rename = "operationId")]
    pub operation_id: String,
    pub entity: String,
    #[serde(rename = "entityId")]
    pub entity_id: String,
    pub operation: String,
    pub payload: Option<Value>,
    #[serde(rename = "baseVersion")]
    pub base_version: Option<i64>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "deviceId")]
    pub device_id: String,
    pub attempts: i64,
}

#[derive(Debug, Deserialize)]
pub struct SyncAckInput {
    #[serde(rename = "operationId")]
    pub operation_id: String,
    pub entity: String,
    #[serde(rename = "entityId")]
    pub entity_id: String,
    #[serde(rename = "serverVersion")]
    pub server_version: i64,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct RemoteChangeInput {
    pub entity: String,
    #[serde(rename = "entityId")]
    pub entity_id: String,
    pub operation: String,
    pub payload: Option<Value>,
    #[serde(rename = "serverVersion")]
    pub server_version: i64,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
    #[serde(rename = "deletedAt")]
    pub deleted_at: Option<String>,
    #[serde(rename = "deviceId")]
    pub device_id: String,
}

fn meta_value(conn: &Connection, key: &str, default: &str) -> Result<String, String> {
    conn.query_row("SELECT value FROM app_meta WHERE key = ?1", params![key], |row| row.get(0))
        .optional()
        .map_err(|e| e.to_string())
        .map(|opt| opt.unwrap_or_else(|| default.to_string()))
}

pub fn get_device_and_user(conn: &Connection) -> Result<(String, String), String> {
    let device_id = meta_value(conn, "device_id", "")?;
    let user_id = meta_value(conn, "sync_user_id", "local-workspace")?;
    Ok((device_id, user_id))
}

fn entity_table(entity: &str) -> Result<&'static str, String> {
    match entity {
        "goal" => Ok("goals"),
        "project" => Ok("projects"),
        "task" => Ok("tasks"),
        "taskSession" => Ok("task_sessions"),
        "plannerEntry" => Ok("task_plan_entries"),
        "scheduleSettings" => Ok("schedule_settings"),
        _ => Err(format!("Unsupported sync entity: {entity}")),
    }
}

fn build_canonical_payload(conn: &Connection, entity: &str, entity_id: &str, user_id: &str, device_id: &str) -> Result<Option<(Value, i64)>, String> {
    let payload_opt: Option<(Value, i64)> = match entity {
        "goal" => conn.query_row(
            "SELECT id,title,description,category,status,target_date,progress_mode,progress_percent,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at FROM goals WHERE id=?1",
            params![entity_id],
            |r| Ok((json!({
                "id": r.get::<_, String>(0)?, "userId": user_id, "title": r.get::<_, String>(1)?,
                "description": r.get::<_, Option<String>>(2)?, "category": r.get::<_, String>(3)?,
                "status": r.get::<_, String>(4)?, "targetDate": r.get::<_, Option<String>>(5)?,
                "progressMode": r.get::<_, String>(6)?, "progressPercent": r.get::<_, i64>(7)?,
                "createdAt": r.get::<_, String>(8)?, "updatedAt": r.get::<_, String>(9)?,
                "sync": { "serverVersion": r.get::<_, i64>(10)?, "localRevision": r.get::<_, i64>(11)?, "updatedAt": r.get::<_, String>(12)?, "deletedAt": r.get::<_, Option<String>>(13)?, "deviceId": device_id }
            }), r.get::<_, i64>(10)?)),
        ).optional().map_err(|e| e.to_string())?,
        "project" => conn.query_row(
            "SELECT id,goal_id,name,description,status,target_date,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at FROM projects WHERE id=?1",
            params![entity_id],
            |r| Ok((json!({
                "id": r.get::<_, String>(0)?, "userId": user_id, "goalId": r.get::<_, Option<String>>(1)?,
                "name": r.get::<_, String>(2)?, "description": r.get::<_, Option<String>>(3)?,
                "status": r.get::<_, String>(4)?, "targetDate": r.get::<_, Option<String>>(5)?,
                "createdAt": r.get::<_, String>(6)?, "updatedAt": r.get::<_, String>(7)?,
                "sync": { "serverVersion": r.get::<_, i64>(8)?, "localRevision": r.get::<_, i64>(9)?, "updatedAt": r.get::<_, String>(10)?, "deletedAt": r.get::<_, Option<String>>(11)?, "deviceId": device_id }
            }), r.get::<_, i64>(8)?)),
        ).optional().map_err(|e| e.to_string())?,
        "task" => conn.query_row(
            "SELECT id,project_id,goal_id,title,description,category,priority,estimated_minutes,planned_minutes,due_date,completion_criteria,status,scheduled_date,scheduled_start,scheduled_end,is_locked,completed_at,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at FROM tasks WHERE id=?1",
            params![entity_id],
            |r| Ok((json!({
                "id": r.get::<_, String>(0)?, "userId": user_id, "projectId": r.get::<_, Option<String>>(1)?,
                "goalId": r.get::<_, Option<String>>(2)?, "title": r.get::<_, String>(3)?,
                "description": r.get::<_, Option<String>>(4)?, "category": r.get::<_, String>(5)?,
                "priority": r.get::<_, String>(6)?, "estimatedMinutes": r.get::<_, i64>(7)?,
                "plannedMinutes": r.get::<_, i64>(8)?, "dueDate": r.get::<_, Option<String>>(9)?,
                "completionCriteria": r.get::<_, Option<String>>(10)?, "status": r.get::<_, String>(11)?,
                "scheduledDate": r.get::<_, Option<String>>(12)?, "scheduledStart": r.get::<_, Option<String>>(13)?,
                "scheduledEnd": r.get::<_, Option<String>>(14)?, "isLocked": r.get::<_, i64>(15)? != 0,
                "completedAt": r.get::<_, Option<String>>(16)?, "createdAt": r.get::<_, String>(17)?,
                "updatedAt": r.get::<_, String>(18)?,
                "sync": { "serverVersion": r.get::<_, i64>(19)?, "localRevision": r.get::<_, i64>(20)?, "updatedAt": r.get::<_, String>(21)?, "deletedAt": r.get::<_, Option<String>>(22)?, "deviceId": device_id }
            }), r.get::<_, i64>(19)?)),
        ).optional().map_err(|e| e.to_string())?,
        "taskSession" => conn.query_row(
            "SELECT id,task_id,started_at,ended_at,status,elapsed_seconds,focus_seconds,last_resumed_at,session_day,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at FROM task_sessions WHERE id=?1",
            params![entity_id],
            |r| Ok((json!({
                "id": r.get::<_, String>(0)?, "userId": user_id, "taskId": r.get::<_, String>(1)?,
                "startedAt": r.get::<_, String>(2)?, "endedAt": r.get::<_, Option<String>>(3)?,
                "status": r.get::<_, String>(4)?, "elapsedSeconds": r.get::<_, i64>(5)?,
                "focusSeconds": r.get::<_, i64>(6)?, "lastResumedAt": r.get::<_, Option<String>>(7)?,
                "sessionDay": r.get::<_, String>(8)?, "createdAt": r.get::<_, String>(9)?,
                "updatedAt": r.get::<_, String>(10)?,
                "sync": { "serverVersion": r.get::<_, i64>(11)?, "localRevision": r.get::<_, i64>(12)?, "updatedAt": r.get::<_, String>(13)?, "deletedAt": r.get::<_, Option<String>>(14)?, "deviceId": device_id }
            }), r.get::<_, i64>(11)?)),
        ).optional().map_err(|e| e.to_string())?,
        "plannerEntry" => conn.query_row(
            "SELECT id,task_id,horizon,period_start,period_end,note,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at FROM task_plan_entries WHERE id=?1",
            params![entity_id],
            |r| Ok((json!({
                "id": r.get::<_, String>(0)?, "userId": user_id, "taskId": r.get::<_, String>(1)?,
                "horizon": r.get::<_, String>(2)?, "periodStart": r.get::<_, String>(3)?,
                "periodEnd": r.get::<_, Option<String>>(4)?, "note": r.get::<_, Option<String>>(5)?,
                "createdAt": r.get::<_, String>(6)?, "updatedAt": r.get::<_, String>(7)?,
                "sync": { "serverVersion": r.get::<_, i64>(8)?, "localRevision": r.get::<_, i64>(9)?, "updatedAt": r.get::<_, String>(10)?, "deletedAt": r.get::<_, Option<String>>(11)?, "deviceId": device_id }
            }), r.get::<_, i64>(8)?)),
        ).optional().map_err(|e| e.to_string())?,
        "scheduleSettings" => conn.query_row(
            "SELECT mode,day_start,day_end,daily_target_minutes,break_minutes,updated_at,server_version,local_revision,sync_updated_at,deleted_at FROM schedule_settings WHERE id=1",
            [],
            |r| Ok((json!({
                "id": "default", "userId": user_id, "mode": r.get::<_, String>(0)?,
                "dayStart": r.get::<_, String>(1)?, "dayEnd": r.get::<_, String>(2)?,
                "dailyTargetMinutes": r.get::<_, i64>(3)?, "breakMinutes": r.get::<_, i64>(4)?,
                "updatedAt": r.get::<_, String>(5)?,
                "sync": { "serverVersion": r.get::<_, i64>(6)?, "localRevision": r.get::<_, i64>(7)?, "updatedAt": r.get::<_, String>(8)?, "deletedAt": r.get::<_, Option<String>>(9)?, "deviceId": device_id }
            }), r.get::<_, i64>(6)?)),
        ).optional().map_err(|e| e.to_string())?,
        _ => return Err(format!("Unsupported sync entity: {entity}")),
    };
    Ok(payload_opt)
}

pub fn record_local_mutation(conn: &Connection, entity: &str, entity_id: &str, operation: &str) -> Result<(), String> {
    record_local_mutation_at(conn, entity, entity_id, operation, Utc::now().to_rfc3339())
}

fn record_local_mutation_at(conn: &Connection, entity: &str, entity_id: &str, operation: &str, stamp: String) -> Result<(), String> {
    let table = entity_table(entity)?;
    let (device_id, user_id) = get_device_and_user(conn)?;
    let where_clause = if entity == "scheduleSettings" { "id = 1".to_string() } else { "id = ?4".to_string() };
    let deleted_sql = if operation == "delete" { ", deleted_at = ?2" } else { ", deleted_at = NULL" };
    let sql = format!(
        "UPDATE {table} SET user_id = ?1, local_revision = local_revision + 1, sync_updated_at = ?2, device_id = ?3{deleted_sql} WHERE {where_clause}"
    );
    if entity == "scheduleSettings" {
        conn.execute(&sql, params![user_id, stamp, device_id]).map_err(|e| e.to_string())?;
    } else {
        conn.execute(&sql, params![user_id, stamp, device_id, entity_id]).map_err(|e| e.to_string())?;
    }

    let (payload, base_version) = match build_canonical_payload(conn, entity, entity_id, &user_id, &device_id)? {
        Some((p, v)) => (if operation == "upsert" { Some(p.to_string()) } else { None }, v),
        None => (None, 0),
    };

    conn.execute(
        "INSERT INTO sync_outbox (operation_id, entity, entity_id, operation, payload, base_version, created_at, device_id, attempts)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0)",
        params![Uuid::new_v4().to_string(), entity, entity_id, operation, payload, base_version, stamp, device_id],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

fn enqueue_all_unsynced(conn: &Connection, include_synced: bool) -> Result<(), String> {
    let filter = if include_synced { "deleted_at IS NULL" } else { "deleted_at IS NULL AND server_version = 0" };
    let base_time = Utc::now();
    let mut seq_ms = 0_i64;
    for (entity, table) in [
        ("goal", "goals"),
        ("project", "projects"),
        ("task", "tasks"),
        ("taskSession", "task_sessions"),
        ("plannerEntry", "task_plan_entries"),
    ] {
        let ids: Vec<String> = {
            let mut stmt = conn.prepare(&format!(
                "SELECT id FROM {table} WHERE {filter} AND NOT EXISTS (SELECT 1 FROM sync_outbox o WHERE o.entity = ?1 AND o.entity_id = {table}.id)"
            )).map_err(|e| e.to_string())?;
            let rows = stmt.query_map(params![entity], |r| r.get(0)).map_err(|e| e.to_string())?;
            rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?
        };
        for id in ids {
            seq_ms += 1;
            let stamp = (base_time + chrono::Duration::milliseconds(seq_ms)).to_rfc3339();
            record_local_mutation_at(conn, entity, &id, "upsert", stamp)?;
        }
    }
    let has_settings_outbox: bool = conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM sync_outbox WHERE entity='scheduleSettings' AND entity_id='default')",
        [],
        |r| r.get(0),
    ).map_err(|e| e.to_string())?;
    if !has_settings_outbox {
        let settings_ver: i64 = conn.query_row("SELECT server_version FROM schedule_settings WHERE id=1", [], |r| r.get(0)).unwrap_or(0);
        if include_synced || settings_ver == 0 {
            let stamp = (base_time + chrono::Duration::milliseconds(seq_ms + 1)).to_rfc3339();
            record_local_mutation_at(conn, "scheduleSettings", "default", "upsert", stamp)?;
        }
    }
    Ok(())
}

/// One-time backfill so records created before sync v5 enter sync_outbox in dependency order.
pub fn backfill_unsynced_records(conn: &Connection) -> Result<(), String> {
    let done = meta_value(conn, "sync_backfill_v5", "")?;
    if done == "1" {
        return Ok(());
    }
    enqueue_all_unsynced(conn, false)?;
    conn.execute(
        "INSERT INTO app_meta (key,value) VALUES ('sync_backfill_v5','1') ON CONFLICT(key) DO UPDATE SET value='1'",
        [],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

fn detect_lan_sync_url() -> Option<String> {
    let sock = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    for target in ["8.8.8.8:80", "192.168.0.1:80", "10.0.0.1:80"] {
        if sock.connect(target).is_ok() {
            if let Ok(addr) = sock.local_addr() {
                if !addr.ip().is_loopback() {
                    return Some(format!("http://{}:4040", addr.ip()));
                }
            }
        }
    }
    None
}

#[tauri::command]
pub fn get_sync_config(state: State<'_, AppState>) -> Result<SyncConfig, String> {
    let conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
    let (device_id, user_id) = get_device_and_user(&conn)?;
    let sync_url = meta_value(&conn, "sync_url", "http://127.0.0.1:4040")?;
    let cursor_raw = meta_value(&conn, "sync_cursor", "")?;
    let last_raw = meta_value(&conn, "sync_last_at", "")?;
    let pending_ops: i64 = conn.query_row("SELECT COUNT(*) FROM sync_outbox", [], |r| r.get(0)).map_err(|e| e.to_string())?;
    Ok(SyncConfig {
        user_id,
        device_id,
        sync_url,
        lan_sync_url: detect_lan_sync_url(),
        cursor: if cursor_raw.is_empty() { None } else { Some(cursor_raw) },
        last_synced_at: if last_raw.is_empty() { None } else { Some(last_raw) },
        pending_ops,
    })
}

#[tauri::command]
pub fn set_sync_config(input: SyncConfigInput, state: State<'_, AppState>) -> Result<SyncConfig, String> {
    {
        let conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
        if let Some(uid) = input.user_id.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let old_uid = meta_value(&conn, "sync_user_id", "local-workspace")?;
            conn.execute("INSERT INTO app_meta (key,value) VALUES ('sync_user_id',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", params![uid])
                .map_err(|e| e.to_string())?;
            if old_uid != uid {
                conn.execute("UPDATE app_meta SET value='' WHERE key='sync_cursor'", []).map_err(|e| e.to_string())?;
                conn.execute("DELETE FROM sync_outbox", []).map_err(|e| e.to_string())?;
                for table in ["goals", "projects", "tasks", "task_sessions", "task_plan_entries", "schedule_settings"] {
                    conn.execute(&format!("UPDATE {table} SET user_id=?1, server_version=0"), params![uid]).map_err(|e| e.to_string())?;
                }
                enqueue_all_unsynced(&conn, true)?;
            }
        }
        if let Some(url) = input.sync_url.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            conn.execute("INSERT INTO app_meta (key,value) VALUES ('sync_url',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", params![url])
                .map_err(|e| e.to_string())?;
        }
    }
    get_sync_config(state)
}

#[tauri::command]
pub fn get_pending_sync_ops(limit: i64, state: State<'_, AppState>) -> Result<Vec<OutboxOp>, String> {
    let conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
    let mut stmt = conn.prepare(
        "SELECT operation_id, entity, entity_id, operation, payload, base_version, created_at, device_id, attempts
         FROM sync_outbox ORDER BY created_at ASC LIMIT ?1",
    ).map_err(|e| e.to_string())?;
    let rows = stmt.query_map(params![limit.max(1)], |row| {
        let payload_str: Option<String> = row.get(4)?;
        let payload = payload_str.and_then(|s| serde_json::from_str::<Value>(&s).ok());
        Ok(OutboxOp {
            operation_id: row.get(0)?,
            entity: row.get(1)?,
            entity_id: row.get(2)?,
            operation: row.get(3)?,
            payload,
            base_version: row.get(5)?,
            created_at: row.get(6)?,
            device_id: row.get(7)?,
            attempts: row.get(8)?,
        })
    }).map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn ack_sync_ops(acks: Vec<SyncAckInput>, state: State<'_, AppState>) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    for ack in acks {
        tx.execute("DELETE FROM sync_outbox WHERE operation_id = ?1", params![ack.operation_id]).map_err(|e| e.to_string())?;
        let table = entity_table(&ack.entity)?;
        if ack.entity == "scheduleSettings" {
            tx.execute(&format!("UPDATE {table} SET server_version = MAX(server_version, ?1) WHERE id = 1"), params![ack.server_version])
                .map_err(|e| e.to_string())?;
        } else {
            tx.execute(&format!("UPDATE {table} SET server_version = MAX(server_version, ?1) WHERE id = ?2"), params![ack.server_version, ack.entity_id])
                .map_err(|e| e.to_string())?;
        }
    }
    tx.commit().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn record_sync_failure(operation_id: String, attempts: i64, state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
    conn.execute("UPDATE sync_outbox SET attempts = ?1 WHERE operation_id = ?2", params![attempts, operation_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn set_sync_cursor(cursor: String, synced_at: String, state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
    conn.execute("INSERT INTO app_meta (key,value) VALUES ('sync_cursor',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", params![cursor])
        .map_err(|e| e.to_string())?;
    conn.execute("INSERT INTO app_meta (key,value) VALUES ('sync_last_at',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", params![synced_at])
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn s_str(v: &Value, k: &str, d: &str) -> String {
    v.get(k).and_then(Value::as_str).unwrap_or(d).to_string()
}
fn s_opt(v: &Value, k: &str) -> Option<String> {
    v.get(k).and_then(Value::as_str).map(ToString::to_string)
}
fn s_i64(v: &Value, k: &str, d: i64) -> i64 {
    v.get(k).and_then(Value::as_i64).unwrap_or(d)
}

fn entity_rank(entity: &str) -> u8 {
    match entity {
        "goal" => 0,
        "project" => 1,
        "task" => 2,
        "taskSession" => 3,
        "plannerEntry" => 4,
        _ => 5,
    }
}

#[tauri::command]
pub fn apply_remote_sync_changes(changes: Vec<RemoteChangeInput>, state: State<'_, AppState>) -> Result<i64, String> {
    let mut conn = state.db.lock().map_err(|_| "DB lock unavailable".to_string())?;
    apply_remote_sync_changes_on_conn(&mut conn, changes)
}

/// Applies canonical remote changes onto a SQLite connection while respecting local outbox entries.
pub fn apply_remote_sync_changes_on_conn(conn: &mut Connection, mut changes: Vec<RemoteChangeInput>) -> Result<i64, String> {
    changes.sort_by_key(|c| entity_rank(&c.entity));
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    let mut applied = 0_i64;
    for ch in changes {
        let pending: i64 = tx.query_row(
            "SELECT COUNT(*) FROM sync_outbox WHERE entity = ?1 AND entity_id = ?2",
            params![ch.entity, ch.entity_id],
            |r| r.get(0),
        ).map_err(|e| e.to_string())?;
        if pending > 0 { continue; }

        let table = entity_table(&ch.entity)?;
        if ch.operation == "delete" || ch.deleted_at.is_some() {
            let del = ch.deleted_at.unwrap_or_else(|| ch.updated_at.clone());
            if ch.entity != "scheduleSettings" {
                tx.execute(
                    &format!("UPDATE {table} SET deleted_at = ?1, server_version = ?2, sync_updated_at = ?3 WHERE id = ?4"),
                    params![del, ch.server_version, ch.updated_at, ch.entity_id],
                ).map_err(|e| e.to_string())?;
                applied += 1;
            }
            continue;
        }
        let Some(ref p) = ch.payload else { continue; };
        let uid = s_str(p, "userId", "local-workspace");
        match ch.entity.as_str() {
            "goal" => {
                tx.execute(
                    "INSERT INTO goals (id,user_id,title,description,category,status,target_date,progress_mode,progress_percent,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at,device_id)
                     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,0,?13,NULL,?14)
                     ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id,title=excluded.title,description=excluded.description,category=excluded.category,status=excluded.status,target_date=excluded.target_date,progress_mode=excluded.progress_mode,progress_percent=excluded.progress_percent,updated_at=excluded.updated_at,server_version=excluded.server_version,sync_updated_at=excluded.sync_updated_at,deleted_at=NULL,device_id=excluded.device_id",
                    params![ch.entity_id, uid, s_str(p,"title","Untitled"), s_opt(p,"description"), s_str(p,"category","Personal"), s_str(p,"status","active"), s_opt(p,"targetDate"), s_str(p,"progressMode","tasks"), s_i64(p,"progressPercent",0), s_str(p,"createdAt",&ch.updated_at), s_str(p,"updatedAt",&ch.updated_at), ch.server_version, ch.updated_at, ch.device_id],
                ).map_err(|e| e.to_string())?;
            }
            "project" => {
                tx.execute(
                    "INSERT INTO projects (id,user_id,goal_id,name,description,status,target_date,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at,device_id)
                     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,0,?11,NULL,?12)
                     ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id,goal_id=excluded.goal_id,name=excluded.name,description=excluded.description,status=excluded.status,target_date=excluded.target_date,updated_at=excluded.updated_at,server_version=excluded.server_version,sync_updated_at=excluded.sync_updated_at,deleted_at=NULL,device_id=excluded.device_id",
                    params![ch.entity_id, uid, s_opt(p,"goalId"), s_str(p,"name","Untitled"), s_opt(p,"description"), s_str(p,"status","active"), s_opt(p,"targetDate"), s_str(p,"createdAt",&ch.updated_at), s_str(p,"updatedAt",&ch.updated_at), ch.server_version, ch.updated_at, ch.device_id],
                ).map_err(|e| e.to_string())?;
            }
            "task" => {
                let locked = if p.get("isLocked").and_then(Value::as_bool).unwrap_or(false) { 1_i64 } else { 0_i64 };
                tx.execute(
                    "INSERT INTO tasks (id,user_id,project_id,goal_id,title,description,category,priority,estimated_minutes,planned_minutes,due_date,completion_criteria,status,scheduled_date,scheduled_start,scheduled_end,is_locked,completed_at,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at,device_id)
                     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,0,?22,NULL,?23)
                     ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id,project_id=excluded.project_id,goal_id=excluded.goal_id,title=excluded.title,description=excluded.description,category=excluded.category,priority=excluded.priority,estimated_minutes=excluded.estimated_minutes,planned_minutes=excluded.planned_minutes,due_date=excluded.due_date,completion_criteria=excluded.completion_criteria,status=excluded.status,scheduled_date=excluded.scheduled_date,scheduled_start=excluded.scheduled_start,scheduled_end=excluded.scheduled_end,is_locked=excluded.is_locked,completed_at=excluded.completed_at,updated_at=excluded.updated_at,server_version=excluded.server_version,sync_updated_at=excluded.sync_updated_at,deleted_at=NULL,device_id=excluded.device_id",
                    params![ch.entity_id, uid, s_opt(p,"projectId"), s_opt(p,"goalId"), s_str(p,"title","Untitled"), s_opt(p,"description"), s_str(p,"category","General"), s_str(p,"priority","P2"), s_i64(p,"estimatedMinutes",60), s_i64(p,"plannedMinutes",0), s_opt(p,"dueDate"), s_opt(p,"completionCriteria"), s_str(p,"status","todo"), s_opt(p,"scheduledDate"), s_opt(p,"scheduledStart"), s_opt(p,"scheduledEnd"), locked, s_opt(p,"completedAt"), s_str(p,"createdAt",&ch.updated_at), s_str(p,"updatedAt",&ch.updated_at), ch.server_version, ch.updated_at, ch.device_id],
                ).map_err(|e| e.to_string())?;
            }
            "taskSession" => {
                let task_id = s_str(p, "taskId", "");
                let task_exists: bool = tx.query_row("SELECT EXISTS(SELECT 1 FROM tasks WHERE id=?1)", params![task_id], |r| r.get(0)).map_err(|e| e.to_string())?;
                if !task_exists { continue; }
                let started = s_str(p, "startedAt", &ch.updated_at);
                let session_day = s_opt(p, "sessionDay").unwrap_or_else(|| started.chars().take(10).collect());
                tx.execute(
                    "INSERT INTO task_sessions (id,user_id,task_id,started_at,ended_at,last_resumed_at,status,elapsed_seconds,focus_seconds,created_at,updated_at,session_day,server_version,local_revision,sync_updated_at,deleted_at,device_id)
                     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,0,?14,NULL,?15)
                     ON CONFLICT(id) DO UPDATE SET status=excluded.status,ended_at=excluded.ended_at,last_resumed_at=excluded.last_resumed_at,elapsed_seconds=excluded.elapsed_seconds,focus_seconds=excluded.focus_seconds,updated_at=excluded.updated_at,session_day=excluded.session_day,server_version=excluded.server_version,sync_updated_at=excluded.sync_updated_at,deleted_at=NULL,device_id=excluded.device_id",
                    params![ch.entity_id, uid, task_id, started, s_opt(p,"endedAt"), s_opt(p,"lastResumedAt"), s_str(p,"status","completed"), s_i64(p,"elapsedSeconds",0), s_i64(p,"focusSeconds",0), s_str(p,"createdAt",&started), s_str(p,"updatedAt",&ch.updated_at), session_day, ch.server_version, ch.updated_at, ch.device_id],
                ).map_err(|e| e.to_string())?;
            }
            "plannerEntry" => {
                let task_id = s_str(p, "taskId", "");
                let task_exists: bool = tx.query_row("SELECT EXISTS(SELECT 1 FROM tasks WHERE id=?1)", params![task_id], |r| r.get(0)).map_err(|e| e.to_string())?;
                if !task_exists { continue; }
                tx.execute(
                    "INSERT INTO task_plan_entries (id,user_id,task_id,horizon,period_start,period_end,note,created_at,updated_at,server_version,local_revision,sync_updated_at,deleted_at,device_id)
                     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,0,?11,NULL,?12)
                     ON CONFLICT(task_id,horizon,period_start) DO UPDATE SET period_end=excluded.period_end,note=excluded.note,updated_at=excluded.updated_at,server_version=excluded.server_version,sync_updated_at=excluded.sync_updated_at,deleted_at=NULL,device_id=excluded.device_id",
                    params![ch.entity_id, uid, task_id, s_str(p,"horizon","week"), s_str(p,"periodStart",""), s_opt(p,"periodEnd"), s_opt(p,"note"), s_str(p,"createdAt",&ch.updated_at), s_str(p,"updatedAt",&ch.updated_at), ch.server_version, ch.updated_at, ch.device_id],
                ).map_err(|e| e.to_string())?;
            }
            "scheduleSettings" => {
                tx.execute(
                    "UPDATE schedule_settings SET user_id=?1,mode=?2,day_start=?3,day_end=?4,daily_target_minutes=?5,break_minutes=?6,updated_at=?7,server_version=?8,sync_updated_at=?9,device_id=?10 WHERE id=1",
                    params![uid, s_str(p,"mode","manual"), s_str(p,"dayStart","09:00"), s_str(p,"dayEnd","18:00"), s_i64(p,"dailyTargetMinutes",360), s_i64(p,"breakMinutes",10), s_str(p,"updatedAt",&ch.updated_at), ch.server_version, ch.updated_at, ch.device_id],
                ).map_err(|e| e.to_string())?;
            }
            _ => continue,
        }
        applied += 1;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(applied)
}

//! Embedded HTTP sync server inside the Desktop Tauri process.
//! Listens on 0.0.0.0:4040 using std::net::TcpListener so mobile syncs directly over LAN
//! without running a separate Node sync-server process. Shares focusos.sqlite in WAL mode.

use crate::sync::{apply_remote_sync_changes_on_conn, RemoteChangeInput};
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::Path;
use std::time::Duration;

const SYNC_PORT: u16 = 4040;

#[derive(Debug, Deserialize)]
struct IncomingOp {
    #[serde(rename = "operationId")]
    operation_id: String,
    entity: String,
    #[serde(rename = "entityId")]
    entity_id: String,
    operation: String,
    payload: Option<Value>,
    #[serde(rename = "baseVersion")]
    base_version: Option<i64>,
    #[serde(rename = "createdAt")]
    created_at: String,
    #[serde(rename = "deviceId")]
    device_id: Option<String>,
}

#[derive(Debug, Deserialize)]
struct PushRequest {
    #[serde(rename = "userId")]
    user_id: String,
    #[serde(rename = "deviceId")]
    device_id: String,
    operations: Vec<IncomingOp>,
}

#[derive(Debug, Serialize)]
struct SyncAck {
    #[serde(rename = "operationId")]
    operation_id: String,
    entity: String,
    #[serde(rename = "entityId")]
    entity_id: String,
    #[serde(rename = "serverVersion")]
    server_version: i64,
    #[serde(rename = "acknowledgedAt")]
    acknowledged_at: String,
}

#[derive(Debug, Serialize)]
struct SyncChange {
    seq: i64,
    #[serde(rename = "userId")]
    user_id: String,
    entity: String,
    #[serde(rename = "entityId")]
    entity_id: String,
    operation: String,
    payload: Option<Value>,
    #[serde(rename = "serverVersion")]
    server_version: i64,
    #[serde(rename = "updatedAt")]
    updated_at: String,
    #[serde(rename = "deletedAt")]
    deleted_at: Option<String>,
    #[serde(rename = "deviceId")]
    device_id: String,
}

#[derive(Debug, Serialize)]
struct SyncConflict {
    entity: String,
    #[serde(rename = "entityId")]
    entity_id: String,
    local: Value,
    remote: Value,
    #[serde(rename = "localServerVersion")]
    local_server_version: i64,
    #[serde(rename = "remoteServerVersion")]
    remote_server_version: i64,
}

struct StoredRecord {
    payload: Value,
    server_version: i64,
    updated_at: String,
    deleted_at: Option<String>,
    device_id: String,
}

pub fn init_sync_tables(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS sync_records (
            user_id TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
            payload TEXT NOT NULL, server_version INTEGER NOT NULL,
            updated_at TEXT NOT NULL, deleted_at TEXT, device_id TEXT NOT NULL,
            PRIMARY KEY (user_id, entity, entity_id)
        );
        CREATE TABLE IF NOT EXISTS sync_changes (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
            operation TEXT NOT NULL, payload TEXT, server_version INTEGER NOT NULL,
            updated_at TEXT NOT NULL, deleted_at TEXT, device_id TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sync_changes_user_seq ON sync_changes(user_id, seq);
        CREATE TABLE IF NOT EXISTS sync_applied_ops (
            operation_id TEXT PRIMARY KEY NOT NULL,
            user_id TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
            server_version INTEGER NOT NULL, acknowledged_at TEXT NOT NULL
        );",
    ).map_err(|e| e.to_string())
}

pub fn start_embedded_server(database_path: String) {
    std::thread::spawn(move || {
        let Ok(listener) = TcpListener::bind(("0.0.0.0", SYNC_PORT)) else {
            return;
        };
        let Ok(conn) = open_sync_conn(&database_path) else {
            return;
        };
        let mut db = conn;
        for stream in listener.incoming().flatten() {
            let _ = handle_connection(stream, &mut db);
        }
    });
}

fn open_sync_conn(path: &str) -> Result<Connection, String> {
    let conn = Connection::open(Path::new(path)).map_err(|e| e.to_string())?;
    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;")
        .map_err(|e| e.to_string())?;
    init_sync_tables(&conn)?;
    Ok(conn)
}

fn handle_connection(mut stream: TcpStream, conn: &mut Connection) -> Result<(), String> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
    let Some((method, target, body)) = read_http_request(&mut stream) else {
        return Ok(());
    };
    if method == "OPTIONS" {
        return write_json(&mut stream, 204, "");
    }
    let (path, query) = target.split_once('?').unwrap_or((&target, ""));
    let (status, resp) = match (method.as_str(), path) {
        ("GET", "/health") => (200, json!({"success": true, "data": {"status": "ok"}, "message": "Embedded FocusOS sync server healthy."})),
        ("POST", "/sync/push") => match serde_json::from_slice::<PushRequest>(&body) {
            Ok(req) if !req.user_id.is_empty() && !req.device_id.is_empty() => match process_push(conn, req) {
                Ok(data) => (200, json!({"success": true, "data": data, "message": "Sync push processed."})),
                Err(msg) => (500, json!({"success": false, "data": null, "message": msg})),
            },
            _ => (400, json!({"success": false, "data": null, "message": "userId, deviceId, and operations are required."})),
        },
        ("GET", "/sync/pull") => {
            let params = parse_query(query);
            let uid = params.get("userId").map(String::as_str).unwrap_or("");
            if uid.is_empty() {
                (400, json!({"success": false, "data": null, "message": "userId query parameter is required."}))
            } else {
                let cursor = params.get("cursor").cloned();
                let limit = params.get("limit").and_then(|s| s.parse::<i64>().ok()).unwrap_or(200);
                match pull_changes(conn, uid, cursor, limit) {
                    Ok(data) => (200, json!({"success": true, "data": data, "message": "Sync changes fetched."})),
                    Err(msg) => (500, json!({"success": false, "data": null, "message": msg})),
                }
            }
        }
        _ => (404, json!({"success": false, "data": null, "message": format!("Route not found: {method} {path}")})),
    };
    write_json(&mut stream, status, &resp.to_string())
}

fn process_push(conn: &mut Connection, req: PushRequest) -> Result<Value, String> {
    let mut acks = Vec::new();
    let mut conflicts = Vec::new();
    let mut resolved = Vec::new();
    let mut mirror = Vec::new();

    for op in req.operations {
        if let Some(existing) = find_applied_op(conn, &op.operation_id)? {
            acks.push(existing);
            continue;
        }
        let op_dev = op.device_id.clone().filter(|s| !s.is_empty()).unwrap_or_else(|| req.device_id.clone());
        let incoming_ts = extract_updated_at(&op);
        let clean = strip_local_revision(op.payload.unwrap_or_else(|| json!({})));
        let current = find_record(conn, &req.user_id, &op.entity, &op.entity_id)?;
        let base_ver = op.base_version.unwrap_or(0);
        let has_conflict = current.as_ref().is_some_and(|c| base_ver < c.server_version);

        let mut next_payload = clean.clone();
        let mut next_op = op.operation.clone();
        let mut next_del = if next_op == "delete" { Some(incoming_ts.clone()) } else { None };
        if let (true, Some(cur)) = (has_conflict, &current) {
            conflicts.push(SyncConflict {
                entity: op.entity.clone(), entity_id: op.entity_id.clone(),
                local: clean.clone(), remote: cur.payload.clone(),
                local_server_version: base_ver, remote_server_version: cur.server_version,
            });
            if op.entity == "taskSession" && op.operation == "upsert" {
                next_payload = merge_task_session(cur, &clean, &incoming_ts, &op_dev);
            } else if !(incoming_ts > cur.updated_at || (incoming_ts == cur.updated_at && op_dev >= cur.device_id)) {
                next_payload = cur.payload.clone();
                next_op = if cur.deleted_at.is_some() { "delete".into() } else { "upsert".into() };
                next_del = cur.deleted_at.clone();
            }
        }
        let next_ver = current.as_ref().map_or(0, |c| c.server_version) + 1;
        let rec_ts = match &current {
            Some(c) if has_conflict && c.updated_at > incoming_ts => c.updated_at.clone(),
            _ => incoming_ts,
        };
        let mut obj = next_payload.as_object().cloned().unwrap_or_default();
        let mut sync_obj = obj.get("sync").and_then(Value::as_object).cloned().unwrap_or_default();
        sync_obj.insert("serverVersion".into(), json!(next_ver));
        sync_obj.insert("localRevision".into(), json!(0));
        sync_obj.insert("updatedAt".into(), json!(rec_ts));
        sync_obj.insert("deletedAt".into(), json!(next_del));
        sync_obj.insert("deviceId".into(), json!(op_dev));
        obj.insert("id".into(), json!(op.entity_id));
        obj.insert("userId".into(), json!(req.user_id));
        obj.insert("sync".into(), Value::Object(sync_obj));
        let synced = Value::Object(obj);
        let now_iso = Utc::now().to_rfc3339();
        let change = commit_op(conn, &op.operation_id, &req.user_id, &op.entity, &op.entity_id, &next_op, &synced, next_ver, &rec_ts, next_del.as_deref(), &op_dev, &now_iso)?;
        mirror.push(RemoteChangeInput {
            entity: change.entity.clone(), entity_id: change.entity_id.clone(), operation: change.operation.clone(),
            payload: change.payload.clone(), server_version: change.server_version, updated_at: change.updated_at.clone(),
            deleted_at: change.deleted_at.clone(), device_id: change.device_id.clone(),
        });
        acks.push(SyncAck {
            operation_id: op.operation_id, entity: op.entity, entity_id: op.entity_id,
            server_version: next_ver, acknowledged_at: now_iso,
        });
        if has_conflict { resolved.push(change); }
    }
    if !mirror.is_empty() { let _ = apply_remote_sync_changes_on_conn(conn, mirror); }
    Ok(json!({ "acknowledgements": acks, "conflicts": conflicts, "resolvedChanges": resolved }))
}

fn pull_changes(conn: &Connection, user_id: &str, cursor: Option<String>, limit: i64) -> Result<Value, String> {
    let after_seq = cursor.as_deref().and_then(|s| s.parse::<i64>().ok()).unwrap_or(0).max(0);
    let bounded = limit.clamp(1, 500);
    let mut stmt = conn.prepare(
        "SELECT seq, user_id, entity, entity_id, operation, payload, server_version, updated_at, deleted_at, device_id
         FROM sync_changes WHERE user_id = ?1 AND seq > ?2 ORDER BY seq ASC LIMIT ?3",
    ).map_err(|e| e.to_string())?;
    let changes: Vec<SyncChange> = stmt.query_map(params![user_id, after_seq, bounded], |r| {
        let p_raw: Option<String> = r.get(5)?;
        Ok(SyncChange {
            seq: r.get(0)?, user_id: r.get(1)?, entity: r.get(2)?, entity_id: r.get(3)?,
            operation: r.get(4)?, payload: p_raw.and_then(|s| serde_json::from_str(&s).ok()),
            server_version: r.get(6)?, updated_at: r.get(7)?, deleted_at: r.get(8)?, device_id: r.get(9)?,
        })
    }).map_err(|e| e.to_string())?.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())?;
    let next_cursor = changes.last().map(|c| c.seq.to_string()).or(cursor);
    Ok(json!({ "changes": changes, "nextCursor": next_cursor }))
}

fn find_applied_op(conn: &Connection, op_id: &str) -> Result<Option<SyncAck>, String> {
    conn.query_row(
        "SELECT operation_id, entity, entity_id, server_version, acknowledged_at FROM sync_applied_ops WHERE operation_id = ?1",
        params![op_id],
        |r| Ok(SyncAck { operation_id: r.get(0)?, entity: r.get(1)?, entity_id: r.get(2)?, server_version: r.get(3)?, acknowledged_at: r.get(4)? }),
    ).optional().map_err(|e| e.to_string())
}

fn find_record(conn: &Connection, uid: &str, entity: &str, entity_id: &str) -> Result<Option<StoredRecord>, String> {
    conn.query_row(
        "SELECT payload, server_version, updated_at, deleted_at, device_id FROM sync_records WHERE user_id=?1 AND entity=?2 AND entity_id=?3",
        params![uid, entity, entity_id],
        |r| {
            let p: String = r.get(0)?;
            Ok(StoredRecord {
                payload: serde_json::from_str(&p).unwrap_or_else(|_| json!({})),
                server_version: r.get(1)?, updated_at: r.get(2)?, deleted_at: r.get(3)?, device_id: r.get(4)?,
            })
        },
    ).optional().map_err(|e| e.to_string())
}

#[allow(clippy::too_many_arguments)]
fn commit_op(conn: &mut Connection, op_id: &str, uid: &str, entity: &str, eid: &str, op: &str, payload: &Value, ver: i64, updated_at: &str, deleted_at: Option<&str>, dev: &str, now_iso: &str) -> Result<SyncChange, String> {
    let p_str = payload.to_string();
    let tx = conn.transaction().map_err(|e| e.to_string())?;
    tx.execute(
        "INSERT INTO sync_records (user_id,entity,entity_id,payload,server_version,updated_at,deleted_at,device_id)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
         ON CONFLICT(user_id,entity,entity_id) DO UPDATE SET payload=excluded.payload,server_version=excluded.server_version,updated_at=excluded.updated_at,deleted_at=excluded.deleted_at,device_id=excluded.device_id",
        params![uid, entity, eid, p_str, ver, updated_at, deleted_at, dev],
    ).map_err(|e| e.to_string())?;
    tx.execute(
        "INSERT INTO sync_changes (user_id,entity,entity_id,operation,payload,server_version,updated_at,deleted_at,device_id)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
        params![uid, entity, eid, op, if op == "upsert" { Some(&p_str) } else { None }, ver, updated_at, deleted_at, dev],
    ).map_err(|e| e.to_string())?;
    let seq = tx.last_insert_rowid();
    tx.execute(
        "INSERT INTO sync_applied_ops (operation_id,user_id,entity,entity_id,server_version,acknowledged_at) VALUES (?1,?2,?3,?4,?5,?6)",
        params![op_id, uid, entity, eid, ver, now_iso],
    ).map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(SyncChange {
        seq, user_id: uid.into(), entity: entity.into(), entity_id: eid.into(), operation: op.into(),
        payload: if op == "upsert" { Some(payload.clone()) } else { None },
        server_version: ver, updated_at: updated_at.into(), deleted_at: deleted_at.map(str::to_string), device_id: dev.into(),
    })
}

fn extract_updated_at(op: &IncomingOp) -> String {
    op.payload.as_ref().and_then(|p| p.get("sync")?.get("updatedAt")?.as_str().or_else(|| p.get("updatedAt")?.as_str()))
        .filter(|s| !s.is_empty()).map(str::to_string).unwrap_or_else(|| op.created_at.clone())
}

fn strip_local_revision(mut v: Value) -> Value {
    if let Some(obj) = v.as_object_mut() {
        if let Some(sync) = obj.get_mut("sync").and_then(Value::as_object_mut) {
            sync.insert("localRevision".into(), json!(0));
        }
    }
    v
}

fn merge_task_session(cur: &StoredRecord, inc: &Value, inc_ts: &str, dev: &str) -> Value {
    let r_stat = cur.payload.get("status").and_then(Value::as_str).unwrap_or("active");
    let i_stat = inc.get("status").and_then(Value::as_str).unwrap_or("active");
    let r_term = matches!(r_stat, "completed" | "cancelled");
    let i_term = matches!(i_stat, "completed" | "cancelled");
    let elapsed = cur.payload.get("elapsedSeconds").and_then(Value::as_i64).unwrap_or(0)
        .max(inc.get("elapsedSeconds").and_then(Value::as_i64).unwrap_or(0));
    let focus = cur.payload.get("focusSeconds").and_then(Value::as_i64).unwrap_or(0)
        .max(inc.get("focusSeconds").and_then(Value::as_i64).unwrap_or(0));
    let winner = if r_term && !i_term { &cur.payload } else if !r_term && i_term { inc } else if inc_ts >= cur.updated_at.as_str() { inc } else { &cur.payload };
    let mut obj: Map<String, Value> = winner.as_object().cloned().unwrap_or_default();
    obj.insert("elapsedSeconds".into(), json!(elapsed));
    obj.insert("focusSeconds".into(), json!(focus));
    obj.insert("deviceId".into(), json!(dev));
    Value::Object(obj)
}

fn read_http_request(stream: &mut TcpStream) -> Option<(String, String, Vec<u8>)> {
    let mut buf = Vec::with_capacity(4096);
    let mut chunk = [0_u8; 2048];
    let header_end = loop {
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") { break pos; }
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 || buf.len() + n > 2_000_000 { return None; }
        buf.extend_from_slice(&chunk[..n]);
    };
    let head = String::from_utf8_lossy(&buf[..header_end]);
    let mut lines = head.lines();
    let mut req_line = lines.next()?.split_whitespace();
    let (method, target) = (req_line.next()?.to_string(), req_line.next()?.to_string());
    let content_len = lines.find_map(|l| {
        let (k, v) = l.split_once(':')?;
        k.trim().eq_ignore_ascii_case("content-length").then(|| v.trim().parse::<usize>().ok()).flatten()
    }).unwrap_or(0).min(2_000_000);
    let mut body = buf[(header_end + 4)..].to_vec();
    while body.len() < content_len {
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 { break; }
        body.extend_from_slice(&chunk[..n]);
    }
    body.truncate(content_len);
    Some((method, target, body))
}

fn parse_query(q: &str) -> HashMap<String, String> {
    q.split('&').filter(|p| !p.is_empty()).filter_map(|p| {
        let (k, v) = p.split_once('=').unwrap_or((p, ""));
        Some((url_decode(k), url_decode(v)))
    }).collect()
}

fn url_decode(s: &str) -> String {
    let mut out = Vec::with_capacity(s.len());
    let bytes = s.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(b) = u8::from_str_radix(&String::from_utf8_lossy(&bytes[i + 1..i + 3]), 16) {
                out.push(b); i += 3; continue;
            }
        }
        out.push(if bytes[i] == b'+' { b' ' } else { bytes[i] });
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn write_json(stream: &mut TcpStream, status: u16, body: &str) -> Result<(), String> {
    let reason = match status { 200 => "OK", 204 => "No Content", 400 => "Bad Request", 404 => "Not Found", _ => "Internal Server Error" };
    let hdr = format!("HTTP/1.1 {status} {reason}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
    stream.write_all(hdr.as_bytes()).map_err(|e| e.to_string())?;
    if !body.is_empty() { stream.write_all(body.as_bytes()).map_err(|e| e.to_string())?; }
    stream.flush().map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn push_and_pull_roundtrip() {
        let mut conn = Connection::open_in_memory().unwrap();
        init_sync_tables(&conn).unwrap();
        let req: PushRequest = serde_json::from_value(json!({
            "userId": "local-workspace", "deviceId": "dev-a",
            "operations": [{"operationId": "op-1", "entity": "goal", "entityId": "g-1", "operation": "upsert", "payload": {"title": "Ship FocusOS", "updatedAt": "2026-12-18T10:00:00Z"}, "baseVersion": 0, "createdAt": "2026-12-18T10:00:00Z"}]
        })).unwrap();
        let pushed = process_push(&mut conn, req).unwrap();
        assert_eq!(pushed["acknowledgements"][0]["serverVersion"], 1);
        let pulled = pull_changes(&conn, "local-workspace", None, 50).unwrap();
        assert_eq!(pulled["changes"].as_array().unwrap().len(), 1);
        assert_eq!(pulled["nextCursor"], "1");
    }
}

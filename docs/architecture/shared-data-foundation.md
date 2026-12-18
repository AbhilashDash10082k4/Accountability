# Shared domain and local-first data foundation

## Scope of this change

This branch introduces cross-platform contracts for the FocusOS workflow. It does not migrate the Tauri application, replace the existing Accountability task workflow, change the Android blocking module, or activate synchronization.

## Package boundaries

- `@repo/types`: transport-neutral DTOs and enums. Must not import Prisma or platform APIs.
- `@repo/validation`: Zod schemas shared by client and server.
- `@repo/domain`: pure business rules and derived calculations.
- `@repo/scheduling`: deterministic scheduling algorithm ported from desktop Rust.
- `@repo/repository-contracts`: persistence interfaces and sync protocol contracts.
- `@repo/api-client`: transport-neutral remote data gateway. Platform adapters own credentials and network clients.
- `@repo/backend` and `@repo/db`: server-only Prisma implementation; never import these from React Native or Tauri frontend code.

## Data ownership

The new FocusOS mobile workflow uses a separate AsyncStorage namespace: `focusos:v1:<entity>`. The current calendar task store keeps its existing `calendar-task-storage` key and is not migrated by this work. The native blocking module and its storage/lifecycle are untouched.

The desktop adapter remains Tauri/Rust + SQLite. The SQLite implementation is not moved into TypeScript.

## Sync metadata

- `serverVersion`: server-authoritative optimistic-concurrency revision.
- `localRevision`: per-device monotonically increasing local mutation counter; never treat another device's counter as authoritative.
- `deviceId`: stable installation identity.
- `deletedAt`: tombstone timestamp; physical deletion waits until retention/replication policy permits it.
- `SyncOperation.operationId`: idempotency key for retry-safe delivery.
- `baseVersion`: server revision on which the local mutation was based.

The mobile AsyncStorage adapter writes each entity collection and its pending outbox into one AsyncStorage value. Remote payload serializers must omit the device-local `localRevision` field. This keeps a record mutation and its outbox entry together in one storage write. It serializes writes within one JS runtime. AsyncStorage does not provide cross-process transactions or relational constraints; do not treat it as SQLite.

## Sync sequence (not yet activated)

1. Save the mutation locally and append an outbox operation.
2. Push ordered operations to an authenticated server endpoint.
3. Server checks `baseVersion`, applies idempotently, and returns a server version acknowledgement or conflict.
4. Client acknowledges operations and rebases later queued mutations on the returned server version.
5. Pull remote changes using a server-issued cursor.
6. Apply remote changes only when no local pending mutation exists for that entity.
7. Resolve conflicts by entity policy; never silently last-write-wins for schedules or task-session history.

## Supabase and schema boundary

The current repository uses Supabase Auth in the mobile app and Prisma/PostgreSQL through the server package. Existing Prisma models are `Aim`, `Task`, `FocusSession`, `TaskSessions`, and `UserGoal`; there is no existing `Project` or desktop `PlannerEntry` model in the checked schema. The API gateway is deliberately transport-neutral, with an authenticated mobile Supabase adapter wired to the existing publishable-key client. The adapter is infrastructure only: do not call it until the FocusOS tables and RLS policies exist. Before enabling sync, add and review a migration that maps the canonical Goal/Project/Task/Session/Planner model to PostgreSQL without breaking the classic Accountability API.

Do not place Supabase service-role credentials in either client. Prefer authenticated server sync endpoints or tightly scoped RLS policies.

## Compatibility rules

- The classic Accountability task workflow and proof states remain separate from `FocusTaskStatus`.
- The FocusOS canonical status set is `todo | in_progress | blocked | completed`.
- Map legacy task/proof statuses explicitly at an application boundary; do not collapse proof verification into ordinary task completion.
- The desktop scheduler port preserves task input ordering and locked-interval semantics from `src-tauri/src/scheduler.rs`. Keep parity tests against the Rust implementation before replacing the Rust path.

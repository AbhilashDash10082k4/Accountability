# Mobile SQLite migration

- The existing Zustand calendar store now uses Expo SQLite's `expo-sqlite/kv-store` adapter.
- On the first hydration after upgrade, `sqliteStateStorage` checks SQLite first. If the legacy `calendar-task-storage` value is absent in SQLite, it imports the AsyncStorage value, writes it to SQLite, and only then removes the legacy key.
- AsyncStorage remains a temporary migration dependency solely for reading the old persisted calendar store. New writes go to SQLite.
- FocusOS goal/project/task/session/planner repository envelopes are stored in SQLite-backed key-value rows under `focusos:v1:<entity>`; records and their outbox are written together per entity.
- This is a transition layer, not yet a normalized relational schema. Before large-scale data volumes or advanced filtering, move each entity and the sync outbox into dedicated SQLite tables with indexed columns and explicit SQL migrations.
- The app-blocking native module is not changed. Proof submission/status fields remain part of the existing calendar task payload and are included in the one-time migration.

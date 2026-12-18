# Mobile SQLite migration

- The existing Zustand calendar store now uses Expo SQLite's `expo-sqlite/kv-store` adapter.
- On first hydration after upgrade, `sqliteStateStorage` checks SQLite first. If the legacy `calendar-task-storage` value is absent in SQLite, it imports the AsyncStorage value, writes it to SQLite, and only then removes the legacy key.
- AsyncStorage remains a temporary migration dependency solely for reading existing installations. New writes to the legacy calendar store go to SQLite.
- FocusOS goals, projects, tasks, task sessions and planner entries now use dedicated relational SQLite tables created by `lib/database/app-database.ts`.
- Foreign keys and indexes cover user/date, project, goal, due-date and session lookup paths. The sync outbox and per-entity cursors are stored in separate tables.
- Entity writes and their outbox records are committed in one SQLite transaction. The repository serializes writes within each instance and uses idempotent operation IDs.
- This is schema migration version 1. Before shipping upgrades to a live installation, add explicit versioned migration functions for future schema changes and test upgrade from the currently released AsyncStorage payload.
- The app-blocking native module and its storage keys are deliberately untouched. The old proof-bearing calendar tasks are imported as-is; proof type, proof data and verification status remain in their original task records.
- The new FocusOS DTOs are a separate local-first data model. Remote sync transport and proof-field mapping between the new DTOs and legacy proof workflow still need completion before treating the two models as one synchronized task system.

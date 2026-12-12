import AsyncStorage from "@react-native-async-storage/async-storage";
import SQLiteStorage from "expo-sqlite/kv-store";
import type { StateStorage } from "zustand/middleware";

const LEGACY_KEYS = ["calendar-task-storage"] as const;
const migrated = new Set<string>();

/**
 * Zustand-compatible SQLite storage. On first read, imports the legacy
 * AsyncStorage value into SQLite before deleting the old copy. This prevents
 * an app update from silently losing users' existing calendar tasks.
 */
export const sqliteStateStorage: StateStorage = {
  async getItem(name) {
    const value = await SQLiteStorage.getItem(name);
    if (value !== null) return value;

    if ((LEGACY_KEYS as readonly string[]).includes(name) && !migrated.has(name)) {
      migrated.add(name);
      const legacyValue = await AsyncStorage.getItem(name);
      if (legacyValue !== null) {
        await SQLiteStorage.setItem(name, legacyValue);
        await AsyncStorage.removeItem(name);
        return legacyValue;
      }
    }
    return null;
  },

  setItem(name, value) {
    return SQLiteStorage.setItem(name, value);
  },

  removeItem(name) {
    return SQLiteStorage.removeItem(name);
  },
};

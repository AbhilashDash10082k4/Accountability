import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import { Platform } from "react-native";
import type {
  FocusGoal,
  FocusProject,
  FocusScheduleSettingsRecord,
  FocusTask,
  FocusTaskSession,
  PlannerEntry,
} from "@repo/types";
import { SQLiteLocalRepository } from "./focusos-local-repository";

const DEVICE_ID_KEY = "focusos.device-id";

export async function getFocusOSDeviceId(): Promise<string> {
  const existing = Platform.OS === "web"
    ? await AsyncStorage.getItem(DEVICE_ID_KEY)
    : await getItemAsync(DEVICE_ID_KEY);
  if (existing) return existing;

  const deviceId = randomUUID();
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  } else {
    await setItemAsync(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
}

/** Creates isolated SQLite repositories for FocusOS entities. */
export async function createFocusOSLocalRepositories() {
  const deviceId = await getFocusOSDeviceId();
  const common = { deviceId, createId: randomUUID };

  return {
    goals: new SQLiteLocalRepository<FocusGoal>({ ...common, entity: "goal" }),
    projects: new SQLiteLocalRepository<FocusProject>({ ...common, entity: "project" }),
    tasks: new SQLiteLocalRepository<FocusTask>({ ...common, entity: "task" }),
    sessions: new SQLiteLocalRepository<FocusTaskSession>({ ...common, entity: "taskSession" }),
    plannerEntries: new SQLiteLocalRepository<PlannerEntry>({ ...common, entity: "plannerEntry" }),
    scheduleSettings: new SQLiteLocalRepository<FocusScheduleSettingsRecord>({ ...common, entity: "scheduleSettings" }),
  };
}

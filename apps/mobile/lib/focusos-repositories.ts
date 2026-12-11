import { randomUUID } from "expo-crypto";
import { getItemAsync, setItemAsync } from "expo-secure-store";
import type {
  FocusGoal, FocusProject, FocusTask, FocusTaskSession, PlannerEntry,
} from "@repo/types";
import { AsyncStorageLocalRepository } from "./focusos-local-repository";

const DEVICE_ID_KEY = "focusos.device-id";

async function getOrCreateDeviceId(): Promise<string> {
  const existing = await getItemAsync(DEVICE_ID_KEY);
  if (existing) return existing;
  const deviceId = randomUUID();
  await setItemAsync(DEVICE_ID_KEY, deviceId);
  return deviceId;
}

/** Creates isolated repositories for the new FocusOS model. Legacy stores are untouched. */
export async function createFocusOSLocalRepositories() {
  const deviceId = await getOrCreateDeviceId();
  const common = { deviceId, createId: randomUUID };

  return {
    goals: new AsyncStorageLocalRepository<FocusGoal>({ ...common, entity: "goal" }),
    projects: new AsyncStorageLocalRepository<FocusProject>({ ...common, entity: "project" }),
    tasks: new AsyncStorageLocalRepository<FocusTask>({ ...common, entity: "task" }),
    sessions: new AsyncStorageLocalRepository<FocusTaskSession>({ ...common, entity: "taskSession" }),
    plannerEntries: new AsyncStorageLocalRepository<PlannerEntry>({ ...common, entity: "plannerEntry" }),
  };
}

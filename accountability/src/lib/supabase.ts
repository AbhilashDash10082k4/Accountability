import { createClient } from "@supabase/supabase-js";
import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";

const ExpoSecureStoreAdapter = {
  getItem: async (key: string) => {
    try {
      const value = await getItemAsync(key);
      console.log(
        `[SUPABASE STORAGE] getItem("${key}"):`,
        value ? "found" : "not found",
      );
      return value;
    } catch (err) {
      console.error(`[SUPABASE STORAGE] Error reading key "${key}":`, err);
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      if (value.length > 2048) {
        console.warn(
          `[SUPABASE STORAGE] Value for "${key}" is ${value.length} bytes (>2048 byte SecureStore warning threshold).`,
        );
      }
      await setItemAsync(key, value);
      console.log(
        `[SUPABASE STORAGE] setItem("${key}"): success (${value.length} bytes)`,
      );
    } catch (err) {
      console.error(`[SUPABASE STORAGE] Error storing key "${key}":`, err);
    }
  },
  removeItem: async (key: string) => {
    try {
      await deleteItemAsync(key);
      console.log(`[SUPABASE STORAGE] removeItem("${key}"): success`);
    } catch (err) {
      console.error(`[SUPABASE STORAGE] Error removing key "${key}":`, err);
    }
  },
};

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";

const SECURE_STORE_CHUNK_SIZE = 1800;
const ExpoSecureStoreAdapter = {
  async getItem(key: string) {
    const metadata = await getItemAsync(`${key}.chunk-meta`);
    if (metadata) {
      const { count } = JSON.parse(metadata) as { count: number };
      const chunks = await Promise.all(Array.from({ length: count }, (_, index) => getItemAsync(`${key}.chunk-${index}`)));
      return chunks.some((chunk) => chunk === null) ? null : chunks.join("");
    }
    return getItemAsync(key);
  },
  async setItem(key: string, value: string) {
    const chunks: string[] = [];
    for (let offset = 0; offset < value.length; offset += SECURE_STORE_CHUNK_SIZE) chunks.push(value.slice(offset, offset + SECURE_STORE_CHUNK_SIZE));
    await Promise.all(chunks.map((chunk, index) => setItemAsync(`${key}.chunk-${index}`, chunk)));
    await setItemAsync(`${key}.chunk-meta`, JSON.stringify({ count: chunks.length }));
    await deleteItemAsync(key);
    for (let index = chunks.length; index < chunks.length + 8; index += 1) await deleteItemAsync(`${key}.chunk-${index}`);
  },
  async removeItem(key: string) {
    const metadata = await getItemAsync(`${key}.chunk-meta`);
    if (metadata) {
      const { count } = JSON.parse(metadata) as { count: number };
      await Promise.all([deleteItemAsync(`${key}.chunk-meta`), ...Array.from({ length: count }, (_, index) => deleteItemAsync(`${key}.chunk-${index}`))]);
    }
    await deleteItemAsync(key);
  },
};

// SecureStore is native-only. Use browser storage for web, and avoid touching
// localStorage while Expo renders the server-side web bundle.
const WebStorageAdapter = {
  getItem: (key: string) =>
    typeof window === "undefined" ? Promise.resolve(null) : AsyncStorage.getItem(key),
  setItem: (key: string, value: string) =>
    typeof window === "undefined" ? Promise.resolve() : AsyncStorage.setItem(key, value),
  removeItem: (key: string) =>
    typeof window === "undefined" ? Promise.resolve() : AsyncStorage.removeItem(key),
};
const authStorage = Platform.OS === "web" ? WebStorageAdapter : ExpoSecureStoreAdapter;

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

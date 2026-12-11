import { supabase } from "./supabase";

const TABLE = "user_data";
const DIRTY_KEY = "fletz.__dirty";
export const OWNER_KEY = "fletz.__owner";
export const GUEST_KEY = "fletz.__guest";

export type SyncStatus = "off" | "idle" | "saving" | "error";

let userId: string | null = null;
let status: SyncStatus = "off";
let timer: number | null = null;
let flushing: Promise<void> | null = null;
const listeners = new Set<() => void>();
const versions = new Map<string, number>();

function isMeta(key: string) {
  return key.startsWith("fletz.__");
}

function readDirty(): string[] {
  try {
    const raw = localStorage.getItem(DIRTY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

function writeDirty(keys: string[]) {
  try {
    if (keys.length) localStorage.setItem(DIRTY_KEY, JSON.stringify(keys));
    else localStorage.removeItem(DIRTY_KEY);
  } catch {
    // storage unavailable
  }
}

function setStatus(next: SyncStatus) {
  if (next === status) return;
  status = next;
  listeners.forEach((l) => l());
}

export function getSyncStatus(): SyncStatus {
  return status;
}

export function subscribeSync(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function pendingKeys(): string[] {
  return readDirty();
}

export function hasPendingChanges() {
  return readDirty().length > 0;
}

function schedule(ms: number) {
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = null;
    void flush();
  }, ms);
}

function markDirty(key: string) {
  if (!userId || isMeta(key)) return;
  versions.set(key, (versions.get(key) ?? 0) + 1);
  const dirty = readDirty();
  if (!dirty.includes(key)) {
    dirty.push(key);
    writeDirty(dirty);
  }
  schedule(700);
}

export function markAllDirty() {
  for (const key of localDataKeys()) markDirty(key);
}

export function flush(): Promise<void> {
  if (!supabase || !userId) return Promise.resolve();
  if (flushing) return flushing;
  const uid = userId;
  flushing = (async () => {
    try {
      const snapshot = readDirty().map((k) => [k, versions.get(k) ?? 0] as const);
      if (snapshot.length === 0) {
        setStatus("idle");
        return;
      }
      setStatus("saving");
      for (const [key, ver] of snapshot) {
        if (userId !== uid) return;
        const value = localStorage.getItem(key);
        const res =
          value === null
            ? await supabase!.from(TABLE).delete().eq("user_id", uid).eq("key", key)
            : await supabase!
                .from(TABLE)
                .upsert(
                  { user_id: uid, key, value, updated_at: new Date().toISOString() },
                  { onConflict: "user_id,key" }
                );
        if (res.error) throw res.error;
        if ((versions.get(key) ?? 0) === ver) {
          writeDirty(readDirty().filter((k) => k !== key));
        }
      }
      if (readDirty().length > 0) {
        schedule(300);
      } else {
        setStatus("idle");
      }
    } catch {
      setStatus("error");
      schedule(10000);
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

export function startSync(id: string) {
  userId = id;
  setStatus("idle");
  if (readDirty().length > 0) schedule(0);
}

export function stopSync() {
  userId = null;
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  setStatus("off");
}

export async function pullCloud(uid: string): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data, error } = await supabase.from(TABLE).select("key,value").eq("user_id", uid);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    if (typeof row.key === "string" && typeof row.value === "string") out[row.key] = row.value;
  }
  return out;
}

export function localDataKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("fletz.") && !isMeta(k)) keys.push(k);
  }
  return keys;
}

export function clearLocalData() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("fletz.")) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
  versions.clear();
}

export const store = {
  getItem(key: string): string | null {
    return localStorage.getItem(key);
  },
  setItem(key: string, value: string) {
    localStorage.setItem(key, value);
    markDirty(key);
  },
  removeItem(key: string) {
    localStorage.removeItem(key);
    markDirty(key);
  },
};

if (supabase && typeof window !== "undefined") {
  window.addEventListener("online", () => void flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void flush();
  });
}
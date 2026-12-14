// Finds the driving distance between two places using Google (through your own /api/distance function).
// Repeated routes come from a saved copy on this device, so they cost nothing.
import { supabase } from "./supabase";

const CACHE_KEY = "fletz.distanceCache";
// While testing on your computer, use the live site's function
const BASE = import.meta.env.DEV ? "https://fletz.vercel.app" : "";

export type DistanceResult = { km: number; fromLabel: string; toLabel: string };

function loadCache(): Record<string, DistanceResult> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveToCache(key: string, value: DistanceResult) {
  try {
    const all = loadCache();
    all[key] = value;
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    // storage unavailable: just skip saving
  }
}

// Returns null when the distance can't be found (not logged in, unknown place, offline)
export async function findDistance(from: string, to: string, country: string): Promise<DistanceResult | null> {
  const cacheKey = `${from}|${to}|${country}`.toLowerCase();
  const cached = loadCache()[cacheKey];
  if (cached) return cached;
  try {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    const res = await fetch(`${BASE}/api/distance`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ from, to, country }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (typeof json.km !== "number") return null;
    const result: DistanceResult = { km: json.km, fromLabel: from.trim(), toLabel: to.trim() };
    saveToCache(cacheKey, result);
    return result;
  } catch {
    return null;
  }
}

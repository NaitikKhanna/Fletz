import { store } from "./store";
export type ProspectStatus = "New" | "Contacted" | "Replied" | "Quoted" | "Won" | "Lost";

export const STATUSES: ProspectStatus[] = ["New", "Contacted", "Replied", "Quoted", "Won", "Lost"];

export type Prospect = {
  id: string;
  company: string;
  contact: string;
  role: string;
  location: string;
  notes: string;
  status: ProspectStatus;
  followUp: string;
};

const KEY = "fletz.prospects";

export function loadProspects(): Prospect[] {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProspects(list: Prospect[]) {
  store.setItem(KEY, JSON.stringify(list));
}
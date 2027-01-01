import { store } from "./store";
export type QuoteStatus = "Draft" | "Sent" | "Accepted" | "Rejected" | "Expired";

export const QUOTE_STATUSES: QuoteStatus[] = ["Draft", "Sent", "Accepted", "Rejected", "Expired"];

export const QUOTE_STATUS_STYLE: Record<QuoteStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  Sent: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  Accepted: "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-300",
  Rejected: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
  Expired: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
};

export type SavedQuote = {
  id: string;
  number?: string;
  status?: QuoteStatus; // older quotes have no status and count as Draft
  date: string;
  customerName: string;
  pickup: string;
  drop: string;
  truckType: string;
  total: number;
  text: string;
  // Shipment details, used when converting an accepted quote into a booking
  distance?: string;
  length?: string;
  breadth?: string;
  height?: string;
  bookingId?: string;
  edited?: boolean;
  buy?: number; // carrier's rate when known; never invented
  margin?: number;
};

const KEY = "fletz.savedQuotes";
// Quote numbers are for your own reference only. They are not added to the shared quote text.
// The next number is the highest number still saved plus 1, so deleted quotes don't leave gaps.
function nextQuoteNumber(existing: SavedQuote[]): string {
  let max = 0;
  for (const q of existing) {
    const m = /(\d+)$/.exec(q.number || "");
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return "Q-" + String(max + 1).padStart(4, "0");
}

export function loadSavedQuotes(): SavedQuote[] {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addSavedQuote(q: SavedQuote) {
  const list = loadSavedQuotes();
  const full: SavedQuote = {
    ...q,
    number: q.number || nextQuoteNumber(list),
    status: q.status || "Draft",
  };
  store.setItem(KEY, JSON.stringify([full, ...list]));
}

export function updateSavedQuote(id: string, patch: Partial<SavedQuote>) {
  const list = loadSavedQuotes().map((q) => (q.id === id ? { ...q, ...patch } : q));
  store.setItem(KEY, JSON.stringify(list));
}

export function deleteSavedQuote(id: string) {
  const list = loadSavedQuotes().filter((q) => q.id !== id);
  store.setItem(KEY, JSON.stringify(list));
}

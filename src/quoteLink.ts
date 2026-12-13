import { supabase } from "./supabase";
import { store } from "./store";
import type { QuoteInput } from "./QuoteCard";
import { loadSavedQuotes, updateSavedQuote } from "./savedQuotes";
import { createBookingFromQuote } from "./bookings";

// What the customer's page shows: a copy of the quote made at the moment the link is created
export type PublicQuoteData = QuoteInput & { validTill?: string };

const LINKS_KEY = "fletz.quoteLinks";

function loadLinks(): Record<string, string> {
  try {
    return JSON.parse(store.getItem(LINKS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function quoteUrl(id: string) {
  return `${window.location.origin}/q/${id}`;
}

// Creates (or reuses) the customer link for a saved quote.
// Returns null when it can't (not logged in, offline), so the caller can send plain text instead.
export async function getOrCreateQuoteLink(
  localQuoteId: string,
  data: PublicQuoteData,
  validityDays?: number
): Promise<string | null> {
  if (!supabase || !localQuoteId) return null;
  try {
    const links = loadLinks();
    if (links[localQuoteId]) return quoteUrl(links[localQuoteId]);
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return null;
    const expires =
      validityDays && validityDays > 0 ? new Date(Date.now() + validityDays * 86400000).toISOString() : null;
    const { data: row, error } = await supabase
      .from("public_quotes")
      .insert({ local_quote_id: localQuoteId, data, expires_at: expires })
      .select("id")
      .single();
    if (error || !row) return null;
    links[localQuoteId] = row.id as string;
    store.setItem(LINKS_KEY, JSON.stringify(links));
    return quoteUrl(row.id as string);
  } catch {
    return null;
  }
}

export type AcceptedInfo = { customer: string; number: string };

let checking = false;

// Finds quotes the customer accepted through the link, marks them Accepted and creates the bookings
export async function checkAcceptedQuotes(): Promise<AcceptedInfo[]> {
  if (!supabase || checking) return [];
  checking = true;
  try {
    const { data: rows, error } = await supabase
      .from("public_quotes")
      .select("id, local_quote_id")
      .eq("status", "Accepted")
      .eq("processed", false);
    if (error || !rows) return [];
    const done: AcceptedInfo[] = [];
    for (const r of rows) {
      const q = loadSavedQuotes().find((x) => x.id === r.local_quote_id);
      if (!q) continue; // not on this device yet: try again next time
      if (q.status !== "Accepted") updateSavedQuote(q.id, { status: "Accepted" });
      if (!q.bookingId) createBookingFromQuote({ ...q, status: "Accepted" });
      await supabase.from("public_quotes").update({ processed: true }).eq("id", r.id);
      done.push({ customer: q.customerName, number: q.number || "" });
    }
    return done;
  } catch {
    return [];
  } finally {
    checking = false;
  }
}

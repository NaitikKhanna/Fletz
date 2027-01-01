import { useEffect, useState } from "react";
import { Search, Copy, Check, MessageCircle, Trash2, ArrowRight } from "lucide-react";
import {
  loadSavedQuotes,
  deleteSavedQuote,
  updateSavedQuote,
  QUOTE_STATUSES,
  QUOTE_STATUS_STYLE,
} from "./savedQuotes";
import type { SavedQuote, QuoteStatus } from "./savedQuotes";
import { createBookingFromQuote } from "./bookings";
import Toast from "./Toast";

function formatRs(n: number) {
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function statusOf(q: SavedQuote): QuoteStatus {
  return q.status ?? "Draft";
}
// Days since a "Sent" quote was made, only once it is 2+ days old
function staleDays(q: SavedQuote): number {
  if (statusOf(q) !== "Sent") return 0;
  const d = Math.floor((Date.now() - new Date(q.date).getTime()) / 86400000);
  return d >= 2 ? d : 0;
}
type ToastState = { message: string; actionLabel?: string; onAction?: () => void } | null;

export default function QuotesPage({
  onGoToBookings,
  highlightId,
}: {
  onGoToBookings?: () => void;
  highlightId?: string | null;
}) {
  // A quote opened from the "Quote saved" message glows for a moment and scrolls into view
  const [glowId, setGlowId] = useState<string | null>(highlightId ?? null);
  useEffect(() => {
    if (!highlightId) return;
    setGlowId(highlightId);
    window.setTimeout(
      () => document.getElementById("quote-" + highlightId)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      80
    );
    const t = window.setTimeout(() => setGlowId(null), 3500);
    return () => window.clearTimeout(t);
  }, [highlightId]);

  const [quotes, setQuotes] = useState<SavedQuote[]>(loadSavedQuotes);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuoteStatus | "All">("All");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const term = search.trim().toLowerCase();
  const filtered = quotes
    .filter((q) => filter === "All" || statusOf(q) === filter)
    .filter(
      (q) =>
        q.customerName.toLowerCase().includes(term) ||
        (q.number || "").toLowerCase().includes(term)
    );

  function setStatus(id: string, status: QuoteStatus) {
    updateSavedQuote(id, { status });
    setQuotes(loadSavedQuotes());
  }

  // Opening WhatsApp moves a Draft to Sent, with a quick Undo in case it wasn't really sent
  function markSent(q: SavedQuote) {
    if (statusOf(q) !== "Draft") return;
    setStatus(q.id, "Sent");
    setToast({
      message: "Marked as Sent",
      actionLabel: "Undo",
      onAction: () => {
        setStatus(q.id, "Draft");
        setToast(null);
      },
    });
  }

  function convert(q: SavedQuote) {
    const b = createBookingFromQuote(q);
    setQuotes(loadSavedQuotes());
    setToast({
      message: `Booking ${b.number} created`,
      actionLabel: onGoToBookings ? "View" : undefined,
      onAction: onGoToBookings,
    });
  }

  async function copy(q: SavedQuote) {
    try {
      await navigator.clipboard.writeText(q.text);
      setCopiedId(q.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // clipboard unavailable
    }
  }

  function remove(id: string) {
    const target = quotes.find((x) => x.id === id);
    const name = target?.customerName ? ` for ${target.customerName}` : "";
    if (!window.confirm(`Are you sure you want to delete this quote${name}? This cannot be undone.`)) {
      return;
    }
    deleteSavedQuote(id);
    setQuotes(loadSavedQuotes());
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32">
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by customer or quote number"
          className="w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 pl-10 pr-3.5 py-3 text-base placeholder:text-slate-400 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
        />
      </div>

      {/* Status filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-4 -mx-4 px-4">
        {(["All", ...QUOTE_STATUSES] as (QuoteStatus | "All")[]).map((s) => {
          const count = s === "All" ? quotes.length : quotes.filter((q) => statusOf(q) === s).length;
          const active = filter === s;
          return (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium border transition ${
                active
                  ? "bg-orange-500 border-orange-500 text-white"
                  : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {s} <span className={active ? "text-orange-100" : "text-slate-400"}>{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-slate-500 dark:text-slate-400 py-10">
          {quotes.length === 0 ? "No quotes yet" : "No quotes match"}
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((q) => (
            <div
              key={q.id}
              id={"quote-" + q.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm p-4 transition duration-500 ${
                glowId === q.id
                  ? "border-orange-400 ring-4 ring-orange-200 dark:ring-orange-500/30"
                  : "border-slate-200 dark:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {q.customerName}
                    {q.number && (
                      <span className="ml-2 text-xs font-medium text-slate-400">{q.number}</span>
                    )}
                                        {q.edited && (
                      <span className="ml-1 text-xs font-medium text-slate-400">(Edited)</span>
                    )}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {q.pickup} to {q.drop} · {q.truckType}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {new Date(q.date).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="text-right whitespace-nowrap">
                  <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{formatRs(q.total)}</p>
                  {q.buy !== undefined && q.margin !== undefined && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Buy {formatRs(q.buy)} ·{" "}
                      <span className={q.margin >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600"}>
                        Margin {formatRs(q.margin)}
                        {q.buy > 0 ? ` (${Math.round((q.margin / q.buy) * 100)}%)` : ""}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  value={statusOf(q)}
                  onChange={(e) => setStatus(q.id, e.target.value as QuoteStatus)}
                  aria-label="Quote status"
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold outline-none cursor-pointer ${QUOTE_STATUS_STYLE[statusOf(q)]}`}
                >
                  {QUOTE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {statusOf(q) === "Accepted" && !q.bookingId && (
                  <button
                    onClick={() => convert(q)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 active:scale-[0.98]"
                  >
                    Convert to booking
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {q.bookingId && (
                  <span className="rounded-full bg-green-100 dark:bg-green-500/20 px-3 py-1 text-xs font-semibold text-green-700 dark:text-green-300">
                                     Booked
                  </span>
                )}
                {staleDays(q) > 0 && (
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Hi ${q.customerName}, just checking if you had a chance to look at our quote${q.number ? " " + q.number : ""} for ${formatRs(q.total)} (${q.pickup} to ${q.drop}). Happy to answer any questions.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-105"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Follow up · sent {staleDays(q)}d ago
                  </a>
                )}
              </div>

              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => copy(q)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-sm font-medium py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copiedId === q.id ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  {copiedId === q.id ? "Copied" : "Copy"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(q.text)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markSent(q)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] text-white text-sm font-medium py-2.5 hover:brightness-105"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <button
                  onClick={() => remove(q.id)}
                  className="inline-flex items-center justify-center rounded-xl border border-red-200 text-red-600 px-3.5 hover:bg-red-50"
                  aria-label="Delete quote"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onClose={() => setToast(null)}
        />
      )}
    </main>
  );
}

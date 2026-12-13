import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, FileText } from "lucide-react";
import { supabase } from "./supabase";
import { formatMoney } from "./region";
import type { PublicQuoteData } from "./quoteLink";

// The page a customer sees when they open a quote link. No login needed.
type Loaded = { data: PublicQuoteData; status: string; expired: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PublicQuotePage() {
  const id = window.location.pathname.split("/")[2] || "";
  const [state, setState] = useState<"loading" | "missing" | "ready">("loading");
  const [quote, setQuote] = useState<Loaded | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    if (!supabase || !UUID.test(id)) {
      setState("missing");
      return;
    }
    supabase.rpc("get_public_quote", { p_id: id }).then(({ data, error: err }) => {
      if (err || !data) {
        setState("missing");
        return;
      }
      setQuote(data as Loaded);
      setState("ready");
    });
  }, [id]);

  async function accept() {
    if (!supabase || accepting) return;
    setAccepting(true);
    setError("");
    const { data, error: err } = await supabase.rpc("accept_public_quote", { p_id: id });
    setAccepting(false);
    if (err) {
      setError("Something went wrong. Please check your internet and try again.");
      return;
    }
    if (data === "accepted") setQuote((q) => (q ? { ...q, status: "Accepted" } : q));
    else if (data === "expired") setQuote((q) => (q ? { ...q, expired: true } : q));
    else setState("missing");
  }

  if (state === "loading") return <Shell>Loading your quote…</Shell>;
  if (state === "missing" || !quote) {
    return <Shell>This quote link is not valid. Please ask the sender for a new one.</Shell>;
  }
  return <QuoteView quote={quote} accepting={accepting} error={error} onAccept={accept} />;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6 text-center text-slate-500 text-sm">
      {children}
    </div>
  );
}

export function QuoteView({
  quote,
  accepting,
  error,
  onAccept,
}: {
  quote: Loaded;
  accepting: boolean;
  error: string;
  onAccept: () => void;
}) {
  const d = quote.data;
  const money = (n: number) => formatMoney(n, d.currency);
  const accepted = quote.status === "Accepted";
  const company = (d.companyName || "").trim();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 px-4 py-6">
      <div className="mx-auto w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center gap-3">
          {d.logoDataUrl ? (
            <img src={d.logoDataUrl} alt="Logo" className="w-11 h-11 rounded-lg object-cover bg-white/10" />
          ) : (
            <FileText className="w-6 h-6" />
          )}
          <div className="flex-1 min-w-0">
            <span className="block font-semibold text-lg truncate">{company || "Quotation"}</span>
            {d.gstNumber && d.gstNumber.trim() !== "" && (
              <span className="block text-xs text-slate-300">
                {d.taxLabel} No: {d.gstNumber.trim()}
              </span>
            )}
          </div>
          <div className="text-right text-xs text-slate-300">
            <span className="block font-semibold text-teal-300">QUOTATION</span>
            {d.quoteNumber && <span className="block text-white">{d.quoteNumber}</span>}
            {d.quoteDate && <span className="block">{d.quoteDate}</span>}
          </div>
        </div>

        <div className="px-5 py-5 space-y-3 text-sm text-slate-700">
          <div className="flex justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-400">QUOTE FOR</p>
              <p className="text-base font-semibold text-slate-900">{d.customerName}</p>
            </div>
            {d.validTill && (
              <div className="text-right">
                <p className="text-[11px] font-semibold tracking-wide text-slate-400">VALID UNTIL</p>
                <p className="font-semibold text-slate-900">{d.validTill}</p>
              </div>
            )}
          </div>

          <div className="space-y-1 pt-1">
            <p>
              <span className="text-slate-400">Route: </span>
              {d.pickup} to {d.drop}
            </p>
            <p>
              <span className="text-slate-400">Distance: </span>
              {d.distance} {d.distanceUnit}
            </p>
            <p>
              <span className="text-slate-400">Truck: </span>
              {d.truckType}
            </p>
            <p>
              <span className="text-slate-400">Cargo size: </span>
              {d.length} x {d.breadth} x {d.height} m
            </p>
          </div>

          <div className="pt-2 space-y-1.5 border-t border-slate-100">
            {d.charges.map((c) => (
              <div key={c.label} className="flex justify-between gap-3">
                <span>{c.label}</span>
                <span className="font-medium text-slate-900">{money(c.amount)}</span>
              </div>
            ))}
            {d.taxPercent > 0 && (
              <div className="flex justify-between gap-3">
                <span>
                  {d.taxLabel} ({d.taxPercent}%)
                </span>
                <span className="font-medium text-slate-900">{money(d.taxAmount)}</span>
              </div>
            )}
          </div>

          <div className="flex justify-between items-center rounded-xl bg-slate-900 px-4 py-3 text-white">
            <span className="font-semibold">Total</span>
            <span className="text-xl font-bold text-teal-300">{money(d.totalPrice)}</span>
          </div>

          {d.terms && d.terms.trim() !== "" && (
            <div className="pt-2">
              <p className="text-[11px] font-semibold tracking-wide text-slate-400 mb-1">TERMS &amp; CONDITIONS</p>
              <p className="whitespace-pre-line text-xs text-slate-600">{d.terms.trim()}</p>
            </div>
          )}
        </div>

        <div className="px-5 pb-5">
          {accepted ? (
            <div className="flex items-center gap-3 rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-green-800">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">Quote accepted. Thank you!</p>
                <p>{company ? `${company} will` : "They will"} contact you to confirm the booking.</p>
              </div>
            </div>
          ) : quote.expired ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
              This quote has expired. Please contact {company || "the sender"} for a new one.
            </div>
          ) : (
            <>
              <button
                onClick={onAccept}
                disabled={accepting}
                className="w-full rounded-xl bg-teal-600 py-4 text-base font-semibold text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.99] disabled:opacity-60"
              >
                {accepting ? "Please wait…" : "Accept quote"}
              </button>
              {error && <p className="mt-2 text-center text-sm text-red-600">{error}</p>}
            </>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-slate-400">Powered by Fletz</p>
    </div>
  );
}

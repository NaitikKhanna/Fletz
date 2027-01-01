
import { useEffect, useState } from "react";
import {
  Share2,
  MessageCircle,
  Copy,
  Check,
  FileText,
  Download,
  ChevronDown,
} from "lucide-react";
import { CurrencyCode, formatDate, formatMoney } from "./region";
import { downloadQuotePdf } from "./quotePdf";
import { getOrCreateQuoteLink } from "./quoteLink";

export type ChargeLine = {
  label: string;
  amount: number;
};

export type QuoteInput = {
  companyName?: string;
  logoDataUrl?: string | null;
  quoteDate?: string;
  customerName: string;
  pickup: string;
  drop: string;
  distance: string;
  length: string;
  breadth: string;
  height: string;
  volume: number;
  truckType: string;
  charges: ChargeLine[];
  taxLabel: string;
  taxPercent: number;
  taxAmount: number;
  totalPrice: number;
  currency: CurrencyCode;
  distanceUnit: "km" | "miles";
  dateFormat: "dmy" | "mdy";
  quoteNumber?: string;
  gstNumber?: string;
  terms?: string;
  validityDays?: number;
  companyPhone?: string;
  companyEmail?: string;
  companyAddress?: string;
  paymentDetails?: string;
  brandColor?: string;
  buy?: number;
};

export function buildQuoteText(p: QuoteInput) {
  const money = (n: number) => formatMoney(n, p.currency);
  const u = p.distanceUnit;
  const lines: string[] = [];

  if (p.companyName?.trim()) {
    lines.push(p.companyName.trim());
  }

  if (p.gstNumber?.trim()) {
    lines.push(`${p.taxLabel} No: ${p.gstNumber.trim()}`);
  }

  if (p.quoteDate) {
    lines.push(`Date: ${p.quoteDate}`);
  }

  lines.push(
    `Quote for ${p.customerName}`,
    `Route: ${p.pickup} to ${p.drop}`,
    `Distance: ${p.distance} ${u}`,
    `Cargo size: ${p.length} x ${p.breadth} x ${p.height} m (volume ${p.volume.toFixed(2)} cubic meters)`,
    `Truck: ${p.truckType}`,
  );

  for (const c of p.charges) {
    lines.push(`${c.label}: ${money(c.amount)}`);
  }

  if (p.taxPercent > 0) {
    lines.push(`${p.taxLabel} (${p.taxPercent}%): ${money(p.taxAmount)}`);
  }

  lines.push(`Total price: ${money(p.totalPrice)}`);

  if (p.validityDays && p.validityDays > 0) {
    lines.push(`Valid for ${p.validityDays} days`);
  }

  return lines.join("\n");
}

export default function QuoteCard(
  props: QuoteInput & { localQuoteId?: string },
) {
  const [copied, setCopied] = useState(false);
  const [shareAvailable, setShareAvailable] = useState(false);
  const [more, setMore] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    setShareAvailable(
      typeof navigator !== "undefined" &&
        typeof navigator.share === "function",
    );
  }, []);

  const quoteText = buildQuoteText(props);

  const money = (n: number) => formatMoney(n, props.currency);
  const u = props.distanceUnit;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(quoteText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed", err);
    }
  }

  async function handleShare() {
    try {
      await navigator.share({ text: quoteText });
    } catch {
      // User cancelled sharing or sharing was unavailable.
    }
  }

  async function handlePdf() {
    const validTill =
      props.validityDays && props.validityDays > 0
        ? formatDate(
            new Date(Date.now() + props.validityDays * 86400000),
            props.dateFormat,
          )
        : undefined;

    try {
      await downloadQuotePdf({
        ...props,
        validTill,
      });
    } catch (err) {
      console.error("PDF failed", err);
      alert(
        "PDF failed: " +
          (err instanceof Error ? err.message : String(err)),
      );
    }
  }

  async function handleSendLink() {
    if (sending) return;

    setSending(true);

    // Open the tab immediately so the browser does not block it.
    const w = window.open("about:blank", "_blank");

    try {
      const validTill =
        props.validityDays && props.validityDays > 0
          ? formatDate(
              new Date(Date.now() + props.validityDays * 86400000),
              props.dateFormat,
            )
          : undefined;

      const data = {
        ...props,
        validTill,
        logoDataUrl:
          props.logoDataUrl && props.logoDataUrl.length < 400000
            ? props.logoDataUrl
            : null,
      };

      const link = await getOrCreateQuoteLink(
        props.localQuoteId || "",
        data,
        props.validityDays,
      );

      const company = (props.companyName || "Your company").trim();

      const text = link
        ? `Quote from ${company} for ${money(props.totalPrice)}${
            validTill ? ` (valid till ${validTill})` : ""
          }. View and accept it here: ${link}`
        : quoteText;

      const url = `https://wa.me/?text=${encodeURIComponent(text)}`;

      if (w) {
        w.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      console.error("WhatsApp link failed", err);

      if (w) {
        w.close();
      }

      alert(
        "Could not prepare the WhatsApp link: " +
          (err instanceof Error ? err.message : String(err)),
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-5 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden animate-[fadeIn_0.3s_ease-out]">
      {/* Quote header */}
      <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center gap-3">
        {props.logoDataUrl ? (
          <img
            src={props.logoDataUrl}
            alt="Company logo"
            className="w-9 h-9 rounded-lg object-cover bg-white/10"
          />
        ) : (
          <FileText className="w-5 h-5" />
        )}

        <div className="flex-1 min-w-0">
          {props.companyName?.trim() ? (
            <span className="font-semibold block truncate">
              {props.companyName.trim()}
            </span>
          ) : (
            <span className="font-semibold">Quote</span>
          )}

          {props.quoteDate && (
            <span className="block text-xs text-slate-400">
              {props.quoteDate}
            </span>
          )}

          {props.gstNumber?.trim() && (
            <span className="block text-xs text-slate-400">
              {props.taxLabel} No: {props.gstNumber.trim()}
            </span>
          )}
        </div>

        {props.companyName?.trim() && (
          <span className="text-sm text-slate-300">Quote</span>
        )}
      </div>

      {/* Quote body */}
      <div className="px-5 py-4 space-y-1.5 text-sm text-slate-700">
        <p className="text-base font-semibold text-slate-900">
          Quote for {props.customerName}
        </p>

        {typeof props.buy === "number" && props.buy > 0 && (
          <p className="text-xs text-slate-500">
            Buy: {money(props.buy)} · Sell: {money(props.totalPrice)} ·
            Margin: {money(props.totalPrice - props.buy)} (
            {Math.round(
              ((props.totalPrice - props.buy) / props.buy) * 100,
            )}
            %)
          </p>
        )}

        <p>
          Route: {props.pickup} to {props.drop}
        </p>

        <p>
          Distance: {props.distance} {u}
        </p>

        <p>
          Cargo size: {props.length} x {props.breadth} x {props.height} m
          (volume {props.volume.toFixed(2)} cubic meters)
        </p>

        <p>Truck: {props.truckType}</p>

        <div className="pt-1 space-y-1">
          {props.charges.map((c, index) => (
            <div
              key={`${c.label}-${index}`}
              className="flex justify-between"
            >
              <span>{c.label}</span>
              <span className="font-medium text-slate-900">
                {money(c.amount)}
              </span>
            </div>
          ))}

          {props.taxPercent > 0 && (
            <div className="flex justify-between">
              <span>
                {props.taxLabel} ({props.taxPercent}%)
              </span>
              <span className="font-medium text-slate-900">
                {money(props.taxAmount)}
              </span>
            </div>
          )}
        </div>

        <p className="pt-2 text-base font-semibold text-slate-900 border-t border-slate-200">
          Total price: {money(props.totalPrice)}
        </p>

        {props.validityDays && props.validityDays > 0 && (
          <p className="text-xs text-slate-500">
            Valid for {props.validityDays} days
          </p>
        )}
      </div>

      {/* Action buttons */}
      <div className="px-5 pb-5 space-y-2">
        <button
          type="button"
          onClick={handleSendLink}
          disabled={sending}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-green-600 py-3.5 text-base font-semibold text-white hover:bg-green-700 active:scale-[0.99] disabled:opacity-60"
        >
          <MessageCircle className="w-5 h-5" />
          {sending ? "Preparing…" : "Send on WhatsApp"}
        </button>

        <button
          type="button"
          onClick={() => setMore(!more)}
          className="w-full flex items-center justify-center gap-1 text-sm text-slate-500 hover:text-slate-700"
        >
          More options
          <ChevronDown
            className={`w-4 h-4 transition-transform ${
              more ? "rotate-180" : ""
            }`}
          />
        </button>

        {more && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePdf}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <Check className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copied ? "Copied" : "Copy quote"}
            </button>

            {shareAvailable && (
              <button
                type="button"
                onClick={handleShare}
                className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

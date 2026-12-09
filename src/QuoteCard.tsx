import { useEffect, useState } from "react";
import { Share2, MessageCircle, Copy, Check, FileText } from "lucide-react";

export type ChargeLine = { label: string; amount: number };

type QuoteInput = {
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
  gstPercent: number;
  gstAmount: number;
  totalPrice: number;
  taxLabel?: string;
  currency?: string;
  distanceUnit?: string;
  weightUnit?: string;
};

function formatMoney(n: number, currency = "₹") {
  const symbol = currency === "AED" ? "AED " : currency;
  const locale = currency === "₹" ? "en-IN" : "en-US";
  return `${symbol}${n.toLocaleString(locale, { maximumFractionDigits: 2 })}`;
}

export function buildQuoteText(p: QuoteInput) {
  const lines: string[] = [];

  if (p.companyName?.trim()) lines.push(p.companyName.trim());
  if (p.quoteDate) lines.push(`Date: ${p.quoteDate}`);

  lines.push(
    `Quote for ${p.customerName}`,
    `Route: ${p.pickup} to ${p.drop}`,
    `Distance: ${p.distance} ${p.distanceUnit || "km"}`,
    `Cargo size: ${p.length} x ${p.breadth} x ${p.height} m (volume ${p.volume.toFixed(2)} cubic meters)`,
    `Truck: ${p.truckType}`,
  );

  for (const charge of p.charges) {
    lines.push(`${charge.label}: ${formatMoney(charge.amount, p.currency)}`);
  }

  if (p.gstPercent > 0) {
    lines.push(
      `${p.taxLabel || "GST"} (${p.gstPercent}%): ${formatMoney(p.gstAmount, p.currency)}`,
    );
  }

  lines.push(`Total price: ${formatMoney(p.totalPrice, p.currency)}`);
  return lines.join("\n");
}

export default function QuoteCard(props: QuoteInput) {
  const [copied, setCopied] = useState(false);
  const [shareAvailable, setShareAvailable] = useState(false);

  useEffect(() => {
    setShareAvailable(
      typeof navigator !== "undefined" &&
        typeof navigator.share === "function",
    );
  }, []);

  const quoteText = buildQuoteText(props);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(quoteText)}`;

  async function handleShare() {
    try {
      await navigator.share({ text: quoteText });
    } catch {
      // The user cancelled sharing.
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(quoteText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard access may be unavailable.
    }
  }

  return (
    <div className="mt-5 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden animate-[fadeIn_0.3s_ease-out]">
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
        </div>

        {props.companyName?.trim() && (
          <span className="text-sm text-slate-300">Quote</span>
        )}
      </div>

      <div className="px-5 py-4 space-y-1.5 text-sm text-slate-700">
        <p className="text-base font-semibold text-slate-900">
          Quote for {props.customerName}
        </p>
        <p>Route: {props.pickup} to {props.drop}</p>
        <p>
          Distance: {props.distance} {props.distanceUnit || "km"}
        </p>
        <p>
          Cargo size: {props.length} x {props.breadth} x {props.height} m
          {" "}(volume {props.volume.toFixed(2)} cubic meters)
        </p>
        <p>Truck: {props.truckType}</p>

        <div className="pt-1 space-y-1">
          {props.charges.map((charge) => (
            <div key={charge.label} className="flex justify-between">
              <span>{charge.label}</span>
              <span className="font-medium text-slate-900">
                {formatMoney(charge.amount, props.currency)}
              </span>
            </div>
          ))}

          {props.gstPercent > 0 && (
            <div className="flex justify-between">
              <span>
                {props.taxLabel || "GST"} ({props.gstPercent}%)
              </span>
              <span className="font-medium text-slate-900">
                {formatMoney(props.gstAmount, props.currency)}
              </span>
            </div>
          )}
        </div>

        <p className="pt-2 text-base font-semibold text-slate-900 border-t border-slate-200">
          Total price: {formatMoney(props.totalPrice, props.currency)}
        </p>
      </div>

      <div className="px-5 pb-5 pt-1 flex flex-col gap-2.5">
        {shareAvailable && (
          <button
            onClick={handleShare}
            className="w-full inline-flex items-center justify-center gap-2 bg-orange-500 text-white font-semibold text-base py-3.5 rounded-xl shadow-sm transition hover:bg-orange-600 active:scale-[0.99]"
          >
            <Share2 className="w-5 h-5" />
            Share
          </button>
        )}

        <div className="flex gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 bg-[#25D366] text-white font-semibold text-base py-3.5 rounded-xl shadow-sm transition hover:brightness-105 active:scale-[0.99]"
          >
            <MessageCircle className="w-5 h-5" />
            WhatsApp
          </a>

          <button
            onClick={handleCopy}
            className="flex-1 inline-flex items-center justify-center gap-2 border border-slate-300 text-slate-700 font-semibold text-base py-3.5 rounded-xl transition hover:bg-slate-50 active:scale-[0.99]"
          >
            {copied ? (
              <Check className="w-5 h-5 text-green-600" />
            ) : (
              <Copy className="w-5 h-5" />
            )}
            {copied ? "Copied" : "Copy quote"}
          </button>
        </div>
      </div>
    </div>
  );
}
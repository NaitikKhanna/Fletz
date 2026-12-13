import { useEffect, useState } from "react";
import { Share2, MessageCircle, Copy, Check, FileText, Download } from "lucide-react";
import { CurrencyCode, currencyShort, formatDate, formatMoney } from "./region";
import { downloadQuotePdf } from "./quotePdf";
export type ChargeLine = { label: string; amount: number };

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
};

export function buildQuoteText(p: QuoteInput) {
  const money = (n: number) => formatMoney(n, p.currency);
  const u = p.distanceUnit;
  const lines: string[] = [];
  if (p.companyName && p.companyName.trim() !== "") {
    lines.push(p.companyName.trim());
  }
    if (p.gstNumber && p.gstNumber.trim() !== "") lines.push(`${p.taxLabel} No: ${p.gstNumber.trim()}`);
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
    if (p.validityDays && p.validityDays > 0) lines.push(`Valid for ${p.validityDays} days`);
  return lines.join("\n");
}

export default function QuoteCard(props: QuoteInput) {
  const [copied, setCopied] = useState(false);
  const [shareAvailable, setShareAvailable] = useState(false);

  useEffect(() => {
    setShareAvailable(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const quoteText = buildQuoteText(props);
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(quoteText)}`;
  const money = (n: number) => formatMoney(n, props.currency);
  const u = props.distanceUnit;

    async function handleCopy() {
    try {
      await navigator.clipboard.writeText(quoteText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  async function handleShare() {
    try {
      await navigator.share({ text: quoteText });
    } catch {
      /* cancelled */
    }
  }
  
  async function handlePdf() {
    const validTill =
      props.validityDays && props.validityDays > 0
        ? formatDate(new Date(Date.now() + props.validityDays * 86400000), props.dateFormat)
        : undefined;
    try {
      await downloadQuotePdf({ ...props, validTill });
    } catch {
      /* could not create the PDF */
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
          {props.companyName && props.companyName.trim() !== "" ? (
            <span className="font-semibold block truncate">{props.companyName.trim()}</span>
          ) : (
            <span className="font-semibold">Quote</span>
          )}
          {props.quoteDate && (
            <span className="block text-xs text-slate-400">{props.quoteDate}</span>
          )}
                    {props.gstNumber && props.gstNumber.trim() !== "" && (
            <span className="block text-xs text-slate-400">
              {props.taxLabel} No: {props.gstNumber.trim()}
            </span>
          )}
        </div>
        {props.companyName && props.companyName.trim() !== "" && (
          <span className="text-sm text-slate-300">Quote</span>
        )}
      </div>

      {/* Quote body */}
      <div className="px-5 py-4 space-y-1.5 text-sm text-slate-700">
        <p className="text-base font-semibold text-slate-900">
          Quote for {props.customerName}
        </p>
        <p>Route: {props.pickup} to {props.drop}</p>
        <p>Distance: {props.distance} {u}</p>
        <p>
          Cargo size: {props.length} x {props.breadth} x {props.height} m (volume{" "}
          {props.volume.toFixed(2)} cubic meters)
        </p>
        <p>Truck: {props.truckType}</p>
        <div className="pt-1 space-y-1">
          {props.charges.map((c) => (
            <div key={c.label} className="flex justify-between">
              <span>{c.label}</span>
              <span className="font-medium text-slate-900">{money(c.amount)}</span>
            </div>
          ))}
          {props.taxPercent > 0 && (
            <div className="flex justify-between">
              <span>{props.taxLabel} ({props.taxPercent}%)</span>
              <span className="font-medium text-slate-900">{money(props.taxAmount)}</span>
            </div>
          )}
        </div>
        <p className="pt-2 text-base font-semibold text-slate-900 border-t border-slate-200">
          Total price: {money(props.totalPrice)}
        </p>
                {props.validityDays && props.validityDays > 0 ? (
          <p className="text-xs text-slate-500">Valid for {props.validityDays} days</p>
        ) : null}
      </div>

      {/* Action buttons */}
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
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-5 h-5" />}
            {copied ? "Copied" : "Copy quote"}
          </button>
        </div>
                <button
          onClick={handlePdf}
          className="w-full inline-flex items-center justify-center gap-2 border border-slate-300 text-slate-700 font-semibold text-base py-3.5 rounded-xl transition hover:bg-slate-50 active:scale-[0.99]"
        >
          <Download className="w-5 h-5" />
          Download PDF
        </button>
      </div>
    </div>
  );
}



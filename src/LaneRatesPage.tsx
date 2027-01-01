import { useRef, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  X,
  Upload,
  Send,
  MessageCircle,
  Copy,
  Check,
  Sparkles,
} from "lucide-react";
import { enterNext } from "./enterNext";
import { loadRates } from "./rates";
import Toast from "./Toast";
import { readRatesWithAI } from "./aiRead";
import { getTruckTypes, formatCurrency, loadAppSettings } from "./appSettings";
import {
  LaneRate,
  loadLaneRates,
  saveLaneRates,
  addLaneRates,
  parseRateSheet,
  parseWhatsAppRates,
  daysAgo,
  todayStr,
} from "./lanes";

type PreviewRow = { from: string; to: string; truckType: string; rate: string; on: boolean };
type AiRow = PreviewRow & { carrier: string; note: string };

export type RatePrefill = { from: string; to: string; truckType: string; cargo: string } | null;

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100";

const money = formatCurrency;

function cleanNumber(v: string) {
  const cleaned = v.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : cleaned;
}

const SAMPLE = `From,To,Truck,Rate,Carrier
Mumbai,Pune,Mini truck,9500,Shree Transport
Mumbai,Delhi,Large truck,62000,Kumar Carriers
Chennai,Bangalore,Medium truck,18500,Sai Logistics`;

export default function LaneRatesPage({
  prefill,
  onUse,
}: {
  prefill?: RatePrefill;
  onUse?: (r: LaneRate) => void;
}) {
  const margin = loadRates().marginPercent || 0;
  const truckTypes = getTruckTypes();
  const [list, setList] = useState<LaneRate[]>(loadLaneRates);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"ask" | "add" | "saved">("ask");

  // Request rate (message to a carrier)
  const [req, setReq] = useState({
    from: prefill?.from || "",
    to: prefill?.to || "",
    truck: prefill?.truckType || "",
    cargo: prefill?.cargo || "",
    pickup: "",
    phone: "",
  });
  const [copied, setCopied] = useState(false);
  const msgRef = useRef<HTMLTextAreaElement>(null);
  const [customMsg, setCustomMsg] = useState<string | null>(null);
  const company = loadAppSettings().companyName?.trim() || "";

  // Add rate
  const [showAdd, setShowAdd] = useState(false);
  const [add, setAdd] = useState({ from: "", to: "", truckType: "", rate: "", carrier: "", note: "" });
  const [addError, setAddError] = useState<string | null>(null);

  // Import
  const [showImport, setShowImport] = useState(false);
  const [pasted, setPasted] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // AI reading of PDFs and photos
  const aiRef = useRef<HTMLInputElement>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiRows, setAiRows] = useState<AiRow[]>([]);
  const [aiMsg, setAiMsg] = useState<string | null>(null);

  // Paste a carrier's WhatsApp reply
  const [wa, setWa] = useState({ text: "", carrier: "" });
  const [waRows, setWaRows] = useState<PreviewRow[]>([]);
  const [waUnread, setWaUnread] = useState<string[]>([]);
  const [waMsg, setWaMsg] = useState<string | null>(null);

  function readWhatsApp() {
    const { rows, unread } = parseWhatsAppRates(wa.text);
    setWaRows(rows.map((r) => ({ ...r, rate: String(r.rate), on: true })));
    setWaUnread(unread);
    setWaMsg(rows.length === 0 ? "No rates found. Each line needs a route and a rate, like Mumbai-Pune 14ft 9500." : null);
  }

  function updateWaRow(i: number, patch: Partial<PreviewRow>) {
    setWaRows(waRows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  // After any save: show a clear green message, mark the new rows and scroll to the list
  const [toast, setToast] = useState<{ id: number; message: string; actionLabel?: string; onAction?: () => void } | null>(null);
  const [newIds, setNewIds] = useState<string[]>([]);
  const newTimer = useRef<number | null>(null);

  function showToast(message: string, actionLabel?: string, onAction?: () => void) {
    setToast({ id: Date.now(), message, actionLabel, onAction });
  }
  const listRef = useRef<HTMLDivElement>(null);

  function showAdded(before: LaneRate[], message: string) {
    const fresh = loadLaneRates();
    const old = new Set(before.map((r) => r.id));
    setList(fresh);
    setNewIds(fresh.filter((r) => !old.has(r.id)).map((r) => r.id));
    // the green outline and NEW tag fade away by themselves
    if (newTimer.current) window.clearTimeout(newTimer.current);
    newTimer.current = window.setTimeout(() => setNewIds([]), 6000);
    showToast(message);
    setSearch("");
    setShowAdd(false);
    setShowImport(false);
    setTab("saved");
    setImportMsg(null);
    window.setTimeout(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function saveWaRows() {
    const chosen = waRows.filter((r) => r.on && r.from.trim() && r.to.trim() && parseFloat(r.rate) > 0);
    if (chosen.length === 0) {
      setWaMsg("Tick at least one row with a route and a rate.");
      return;
    }
    const before = list;
    addLaneRates(
      chosen.map((r) => ({
        from: r.from.trim(),
        to: r.to.trim(),
        truckType: r.truckType.trim(),
        rate: parseFloat(r.rate),
        carrier: wa.carrier.trim(),
        date: todayStr(),
        note: "",
      }))
    );
    showAdded(before, `Saved ${chosen.length} rate${chosen.length === 1 ? "" : "s"} from the WhatsApp reply`);
    setWaMsg(null);
    setWaRows([]);
    setWaUnread([]);
    setWa({ text: "", carrier: wa.carrier });
  }

  // Delete right away, with an Undo that brings the removed rates back for a few seconds
  function removeRates(ids: string[], message: string) {
    const before = list;
    const gone = new Set(ids);
    persist(before.filter((r) => !gone.has(r.id)));
    showToast(message, "Undo", () => {
      const current = new Set(loadLaneRates().map((r) => r.id));
      persist(before.filter((r) => gone.has(r.id) || current.has(r.id)));
      setToast(null);
    });
  }

  function persist(next: LaneRate[]) {
    setList(next);
    saveLaneRates(next);
  }

  // ----- Request rate message -----
  const pickupText = req.pickup
    ? new Date(req.pickup + "T00:00:00").toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
  const autoMessage = [
    "Hello, I need a rate for this load:",
    "",
    `Route: ${req.from.trim() || "____"} to ${req.to.trim() || "____"}`,
    ...(req.truck ? [`Truck: ${req.truck}`] : []),
    ...(req.cargo.trim() ? [`Cargo: ${req.cargo.trim()}`] : []),
    ...(pickupText ? [`Pickup date: ${pickupText}`] : []),
    "",
    "Please share your best rate. Thank you.",
    ...(company ? [company] : []),
  ].join("\n");

  // The user can edit the message before sending; editing stops the auto-fill
  const message = customMsg ?? autoMessage;

  const canSend = req.from.trim() !== "" && req.to.trim() !== "";

  function sendWhatsApp() {
    const phone = req.phone.replace(/[^0-9]/g, "");
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  // ----- Add a rate by hand -----
  function saveRate() {
    const rate = parseFloat(add.rate);
    if (!add.from.trim() || !add.to.trim() || !rate || rate <= 0) {
      setAddError("Enter From, To and a rate");
      return;
    }
    const before = list;
    addLaneRates([
      {
        from: add.from.trim(),
        to: add.to.trim(),
        truckType: add.truckType,
        rate,
        carrier: add.carrier.trim(),
        date: todayStr(),
        note: add.note.trim(),
      },
    ]);
    showAdded(before, "Rate saved");
    setAdd({ from: "", to: "", truckType: "", rate: "", carrier: "", note: "" });
    setAddError(null);
  }

  // ----- Import -----
  function runImport(texts: string[]) {
    const rows: Omit<LaneRate, "id">[] = [];
    let skipped = 0;
    for (const t of texts) {
      const r = parseRateSheet(t);
      rows.push(...r.rows);
      skipped += r.skipped;
    }
    if (rows.length === 0) {
      setImportMsg(
        "Could not find any rates. Each row needs From, To and Rate. Try the sample format below."
      );
      return;
    }
    const before = list;
    addLaneRates(rows);
    setPasted("");
    showAdded(
      before,
      `Imported ${rows.length} rate${rows.length === 1 ? "" : "s"}${
        skipped > 0 ? `. Skipped ${skipped} row${skipped === 1 ? "" : "s"} without a route or rate` : ""
      }`
    );
  }

  // Excel files are opened in the browser, every sheet is read like a CSV
  async function readExcel(file: File) {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      runImport(
        wb.SheetNames.map((n) => XLSX.utils.sheet_to_csv(wb.Sheets[n], { dateNF: "yyyy-mm-dd" }))
      );
    } catch {
      setImportMsg("Could not read this Excel file. Try saving it as CSV, or copy the cells and paste them below.");
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (/\.xlsx?$/i.test(file.name)) {
      readExcel(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => runImport([String(reader.result || "")]);
    reader.readAsText(file);
  }

  // ----- AI reading of a PDF or photo -----
  async function onAiFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAiBusy(true);
    setAiMsg(null);
    setAiRows([]);
    const r = await readRatesWithAI(file);
    setAiBusy(false);
    if (r.error) {
      setAiMsg(r.error);
      return;
    }
    if (r.rates.length === 0) {
      setAiMsg("No rates found in this file.");
      return;
    }
    setAiRows(
      r.rates.map((x) => ({
        from: x.from,
        to: x.to,
        truckType: x.truckType || "",
        rate: String(x.rate),
        on: true,
        carrier: x.carrier || "",
        note: x.note || "",
      }))
    );
  }

  function updateAiRow(i: number, patch: Partial<AiRow>) {
    setAiRows(aiRows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  function saveAiRows() {
    const chosen = aiRows.filter((r) => r.on && r.from.trim() && r.to.trim() && parseFloat(r.rate) > 0);
    if (chosen.length === 0) {
      setAiMsg("Tick at least one row with a route and a rate.");
      return;
    }
    const before = list;
    addLaneRates(
      chosen.map((r) => ({
        from: r.from.trim(),
        to: r.to.trim(),
        truckType: r.truckType.trim(),
        rate: parseFloat(r.rate),
        carrier: r.carrier.trim(),
        date: todayStr(),
        note: r.note.trim(),
      }))
    );
    showAdded(before, `Saved ${chosen.length} rate${chosen.length === 1 ? "" : "s"} read by AI`);
    setAiRows([]);
    setAiMsg(null);
  }

  const q = search.trim().toLowerCase();
  const shown = list.filter(
    (r) =>
      !q ||
      r.from.toLowerCase().includes(q) ||
      r.to.toLowerCase().includes(q) ||
      r.carrier.toLowerCase().includes(q)
  );

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32 space-y-4">
            <div>
        <h2 className="text-lg font-bold">Lane Rates</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Rates you get from carriers. Not shown to customers.
        </p>
      </div>

      {/* Toggle: Ask a carrier / Add rates / Saved rates */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setTab("ask")}
          className={`rounded-xl border-2 px-2 py-3 text-sm font-semibold leading-tight transition active:scale-[0.97] ${
            tab === "ask"
              ? "border-sky-500 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300"
              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
          }`}
        >
          Ask rate
        </button>
        <button
          type="button"
          onClick={() => setTab("add")}
          className={`rounded-xl border-2 px-2 py-3 text-sm font-semibold leading-tight transition active:scale-[0.97] ${
            tab === "add"
              ? "border-sky-500 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300"
              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
          }`}
        >
          Add rates
        </button>
        <button
          type="button"
          onClick={() => setTab("saved")}
          className={`rounded-xl border-2 px-2 py-3 text-sm font-semibold leading-tight transition active:scale-[0.97] ${
            tab === "saved"
              ? "border-sky-500 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300"
              : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
          }`}
        >
          Saved rates ({list.length})
        </button>
      </div>

      {tab === "ask" && (
      <>
      {/* Request rate */}
      <div
        onKeyDown={enterNext()}
        className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 p-4 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Send className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h3 className="font-semibold">Ask a carrier for a rate</h3>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            className={input}
            enterKeyHint="next"
            placeholder="From"
            value={req.from}
            onChange={(e) => setReq({ ...req, from: e.target.value })}
          />
          <input
            className={input}
            enterKeyHint="next"
            placeholder="To"
            value={req.to}
            onChange={(e) => setReq({ ...req, to: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <select
            className={input}
            value={req.truck}
            onChange={(e) => setReq({ ...req, truck: e.target.value })}
          >
            <option value="">Any truck</option>
            {truckTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            className={input}
            enterKeyHint="next"
            type="date"
            value={req.pickup}
            onChange={(e) => setReq({ ...req, pickup: e.target.value })}
          />
        </div>
        <input
          className={input}
          enterKeyHint="next"
          placeholder={`Cargo (e.g. 2 x 1.5 x 1.5 m, 800 ${loadAppSettings().weightUnit})`}
          value={req.cargo}
          onChange={(e) => setReq({ ...req, cargo: e.target.value })}
        />
        <input
          className={input}
          enterKeyHint="next"
          type="tel"
          placeholder={`Carrier's WhatsApp number (${loadAppSettings().phoneCountryCode}, optional)`}
          value={req.phone}
          onChange={(e) => setReq({ ...req, phone: e.target.value })}
        />

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">You can edit this message before sending.</p>
          <button
            type="button"
            onClick={() => {
              setCustomMsg("");
              window.setTimeout(() => msgRef.current?.focus(), 0);
            }}
            aria-label="Clear message"
            title="Clear message"
            className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 active:scale-95"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
        </div>
        <textarea
          ref={msgRef}
          className={input + " min-h-[170px] text-sm"}
          value={message}
          onChange={(e) => setCustomMsg(e.target.value)}
        />
        {customMsg !== null && (
          <button
            type="button"
            onClick={() => setCustomMsg(null)}
            className="text-xs font-medium text-sky-700 dark:text-sky-300 underline underline-offset-2"
          >
            Reset message
          </button>
        )}

        <div className="flex gap-3">
          <button
            onClick={sendWhatsApp}
            disabled={!canSend}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 active:scale-[0.98] disabled:opacity-50"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </button>
          <button
            onClick={copyMessage}
            disabled={!canSend}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-sky-300 dark:border-sky-500/40 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold text-sky-700 dark:text-sky-300 transition active:scale-[0.98] disabled:opacity-50"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
          When the carrier replies, paste it in{" "}
          <button
            type="button"
            onClick={() => setTab("add")}
            className="font-semibold text-sky-700 dark:text-sky-300 underline underline-offset-2"
          >
            Add rates
          </button>{" "}
          and it fills your next quote automatically.
        </p>
      </div>

      </>
      )}

      {tab === "add" && (
      <>
      {/* Paste a carrier's WhatsApp reply */}
      <div
        onKeyDown={enterNext()}
        className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <div className="flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h3 className="font-semibold">Paste a carrier's WhatsApp reply</h3>
        </div>
        <input
          className={input}
          enterKeyHint="next"
          placeholder="Carrier name (optional)"
          value={wa.carrier}
          onChange={(e) => setWa({ ...wa, carrier: e.target.value })}
        />
        <textarea
          className={input + " min-h-[100px] text-sm"}
          placeholder={"Paste here, e.g.\nMumbai-Pune 14ft 9500\nMumbai to Delhi 32ft 62k"}
          value={wa.text}
          onChange={(e) => setWa({ ...wa, text: e.target.value })}
        />
        <button
          onClick={readWhatsApp}
          disabled={!wa.text.trim()}
          className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98] disabled:opacity-50"
        >
          Read rates
        </button>

        {waRows.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Check the rates below. You can edit any box or untick a row.
            </p>
            {waRows.map((r, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 grid grid-cols-[auto_1fr_1fr] gap-2 items-center"
              >
                <input
                  type="checkbox"
                  checked={r.on}
                  onChange={(e) => updateWaRow(i, { on: e.target.checked })}
                  className="w-5 h-5 accent-sky-600"
                />
                <input
                  className={input + " !py-2 !text-sm"}
                  value={r.from}
                  onChange={(e) => updateWaRow(i, { from: e.target.value })}
                />
                <input
                  className={input + " !py-2 !text-sm"}
                  value={r.to}
                  onChange={(e) => updateWaRow(i, { to: e.target.value })}
                />
                <span />
                <input
                  className={input + " !py-2 !text-sm"}
                  placeholder="Truck"
                  value={r.truckType}
                  onChange={(e) => updateWaRow(i, { truckType: e.target.value })}
                />
                <input
                  className={input + " !py-2 !text-sm"}
                  inputMode="decimal"
                  placeholder={`Rate ${loadAppSettings().currency}`}
                  value={r.rate}
                  onChange={(e) => updateWaRow(i, { rate: cleanNumber(e.target.value) })}
                />
              </div>
            ))}
            <button
              onClick={saveWaRows}
              className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98]"
            >
              Save selected rates
            </button>
          </div>
        )}

        {waUnread.length > 0 && (
          <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-3 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="font-semibold">Could not read:</div>
            {waUnread.map((l, i) => (
              <div key={i} className="truncate">
                {l}
              </div>
            ))}
          </div>
        )}
        {waMsg && <p className="text-sm rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2">{waMsg}</p>}
      </div>

      {/* Add / import buttons */}
      <div className="flex gap-3">
        <button
          onClick={() => {
            setShowAdd(!showAdd);
            setShowImport(false);
          }}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 active:scale-[0.98]"
        >
          {showAdd ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showAdd ? "Close" : "Add rate"}
        </button>
        <button
          onClick={() => {
            setShowImport(!showImport);
            setShowAdd(false);
            setImportMsg(null);
          }}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-300 dark:border-sky-500/40 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-semibold text-sky-700 dark:text-sky-300 transition active:scale-[0.98]"
        >
          {showImport ? <X className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
          {showImport ? "Close" : "Import rate sheet"}
        </button>
      </div>

      {showAdd && (
        <div
          onKeyDown={enterNext(saveRate)}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-3"
        >
          <h3 className="font-semibold">New carrier rate</h3>
          <div className="grid grid-cols-2 gap-3">
            <input
              className={input}
              enterKeyHint="next"
              placeholder="From *"
              value={add.from}
              onChange={(e) => setAdd({ ...add, from: e.target.value })}
            />
            <input
              className={input}
              enterKeyHint="next"
              placeholder="To *"
              value={add.to}
              onChange={(e) => setAdd({ ...add, to: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              className={input}
              value={add.truckType}
              onChange={(e) => setAdd({ ...add, truckType: e.target.value })}
            >
              <option value="">Any truck</option>
              {truckTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <input
              className={input}
              enterKeyHint="next"
              type="text"
              inputMode="decimal"
              placeholder={`Rate (${loadAppSettings().currency}) *`}
              value={add.rate}
              onChange={(e) => setAdd({ ...add, rate: cleanNumber(e.target.value) })}
            />
          </div>
          <input
            className={input}
            enterKeyHint="next"
            placeholder="Carrier name"
            value={add.carrier}
            onChange={(e) => setAdd({ ...add, carrier: e.target.value })}
          />
          <input
            className={input}
            enterKeyHint="next"
            placeholder="Note (optional)"
            value={add.note}
            onChange={(e) => setAdd({ ...add, note: e.target.value })}
          />
          {addError && <p className="text-sm text-red-600">{addError}</p>}
          <button
            onClick={saveRate}
            className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98]"
          >
            Save rate
          </button>
        </div>
      )}

      {showImport && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-3">
          <h3 className="font-semibold">Import a carrier rate sheet</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Upload an Excel or CSV file, or copy the cells from Excel and paste them here. Each row needs From, To
            and Rate. Truck, Carrier and Date are optional.
          </p>
          <input ref={aiRef} type="file" accept=".pdf,image/*" onChange={onAiFile} className="hidden" />
          <button
            onClick={() => aiRef.current?.click()}
            disabled={aiBusy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98] disabled:opacity-70"
          >
            {aiBusy ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Reading, this takes a few seconds
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Read a PDF or photo with AI
              </>
            )}
          </button>
          {aiMsg && <p className="text-sm rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2">{aiMsg}</p>}
          {aiRows.length > 0 && (
            <div onKeyDown={enterNext()} className="space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                AI can make mistakes. Check every rate below, edit any box or untick a row.
              </p>
              {aiRows.map((r, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 grid grid-cols-[auto_1fr_1fr] gap-2 items-center"
                >
                  <input
                    type="checkbox"
                    checked={r.on}
                    onChange={(e) => updateAiRow(i, { on: e.target.checked })}
                    className="w-5 h-5 accent-sky-600"
                  />
                  <input className={input + " !py-2 !text-sm"} enterKeyHint="next" value={r.from} onChange={(e) => updateAiRow(i, { from: e.target.value })} />
                  <input className={input + " !py-2 !text-sm"} enterKeyHint="next" value={r.to} onChange={(e) => updateAiRow(i, { to: e.target.value })} />
                  <span />
                  <input className={input + " !py-2 !text-sm"} enterKeyHint="next" placeholder="Truck" value={r.truckType} onChange={(e) => updateAiRow(i, { truckType: e.target.value })} />
                  <input className={input + " !py-2 !text-sm"} enterKeyHint="next" inputMode="decimal" placeholder={`Rate ${loadAppSettings().currency}`} value={r.rate} onChange={(e) => updateAiRow(i, { rate: cleanNumber(e.target.value) })} />
                  <span />
                  <input className={input + " !py-2 !text-sm"} enterKeyHint="next" placeholder="Carrier" value={r.carrier} onChange={(e) => updateAiRow(i, { carrier: e.target.value })} />
                  <input className={input + " !py-2 !text-sm"} enterKeyHint="next" placeholder="Note" value={r.note} onChange={(e) => updateAiRow(i, { note: e.target.value })} />
                </div>
              ))}
              <button
                onClick={saveAiRows}
                className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98]"
              >
                Save selected rates
              </button>
            </div>
          )}
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.txt,.tsv" onChange={onFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-300 dark:border-sky-500/40 px-4 py-3 text-sm font-semibold text-sky-700 dark:text-sky-300 transition active:scale-[0.98]"
          >
            <Upload className="w-4 h-4" />
            Choose Excel or CSV file
          </button>
          <textarea
            className={input + " min-h-[120px] font-mono text-sm"}
            placeholder="Or paste rows here"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <div className="flex gap-3">
            <button
              onClick={() => runImport([pasted])}
              disabled={!pasted.trim()}
              className="flex-1 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98] disabled:opacity-50"
            >
              Import pasted rows
            </button>
            <button
              onClick={() => setPasted(SAMPLE)}
              className="rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-3 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Try sample
            </button>
          </div>
          {importMsg && (
            <p className="text-sm rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2">{importMsg}</p>
          )}
        </div>
      )}

      </>
      )}

      {/* Saved rates */}
      {tab === "saved" && (
      <div ref={listRef} className="space-y-3 scroll-mt-20">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Saved rates ({list.length})</h3>
          {list.length > 0 && (
            <button
              className="text-sm text-slate-500 hover:text-red-600"
              onClick={() => removeRates(list.map((r) => r.id), `Deleted ${list.length} rate${list.length === 1 ? "" : "s"}`)}
            >
              Delete all
            </button>
          )}
        </div>

        {list.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className={input + " pl-10"}
              placeholder="Search city or carrier"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}

        {list.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No rates yet. Import a carrier's rate sheet or add one by hand. Your calculator will then
            suggest the saved rate when you enter the same route.
          </div>
        )}

        {shown.map((r) => (
          <div
            key={r.id}
            className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm p-4 flex items-center gap-3 ${
              newIds.includes(r.id)
                ? "border-green-400 dark:border-green-500/60 ring-2 ring-green-100 dark:ring-green-500/20"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="font-semibold truncate">
                {r.from} <span className="text-slate-400">to</span> {r.to}
                {newIds.includes(r.id) && (
                  <span className="ml-2 rounded-full bg-green-100 dark:bg-green-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-green-700 dark:text-green-300 align-middle">
                    New
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {[r.truckType || "Any truck", r.carrier, daysAgo(r.date)].filter(Boolean).join(" · ")}
              </div>
              {r.note && <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{r.note}</div>}
            </div>
            <div className="text-right">
                            <div className="font-bold text-sky-700 dark:text-sky-300">{money(r.rate)}</div>
              {onUse && (
                <button
                  onClick={() => onUse(r)}
                  className="mt-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white active:scale-95"
                >
                  Use in quote{margin > 0 ? ` · sell ${money(r.rate * (1 + margin / 100))}` : ""}
                </button>
              )}
              <button
                className="text-slate-400 hover:text-red-600 p-1"
                aria-label="Delete rate"
                onClick={() => removeRates([r.id], "Rate deleted")}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {list.length > 0 && shown.length === 0 && (
          <p className="text-sm text-slate-500 text-center">Nothing matches your search.</p>
        )}
      </div>
      )}
      {toast && (
        <Toast
          key={toast.id}
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onClose={() => setToast(null)}
        />
      )}
    </main>
  );
}
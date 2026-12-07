import { useEffect, useMemo, useRef, useState } from "react";
import {
  Truck,
  Calculator,
  Package,
  MapPin,
  User,
  Ruler,
  Boxes,
  Coins,
  Tag,
  FileText,
  Users,
  Building2,
  ClipboardList,
  Receipt,
  MoreHorizontal,
  Share2,
  Check,
  Settings as SettingsIcon,
  ArrowLeftRight,
} from "lucide-react";
import MyRatesPage from "./MyRatesPage";
import SettingsPage from "./SettingsPage";
import ProspectsPage from "./ProspectsPage";
import CustomersPage from "./CustomersPage";
import { loadCustomers, ensureCustomer } from "./customers";
import BookingsPage from "./BookingsPage";
import InvoicesPage from "./InvoicesPage";
import LaneRatesPage from "./LaneRatesPage";
import type { RatePrefill } from "./LaneRatesPage";
import { findLaneRates, daysAgo } from "./lanes";
import Toast from "./Toast";
import QuoteCard, { ChargeLine, buildQuoteText } from "./QuoteCard";
import { Rates, TRUCK_TYPES, loadRates } from "./rates";
import { AppSettings, loadAppSettings, applyTheme } from "./appSettings";
import QuotesPage from "./QuotesPage";
import { addSavedQuote, updateSavedQuote, loadSavedQuotes } from "./savedQuotes";
import AnimatedNumber from "./AnimatedNumber";

type View = "calc" | "customers" | "quotes" | "bookings" | "invoices" | "prospects" | "rates" | "lanes" | "settings";

const EMPTY_FORM = {
  customerName: "",
  pickup: "",
  drop: "",
  distance: "",
  length: "",
  breadth: "",
  height: "",
  carrierRate: "",
  toll: "",
  loadingUnloading: "",
  waitingCharge: "",
  truckType: "Mini truck" as TruckTypeFromRates,
};

type TruckTypeFromRates = Rates["trucks"] extends Record<infer K, unknown> ? K & string : never;

function formatCurrency(n: number) {
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

// Keeps only digits and one decimal point (fixes glitchy number inputs)
function cleanNumber(v: string) {
  const cleaned = v.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : cleaned;
}

const BAR_COLORS = ["#14b8a6", "#f59e0b", "#38bdf8", "#a78bfa", "#fb7185", "#84cc16", "#94a3b8"];

const TABS: { id: View; label: string; icon: typeof Calculator }[] = [
  { id: "calc", label: "Calculator", icon: Calculator },
  { id: "customers", label: "Customers", icon: Building2 },
  { id: "quotes", label: "Quotes", icon: FileText },
  { id: "bookings", label: "Bookings", icon: ClipboardList },
  { id: "invoices", label: "Invoices", icon: Receipt },
  { id: "prospects", label: "Prospects", icon: Users },
  { id: "rates", label: "My Rates", icon: Tag },
  { id: "lanes", label: "Lane Rates", icon: ArrowLeftRight },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

// Settings lives behind the gear icon in the header, not in the tab bars
const TAB_BY_ID = Object.fromEntries(TABS.map((t) => [t.id, t])) as Record<View, (typeof TABS)[number]>;

// Desktop sidebar: tabs grouped by what the user is doing
const SIDEBAR_GROUPS: { label: string; ids: View[] }[] = [
  { label: "Sales", ids: ["calc", "quotes", "prospects", "customers"] },
  { label: "Operations", ids: ["bookings", "invoices"] },
  { label: "Pricing", ids: ["rates", "lanes"] },
];

// Mobile bottom bar: the 5 core tabs, the extras live behind "More"
const MOBILE_MAIN: View[] = ["calc", "customers", "quotes", "bookings", "invoices"];
const MOBILE_MORE: View[] = ["prospects", "rates", "lanes"];

export default function App() {
  const [view, setView] = useState<View>("calc");
  const [moreOpen, setMoreOpen] = useState(false);
  const viewBeforeSettings = useRef<View>("calc");

  // Gear icon toggles: open Settings, click again to go back to where you were
  function toggleSettings() {
    if (view === "settings") {
      setView(viewBeforeSettings.current);
    } else {
      viewBeforeSettings.current = view;
      setView("settings");
    }
    setMoreOpen(false);
  }
  const [rates, setRates] = useState<Rates>(loadRates);
  const [appSettings, setAppSettings] = useState<AppSettings>(loadAppSettings);
  const [form, setForm] = useState(EMPTY_FORM);
  const [price, setPrice] = useState<number | null>(null);
  const [quote, setQuote] = useState<{
    charges: ChargeLine[];
    marginOnly: number;
    appliedMinimum: boolean;
    gstPercent: number;
    gstAmount: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(false);
  const [requestPrefill, setRequestPrefill] = useState<RatePrefill>(null);
  const [sharedTick, setSharedTick] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const highlightTimer = useRef<number | null>(null);

  useEffect(() => {
    applyTheme(appSettings.theme);
  }, [appSettings.theme]);

  const volume = useMemo(() => {
    const l = parseFloat(form.length);
    const b = parseFloat(form.breadth);
    const h = parseFloat(form.height);
    if (isNaN(l) || isNaN(b) || isNaN(h)) return null;
    return l * b * h;
  }, [form.length, form.breadth, form.height]);

  // Forget the pre-filled rate request once the user leaves Lane Rates
  useEffect(() => {
    if (view !== "lanes") setRequestPrefill(null);
  }, [view]);

  // Saved carrier rates for the route typed in the calculator
  const laneMatches = useMemo(
    () => findLaneRates(form.pickup, form.drop, form.truckType),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form.pickup, form.drop, form.truckType, view]
  );
  const latestLane = laneMatches[0];
  const lowestLane = laneMatches.length > 1 ? laneMatches.reduce((a, b) => (b.rate < a.rate ? b : a)) : null;

  function openRequestRate() {
    const l = parseFloat(form.length);
    const b = parseFloat(form.breadth);
    const h = parseFloat(form.height);
    const cargo = l > 0 && b > 0 && h > 0 ? `${l} x ${b} x ${h} m` : "";
    setRequestPrefill({ from: form.pickup, to: form.drop, truckType: form.truckType, cargo });
    setView("lanes");
  }

  const distanceValid = parseFloat(form.distance) > 0;
  const canCalculate =
    form.customerName.trim() !== "" &&
    form.pickup.trim() !== "" &&
    form.drop.trim() !== "" &&
    distanceValid &&
    volume !== null &&
    volume > 0;

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function buildQuote() {
    if (!canCalculate || volume == null) return null;
    const distance = parseFloat(form.distance);
    const toll = parseFloat(form.toll) || 0;
    const loading = parseFloat(form.loadingUnloading) || 0;
    const waiting = parseFloat(form.waitingCharge) || 0;
    const truckRates = rates.trucks[form.truckType];

    const carrierRate = parseFloat(form.carrierRate) || 0;

    const baseLines: ChargeLine[] =
      carrierRate > 0
        ? [{ label: "Freight charges", amount: carrierRate }]
        : [
            { label: `Distance charge (${form.truckType})`, amount: distance * truckRates.ratePerKm },
            { label: "Volume charge", amount: volume * rates.ratePerCubicMeter },
            { label: `Truck rent (${form.truckType})`, amount: truckRates.truckRent },
            { label: "Driver charge", amount: rates.driverCharge },
          ];

    const charges: ChargeLine[] = [
      ...baseLines,
      ...(toll > 0 ? [{ label: "Toll", amount: toll }] : []),
      ...(loading > 0 ? [{ label: "Loading and unloading", amount: loading }] : []),
      ...(waiting > 0 ? [{ label: "Waiting charge", amount: waiting }] : []),
    ];

    const beforeMargin = charges.reduce((sum, c) => sum + c.amount, 0);
    let subtotal = beforeMargin * (1 + rates.marginPercent / 100);
    const minPrice = rates.minimumPrice;
    const marginOnly = subtotal - beforeMargin;
    if (minPrice > 0 && subtotal < minPrice) {
      subtotal = minPrice;
    }
    const gstAmount = subtotal * (rates.gstPercent / 100);
    const total = subtotal + gstAmount;

    return {
      charges,
      marginOnly,
      appliedMinimum: minPrice > 0 && beforeMargin + marginOnly < minPrice,
      gstPercent: rates.gstPercent,
      gstAmount,
      total,
    };
  }

  // Calculate button: shows the price and saves the quote automatically
  function calculate() {
    const q = buildQuote();
    if (!q || volume == null) {
      setError("Please fill all fields");
      setPrice(null);
      return;
    }
    setError(null);
    const { charges, gstAmount, total } = q;
    setQuote(q);
    setPrice(total);
    const savedId = String(Date.now());
    lastSavedId.current = savedId;
    addSavedQuote({
      id: savedId,
      date: new Date().toISOString(),
      customerName: form.customerName,
      pickup: form.pickup,
      drop: form.drop,
      truckType: form.truckType,
      total,
      distance: form.distance,
      length: form.length,
      breadth: form.breadth,
      height: form.height,
      text: buildQuoteText({
        companyName: appSettings.companyName,
        quoteDate: new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        customerName: form.customerName,
        pickup: form.pickup,
        drop: form.drop,
        distance: form.distance,
        length: form.length,
        breadth: form.breadth,
        height: form.height,
        volume,
        truckType: form.truckType,
        charges,
        gstPercent: rates.gstPercent,
        gstAmount,
        totalPrice: total,
      }),
    });
    ensureCustomer(form.customerName);
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setHighlight(true);
      if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
      highlightTimer.current = window.setTimeout(() => setHighlight(false), 2000);
    }, 50);
  }

  // Sharing the quote from the Calculator (Copy / WhatsApp / Share) marks it as Sent
  const lastSavedId = useRef<string | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  function markLastSent() {
    const id = lastSavedId.current;
    if (!id) return;
    const q = loadSavedQuotes().find((x) => x.id === id);
    if (q && (q.status ?? "Draft") === "Draft") {
      updateSavedQuote(id, { status: "Sent" });
      setToast({
        message: "Quote marked as Sent",
        actionLabel: "Undo",
        onAction: () => {
          updateSavedQuote(id, { status: "Draft" });
          setToast(null);
        },
      });
    }
  }

  function reset() {
    lastSavedId.current = null;
    setForm(EMPTY_FORM);
    setPrice(null);
    setQuote(null);
  }

  const brandTitle = "Fletz";

  // Saved customer names, suggested while typing the customer name
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const customerNames = useMemo(() => loadCustomers().map((c) => c.name), [view]);

  const segments = quote
    ? [
        ...quote.charges.map((c) => ({ label: c.label, amount: c.amount })),
        ...(rates.marginPercent > 0 ? [{ label: "Margin", amount: quote.marginOnly }] : []),
        ...(quote.gstPercent > 0 ? [{ label: "GST", amount: quote.gstAmount }] : []),
      ]
    : [];
  const segTotal = segments.reduce((sum, x) => sum + x.amount, 0);
  const marginIdx = quote ? quote.charges.length : 0;
  const gstIdx = marginIdx + (rates.marginPercent > 0 ? 1 : 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10">
        <div className="max-w-2xl sm:max-w-none mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center shadow-sm">
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold tracking-tight">{brandTitle}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 -mt-0.5">
              Freight price calculator
            </p>
          </div>
          <button
            onClick={toggleSettings}
            aria-label="Settings"
            title="Settings"
            className={`w-10 h-10 rounded-xl flex items-center justify-center border transition active:scale-95 ${
              view === "settings"
                ? "bg-orange-500 border-orange-500 text-white"
                : "border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <SettingsIcon className="w-5 h-5" />
          </button>
        </div>

      </header>

      <div className="sm:flex">
        {/* Sidebar (desktop) */}
        <aside className="hidden sm:block w-56 shrink-0 sticky top-[73px] self-start h-[calc(100vh-73px)] overflow-y-auto border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-4">
          {SIDEBAR_GROUPS.map((g) => (
            <div key={g.label} className="mb-5">
              <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {g.label}
              </p>
              {g.ids.map((id) => {
                const t = TAB_BY_ID[id];
                const Icon = t.icon;
                const active = view === id;
                return (
                  <button
                    key={id}
                    onClick={() => setView(id)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <div className="flex-1 min-w-0">
      <div key={view} className="animate-[fadeIn_0.3s_ease-out]">
      {view === "calc" && (
        <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32">
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 sm:p-6 space-y-5"
            onKeyDown={(e) => {
              // Enter moves to the next box; on the last box it calculates
              if (e.key !== "Enter") return;
              const el = e.target as HTMLElement;
              if (el.tagName !== "INPUT") return;
              e.preventDefault();
              const inputs = Array.from(e.currentTarget.querySelectorAll<HTMLInputElement>("input"));
              const i = inputs.indexOf(el as HTMLInputElement);
              if (i >= 0 && i < inputs.length - 1) inputs[i + 1].focus();
              else calculate();
            }}
          >
            {/* Customer name */}
            <Field label="Customer name" icon={<User className="w-4 h-4" />}>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => update("customerName", e.target.value)}
                placeholder="e.g. Acme Logistics"
                list="fletz-customers"
                enterKeyHint="next"
                className={inputClass}
              />
              <datalist id="fletz-customers">
                {customerNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </Field>

            {/* Pickup & Drop */}
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Pickup location" icon={<MapPin className="w-4 h-4" />}>
                <input
                  type="text"
                  value={form.pickup}
                  onChange={(e) => update("pickup", e.target.value)}
                  placeholder="e.g. Mumbai"
                  enterKeyHint="next"
                className={inputClass}
                />
              </Field>
              <Field label="Drop location" icon={<MapPin className="w-4 h-4" />}>
                <input
                  type="text"
                  value={form.drop}
                  onChange={(e) => update("drop", e.target.value)}
                  placeholder="e.g. Pune"
                  enterKeyHint="next"
                className={inputClass}
                />
              </Field>
            </div>

            {/* Distance */}
            <Field label="Distance (km)" icon={<Ruler className="w-4 h-4" />}>
              <input
                type="text"
                inputMode="decimal"
                value={form.distance}
                onChange={(e) => update("distance", cleanNumber(e.target.value))}
                placeholder="e.g. 150"
                enterKeyHint="next"
                className={inputClass}
              />
              {form.distance !== "" && Number(form.distance) <= 0 && (
                <p className="mt-1 text-sm text-red-600">Enter a valid distance</p>
              )}
            </Field>

            {/* Truck type cards */}
            <Field label="Truck type" icon={<Truck className="w-4 h-4" />}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {TRUCK_TYPES.map((t) => {
                  const selected = form.truckType === t;
                  const rate = rates.trucks[t as TruckTypeFromRates]?.ratePerKm ?? 0;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => update("truckType", t as TruckTypeFromRates)}
                      className={`rounded-xl border-2 px-3 py-3 text-left transition active:scale-[0.97] ${
                        selected
                          ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 shadow-sm"
                          : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-500"
                      }`}
                    >
                      <Truck
                        className={`w-6 h-6 mb-1 transition ${
                          selected ? "text-orange-500" : "text-slate-400"
                        }`}
                      />
                      <div className="text-sm font-semibold">{t}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatCurrency(rate)}/km
                      </div>
                    </button>
                  );
                })}
              </div>
            </Field>

            {/* Carrier rate (optional) */}
            <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-sky-800 dark:text-sky-300">
                  Carrier rate (optional)
                </span>
                <button
                  type="button"
                  onClick={openRequestRate}
                  className="text-sm font-semibold text-sky-700 dark:text-sky-300 underline underline-offset-2"
                >
                  Request rate
                </button>
              </div>
              {latestLane && (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-500/30 px-3 py-2">
                  <div className="text-sm min-w-0">
                    <div className="font-semibold">
                      {formatCurrency(latestLane.rate)}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {" "}
                        {[latestLane.carrier, daysAgo(latestLane.date)].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    {lowestLane && lowestLane.id !== latestLane.id && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Lowest saved: {formatCurrency(lowestLane.rate)}
                        {lowestLane.carrier ? ` (${lowestLane.carrier})` : ""}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => update("carrierRate", String(latestLane.rate))}
                    className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white active:scale-[0.97]"
                  >
                    Use
                  </button>
                </div>
              )}
              <input
                type="text"
                inputMode="decimal"
                value={form.carrierRate}
                onChange={(e) => update("carrierRate", cleanNumber(e.target.value))}
                placeholder="Carrier's rate for this load (₹)"
                enterKeyHint="next"
                className={inputClass}
              />
              {parseFloat(form.carrierRate) > 0 && (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  The quote will show this as one freight charge. Margin, extras and tax are added on top.
                </p>
              )}
            </div>

            {/* Cargo dimensions */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Boxes className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Cargo dimensions (meters)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <DimensionInput label="Length" value={form.length} onChange={(v) => update("length", v)} />
                <DimensionInput label="Breadth" value={form.breadth} onChange={(v) => update("breadth", v)} />
                <DimensionInput label="Height" value={form.height} onChange={(v) => update("height", v)} />
              </div>
            </div>

            {/* Volume display */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                <span className="text-sm text-slate-600 dark:text-slate-300">Volume</span>
              </div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {volume != null && volume > 0 ? `${volume.toFixed(2)} m³` : "—"}
              </span>
            </div>

            {/* Extra charges */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Coins className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Extra charges (optional)
                </span>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <DimensionInput label="Toll (₹)" value={form.toll} onChange={(v) => update("toll", v)} />
                <DimensionInput label="Loading & unloading (₹)" value={form.loadingUnloading} onChange={(v) => update("loadingUnloading", v)} />
                <DimensionInput label="Waiting charge (₹)" value={form.waitingCharge} onChange={(v) => update("waitingCharge", v)} />
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                {error}
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-3 pt-1">
              <button
                onClick={calculate}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-orange-500 text-white font-semibold text-lg py-4 rounded-xl shadow-sm transition duration-200 hover:bg-orange-600 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98]"
              >
                <Calculator className="w-5 h-5" />
                Calculate price
              </button>
              <button
                onClick={reset}
                className="px-5 py-4 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 font-medium transition hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.99]"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Price breakdown */}
          {price != null && quote != null && (
            <div
              ref={resultRef}
              className={`mt-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 shadow-md animate-[fadeIn_0.3s_ease-out] transition-all duration-500 scroll-mt-24 ${
                highlight ? "ring-4 ring-orange-400 ring-offset-2 ring-offset-slate-50 dark:ring-offset-slate-950" : ""
              }`}
            >
              <p className="text-sm text-slate-300">Estimated total price</p>
              <p className="text-4xl font-bold mt-1">
                <AnimatedNumber value={price} format={formatCurrency} />
              </p>
              {quote.appliedMinimum && (
                <p className="mt-2 text-xs text-orange-300">Minimum price applied</p>
              )}
              <RouteLine pickup={form.pickup} drop={form.drop} distance={form.distance} />
              <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-white/10">
                {segments.map((sg, i) => (
                  <div
                    key={sg.label}
                    title={sg.label}
                    className="h-full transition-all duration-700"
                    style={{
                      width: `${segTotal > 0 ? (sg.amount / segTotal) * 100 : 0}%`,
                      backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                    }}
                  />
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-white/10 space-y-2 text-sm">
                {quote.charges.map((c, i) => (
                  <Row
                    key={c.label}
                    label={c.label}
                    value={formatCurrency(c.amount)}
                    color={BAR_COLORS[i % BAR_COLORS.length]}
                  />
                ))}
                {rates.marginPercent > 0 && (
                  <Row
                    label={`Margin (${rates.marginPercent}%)`}
                    value={`+ ${formatCurrency(quote.marginOnly)}`}
                    color={BAR_COLORS[marginIdx % BAR_COLORS.length]}
                  />
                )}
                {quote.gstPercent > 0 && (
                  <Row
                    label={`GST (${quote.gstPercent}%)`}
                    value={`+ ${formatCurrency(quote.gstAmount)}`}
                    color={BAR_COLORS[gstIdx % BAR_COLORS.length]}
                  />
                )}
                <Row label="Truck type" value={form.truckType} />
              </div>
            </div>
          )}

          {/* Quote card with share actions */}
          {price != null && quote != null && volume != null && (
            <div
              onClickCapture={(e) => {
                const el = (e.target as HTMLElement).closest("button, a");
                if (el && /whatsapp|share/i.test(el.textContent || "")) markLastSent();
              }}
            >
            <QuoteCard
              companyName={appSettings.companyName}
              logoDataUrl={appSettings.logoDataUrl}
              quoteDate={new Date().toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
              customerName={form.customerName}
              pickup={form.pickup}
              drop={form.drop}
              distance={form.distance}
              length={form.length}
              breadth={form.breadth}
              height={form.height}
              volume={volume}
              truckType={form.truckType}
              charges={quote.charges}
              gstPercent={quote.gstPercent}
              gstAmount={quote.gstAmount}
              totalPrice={price}
            />
            </div>
          )}
        </main>
      )}

      {view === "customers" && <CustomersPage />}
      {view === "rates" && <MyRatesPage onSaved={() => setRates(loadRates())} />}
      {view === "quotes" && <QuotesPage onGoToBookings={() => setView("bookings")} />}
      {view === "bookings" && <BookingsPage />}
      {view === "invoices" && <InvoicesPage />}
      {view === "prospects" && <ProspectsPage />}
      {view === "lanes" && <LaneRatesPage prefill={requestPrefill} />}
      {view === "settings" && (
        <SettingsPage
          settings={appSettings}
          onChange={(next) => {
            setAppSettings(next);
            applyTheme(next.theme);
          }}
        />
      )}
      </div>
        </div>
      </div>

      {/* Sticky mobile price bar */}
      {view === "calc" && price != null && (
        <div className="sm:hidden fixed bottom-16 inset-x-0 z-20 px-4 pb-[env(safe-area-inset-bottom)]">
          <div className="flex items-center gap-3 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white px-4 py-3 shadow-lg border border-white/10">
            <div className="flex-1 min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-slate-400">Total price</p>
              <p className="text-lg font-bold truncate">
                <AnimatedNumber value={price} format={formatCurrency} />
              </p>
            </div>
            <button
              onClick={async () => {
                markLastSent();
                const text = quote
                  ? buildQuoteText({
                      companyName: appSettings.companyName,
                      quoteDate: new Date().toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }),
                      customerName: form.customerName,
                      pickup: form.pickup,
                      drop: form.drop,
                      distance: form.distance,
                      length: form.length,
                      breadth: form.breadth,
                      height: form.height,
                      volume: volume ?? 0,
                      truckType: form.truckType,
                      charges: quote.charges,
                      gstPercent: quote.gstPercent,
                      gstAmount: quote.gstAmount,
                      totalPrice: price,
                    })
                  : "";
                if (typeof navigator.share === "function") {
                  try {
                    await navigator.share({ text });
                  } catch {
                    // user cancelled
                  }
                } else {
                  try {
                    await navigator.clipboard.writeText(text);
                    setSharedTick(true);
                    setTimeout(() => setSharedTick(false), 1500);
                  } catch {
                    // clipboard unavailable
                  }
                }
              }}
              className="inline-flex items-center justify-center gap-2 bg-orange-500 text-white font-semibold text-base py-3 px-5 rounded-xl shadow-sm transition hover:bg-orange-600 active:scale-[0.99]"
            >
              {sharedTick ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
              {sharedTick ? "Copied" : "Share"}
            </button>
          </div>
        </div>
      )}

      {/* Bottom tabs (mobile): 5 core tabs + More */}
      {moreOpen && (
        <div className="sm:hidden fixed inset-0 z-20" onClick={() => setMoreOpen(false)}>
          <div
            className="absolute bottom-16 inset-x-0 mx-3 mb-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-3 grid grid-cols-2 gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {MOBILE_MORE.map((id) => {
              const t = TAB_BY_ID[id];
              const Icon = t.icon;
              return (
                <button
                  key={id}
                  onClick={() => {
                    setView(id);
                    setMoreOpen(false);
                  }}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
                    view === id
                      ? "bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <nav className="sm:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 z-10 pb-[env(safe-area-inset-bottom)]">
        <div className="flex">
          {MOBILE_MAIN.map((id) => {
            const t = TAB_BY_ID[id];
            const Icon = t.icon;
            return (
              <button
                key={id}
                onClick={() => {
                  setView(id);
                  setMoreOpen(false);
                }}
                className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
                  view === id ? "text-orange-600" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Icon className="w-5 h-5" />
                {t.label}
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
              MOBILE_MORE.includes(view) || moreOpen ? "text-orange-600" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            More
          </button>
        </div>
      </nav>

      {toast && (
        <Toast
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onClose={() => setToast(null)}
        />
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes drive { 0% { left: 3%; opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { left: 90%; opacity: 0; } }
      `}</style>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-slate-400">{icon}</span>
        <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
      </div>
      {children}
    </div>
  );
}

function DimensionInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</label>
      <input
        type="text"
        inputMode="decimal"
        enterKeyHint="next"
        value={value}
        onChange={(e) => onChange(cleanNumber(e.target.value))}
        placeholder="0"
        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-2.5 py-2.5 text-base placeholder:text-slate-300 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
      />
    </div>
  );
}

function RouteLine({ pickup, drop, distance }: { pickup: string; drop: string; distance: string }) {
  return (
    <div className="mt-5">
      <div className="flex items-center justify-between gap-3 text-xs text-slate-300">
        <span className="truncate">{pickup}</span>
        <span className="truncate text-right">{drop}</span>
      </div>
      <div className="relative mt-2 h-8">
        <div className="absolute left-3 right-3 top-1/2 border-t-2 border-dashed border-white/30" />
        <MapPin className="absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-orange-400" />
        <MapPin className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
        <Truck
          className="absolute top-1/2 h-5 w-5 -translate-y-1/2 text-orange-400"
          style={{ animation: "drive 3s ease-in-out infinite" }}
        />
      </div>
      <p className="mt-1 text-center text-xs text-slate-400">{distance} km</p>
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex justify-between">
      <span className="flex items-center gap-2 text-slate-300">
        {color && (
          <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
        )}
        {label}
      </span>
      <span className="font-medium text-white">{value}</span>
    </div>
  );
}

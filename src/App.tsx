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
  FileText,
  FolderOpen,
  Settings as SettingsIcon,
  ArrowLeftRight,
  ChevronDown,
  Plane,
  Ship,
  Sparkles,
} from "lucide-react";
import SettingsHub from "./SettingsHub";
import RecordsPage from "./RecordsPage";
import type { RecordsTab } from "./RecordsPage";
import { loadCustomers, ensureCustomer } from "./customers";
import LaneRatesPage from "./LaneRatesPage";
import Logo from "./Logo";
import type { RatePrefill } from "./LaneRatesPage";
import { findLaneRates, daysAgo } from "./lanes";
import Toast from "./Toast";
import QuoteCard, { ChargeLine, buildQuoteText } from "./QuoteCard";
import { Rates, loadRates, saveRates, DEFAULT_RATES } from "./rates";
import { AppSettings, loadAppSettings, saveAppSettings, applyTheme } from "./appSettings";
import { currencyShort, formatDate, formatMoney, COUNTRY_PRESETS } from "./region";
import RegionPicker from "./RegionPicker";
import QuotesPage from "./QuotesPage";
import { addSavedQuote, updateSavedQuote, loadSavedQuotes } from "./savedQuotes";
import AnimatedNumber from "./AnimatedNumber";
import { useAuth } from "./auth";
import { findDistance } from "./distance";
import { checkAcceptedQuotes } from "./quoteLink";
import { loadBookings } from "./bookings";
type View = "calc" | "lanes" | "quotes" | "records" | "settings";

type LtlMethod = "cbm" | "weight" | "pallet" | "ldm" | "class";

const LTL_METHODS: { id: LtlMethod; label: string; hint: string }[] = [
  { id: "cbm", label: "By volume (CBM)", hint: "Rate per m³" },
  { id: "weight", label: "By chargeable weight", hint: "Rate per kg" },
  { id: "pallet", label: "Per pallet", hint: "" },
  { id: "ldm", label: "Per loading metre", hint: "" },
  { id: "class", label: "By freight class", hint: "" },
];

const EMPTY_FORM = {
  customerName: "",
  pickup: "",
  drop: "",
  distance: "",
  length: "",
  breadth: "",
  height: "",
  weight: "",
  loadType: "FTL" as "FTL" | "LTL",  // default FTL
  ltlMethod: "cbm" as LtlMethod,  // how partial load is priced
  pallets: "",
  ldm: "",
  freightClass: "100",
  carrierRate: "",
  toll: "",
  loadingUnloading: "",
  waitingCharge: "",
  truckType: "",
};
type TruckTypeFromRates = string;

type TransportMode = "road" | "air" | "ocean";

const INTEREST_KEY = "fletz.modeInterest";

type ModeInterest = {
  air: boolean;
  ocean: boolean;
  airAt?: string;
  oceanAt?: string;
};

function loadModeInterest(): ModeInterest {
  try {
    const raw = localStorage.getItem(INTEREST_KEY);
    if (!raw) return { air: false, ocean: false };
    const parsed = JSON.parse(raw);
    return {
      air: !!parsed.air,
      ocean: !!parsed.ocean,
      airAt: typeof parsed.airAt === "string" ? parsed.airAt : undefined,
      oceanAt: typeof parsed.oceanAt === "string" ? parsed.oceanAt : undefined,
    };
  } catch {
    return { air: false, ocean: false };
  }
}

function saveModeInterest(next: ModeInterest) {
  try {
    localStorage.setItem(INTEREST_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable
  }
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
  { id: "lanes", label: "Lane Rates", icon: ArrowLeftRight },
  { id: "quotes", label: "Saved Quotes", icon: FileText },
  { id: "records", label: "Records", icon: FolderOpen },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

// Settings lives behind the gear icon in the header, not in the tab bars
const TAB_BY_ID = Object.fromEntries(TABS.map((t) => [t.id, t])) as Record<View, (typeof TABS)[number]>;

// Desktop sidebar and mobile bottom bar show the same 4 tabs
const SIDEBAR_GROUPS: { label: string; ids: View[] }[] = [
  { label: "Menu", ids: ["calc", "lanes", "quotes", "records"] },
];
const MOBILE_MAIN: View[] = ["calc", "lanes", "quotes", "records"];
const r2c = (n: number) => Math.round(n * 100) / 100;
export default function App() {
  const [view, setView] = useState<View>("calc");
  const { enabled, user, openAuth } = useAuth();
  const canAutoDistance = !enabled || !!user;
  // Sign-up reminder on Saved Quotes: dismiss lasts until the app is closed and reopened
  const [nudgeHidden, setNudgeHidden] = useState(false);
  const [recordsTab, setRecordsTab] = useState<RecordsTab>("bookings");
  const viewBeforeSettings = useRef<View>("calc");

  // Gear icon toggles: open Settings, click again to go back to where you were
  function toggleSettings() {
    if (view === "settings") {
      setView(viewBeforeSettings.current);
    } else {
      viewBeforeSettings.current = view;
            cameFromPrompt.current = false;
      setRatesPart("general");
      setView("settings");
    }
  }
  
  // From "Set my rate" / the red banner: open Settings on My price rates
  function goToRates() {
    cameFromPrompt.current = true;
    setRatesPart("rates");
    viewBeforeSettings.current = "calc";
    setView("settings");
  }
  const [rates, setRates] = useState<Rates>(loadRates);
  const [appSettings, setAppSettings] = useState<AppSettings>(loadAppSettings);
  const region = appSettings.region;
  const taxLabel = region.taxLabel || "GST";
  const fmt = (n: number) => formatMoney(n, region.currency);
  const unit = region.distanceUnit;
  const [form, setForm] = useState(EMPTY_FORM);
  const [price, setPrice] = useState<number | null>(null);
  // After Calculate the form folds away; Edit brings it back
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [ratesPart, setRatesPart] = useState<"general" | "region" | "rates">("general");
  const cameFromPrompt = useRef(false);
  const [flip, setFlip] = useState(false);
  const [showLtlMenu, setShowLtlMenu] = useState(false);
  const [transportMode, setTransportMode] = useState<TransportMode>("road");
  const [modeInterest, setModeInterest] = useState<ModeInterest>(loadModeInterest);
  const [quoteNumber, setQuoteNumber] = useState("");
  const [editing, setEditing] = useState(false);
  const [quote, setQuote] = useState<{
    charges: ChargeLine[];
    customerCharges: ChargeLine[];
    marginOnly: number;
    appliedMinimum: boolean;
    taxLabel: string;
    taxPercent: number;
    taxAmount: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(false);
  // Quotes calculated since the user last opened Saved Quotes (shown as a glowing number)
  const [unseenQuotes, setUnseenQuotes] = useState(0);
  const [focusQuoteId, setFocusQuoteId] = useState<string | null>(null);
  const [requestPrefill, setRequestPrefill] = useState<RatePrefill>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const highlightTimer = useRef<number | null>(null);

  useEffect(() => {
    applyTheme(appSettings.theme);
  }, [appSettings.theme]);

  // Keep the selected truck type valid when the truck list changes (region switch, edits)
  useEffect(() => {
    if (rates.truckTypes.length > 0 && !rates.truckTypes.includes(form.truckType)) {
      setForm((f) => ({ ...f, truckType: rates.truckTypes[0] }));
    }
  }, [rates.truckTypes, form.truckType]);

    const volume = useMemo(() => {
    const l = parseFloat(form.length);
    const b = parseFloat(form.breadth);
    const h = parseFloat(form.height);
    if (isNaN(l) || isNaN(b) || isNaN(h)) return null;
    return l * b * h;
  }, [form.length, form.breadth, form.height]);

  // Volumetric weight (common road formula: cm³ / 5000)
  // L/B/H are in meters → convert to cm
    const volumetricWeight = useMemo(() => {
    if (volume == null || volume <= 0) return null;
    // your own kg per m³ if you set one, otherwise the common road formula (cm³ / 5000)
    return rates.kgPerM3 > 0 ? volume * rates.kgPerM3 : (volume * 100 * 100 * 100) / 5000; // kg
  }, [volume, rates.kgPerM3]);

  const actualWeight = parseFloat(form.weight) || 0;

  const chargeableWeight = useMemo(() => {
    if (volumetricWeight == null && actualWeight <= 0) return null;
    if (volumetricWeight == null) return actualWeight;
    if (actualWeight <= 0) return volumetricWeight;
    return Math.max(actualWeight, volumetricWeight);
  }, [actualWeight, volumetricWeight]);
  // Red dot on Records when a new booking appears; clears when you open the Bookings tab
  const [unseenBookings, setUnseenBookings] = useState(0);
  useEffect(() => {
    const KEY = "fletz.bookingsSeenAt";
    function sync() {
      let seen = "";
      try {
        seen = localStorage.getItem(KEY) || "";
      } catch {
        /* storage unavailable */
      }
      const now = new Date().toISOString();
      // first run, or the Bookings tab is open: everything counts as seen
      if (!seen || (view === "records" && recordsTab === "bookings")) {
        try {
          localStorage.setItem(KEY, now);
        } catch {
          /* storage unavailable */
        }
        setUnseenBookings(0);
        return;
      }
      setUnseenBookings(loadBookings().filter((b) => b.createdAt > seen).length);
    }
    sync();
    const t = window.setInterval(sync, 1500);
    return () => window.clearInterval(t);
  }, [view, recordsTab]);
  // Opening Saved Quotes clears the number; leaving it clears the highlighted quote
  useEffect(() => {
    if (view === "quotes") setUnseenQuotes(0);
    else setFocusQuoteId(null);
  }, [view]);
  
  // The flip animation is only for the redirect back to the Calculator
  useEffect(() => {
    if (view !== "calc") setFlip(false);
  }, [view]);
  
  // Distance auto-fill: state used by the effect below
  const manualDist = useRef(false);
  const distReq = useRef(0);
  const autoDist = useRef(false);
  const [distInfo, setDistInfo] = useState({ text: "" });
  const distSearching = distInfo.text === "Finding distance…";
  const distFailed = distInfo.text.startsWith("Couldn't");
  const [dots, setDots] = useState(".");
  useEffect(() => {
    if (!distSearching) return undefined;
    const t = window.setInterval(() => setDots((d) => (d.length >= 3 ? "." : d + ".")), 350);
    return () => window.clearInterval(t);
  }, [distSearching]);
  
    // Fills the distance automatically once pickup and drop are typed (unless the user typed their own)
  useEffect(() => {
    const from = form.pickup.trim();
    const to = form.drop.trim();
    if (!canAutoDistance) {
      distReq.current++;
      setDistInfo({ text: "" });
      return undefined;
    }
    if (from.length < 3 || to.length < 3) {
      // a place was cleared: stop searching and remove a distance we filled in ourselves
      distReq.current++;
      setDistInfo({ text: "" });
      if (autoDist.current) {
        update("distance", "");
        autoDist.current = false;
      }
      return undefined;
    }
    if (manualDist.current) return undefined;
    const id = ++distReq.current;
    setDistInfo({ text: "Finding distance…" });
    const timer = window.setTimeout(async () => {
      const r = await findDistance(from, to, region.country);
      if (id !== distReq.current) return;
        if (!r) {
        if (autoDist.current) {
          update("distance", "");
          autoDist.current = false;
        }
        setDistInfo({ text: "Couldn't find the distance. Please type it." });
        return;
      }
      const value = region.distanceUnit === "miles" ? r.km * 0.621371 : r.km;
      update("distance", String(Math.round(value)));
      autoDist.current = true;
      setDistInfo({ text: `${r.fromLabel} → ${r.toLabel}` });
    }, 900);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.pickup, form.drop, canAutoDistance]);
    // Picks up quotes the customer accepted through the link and creates bookings
  useEffect(() => {
    if (!user) return undefined;
    let stopped = false;
    async function check() {
      const done = await checkAcceptedQuotes();
      if (stopped || done.length === 0) return;
      const first = done[0];
            
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
      setToast({
        message: done.length === 1 ? `${first.customer} accepted ${first.number}. Booking created` : `${done.length} quotes accepted. Bookings created`,
        actionLabel: "View",
        onAction: () => { setRecordsTab("bookings"); setView("records"); setToast(null); },
      });
    }
    void check();
        const timer = window.setInterval(() => void check(), 10000);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { stopped = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [user]);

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
  // From Lane Rates: open a fresh quote with this carrier rate filled in
  function useLaneRate(r: { from: string; to: string; truckType: string; rate: number }) {
    reset();
    setForm({
      ...EMPTY_FORM,
      pickup: r.from,
      drop: r.to,
      truckType: r.truckType || rates.truckTypes[0] || "",
      carrierRate: String(r.rate),
    });
    setView("calc");
    setToast({ message: "Carrier rate filled in. Add the customer name." });
  }
  function openRequestRate() {
    const l = parseFloat(form.length);
    const b = parseFloat(form.breadth);
    const h = parseFloat(form.height);
    const cargo = l > 0 && b > 0 && h > 0 ? `${l} x ${b} x ${h} m` : "";
    setRequestPrefill({ from: form.pickup, to: form.drop, truckType: form.truckType, cargo });
    setView("lanes");
  }

  const distanceValid = parseFloat(form.distance) > 0;
  const isFTL = form.loadType === "FTL";
  const palletsN = parseFloat(form.pallets) || 0;
  const ldmN = parseFloat(form.ldm) || 0;
  const LTL_LABELS: Record<LtlMethod, string> = {
    cbm: "Partial (by CBM)",
    weight: "Partial (by weight)",
    pallet: "Partial (per pallet)",
    ldm: "Partial (per loading metre)",
    class: "Partial (freight class)",
  };
  const displayTruckLabel = isFTL ? form.truckType : LTL_LABELS[form.ltlMethod];
  const ltlReady =
    form.ltlMethod === "cbm"
      ? volume !== null && volume > 0
      : form.ltlMethod === "weight"
        ? chargeableWeight != null && chargeableWeight > 0
        : form.ltlMethod === "pallet"
          ? palletsN > 0
          : form.ltlMethod === "ldm"
            ? ldmN > 0
            : actualWeight > 0;

  const canCalculate =
    form.customerName.trim() !== "" &&
    form.pickup.trim() !== "" &&
    form.drop.trim() !== "" &&
    distanceValid &&
    (isFTL ? true : ltlReady);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function buildQuote() {
    if (!canCalculate) return null;
    const distance = parseFloat(form.distance);
    const toll = parseFloat(form.toll) || 0;
    const loading = parseFloat(form.loadingUnloading) || 0;
    const waiting = parseFloat(form.waitingCharge) || 0;
    const truckRates = rates.trucks[form.truckType];

    const carrierRate = parseFloat(form.carrierRate) || 0;

    const driverLine = rates.driverCharge > 0 ? [{ label: "Driver charge", amount: rates.driverCharge }] : [];
    const weightLb = region.weightUnit === "lb" ? actualWeight : actualWeight * 2.20462;
    const cwt = weightLb / 100;
    const classMult = (parseFloat(form.freightClass) || 100) / 100;

    const baseLines: ChargeLine[] =
      carrierRate > 0
        ? [{ label: "Freight charges", amount: carrierRate }]
        : isFTL
          ? [
              { label: `Distance charge (${form.truckType})`, amount: distance * (truckRates?.ratePerKm ?? 0) },
              { label: `Truck rent (${form.truckType})`, amount: truckRates?.truckRent ?? 0 },
              { label: "Driver charge", amount: rates.driverCharge },
            ]
          : form.ltlMethod === "weight"
            ? [
                {
                  label: `Weight charge (${(chargeableWeight ?? 0).toFixed(1)} ${region.weightUnit})`,
                  amount: (chargeableWeight ?? 0) * rates.ratePerKg,
                },
                ...driverLine,
              ]
            : form.ltlMethod === "pallet"
              ? [{ label: `Pallets (${palletsN})`, amount: palletsN * rates.ratePerPallet }, ...driverLine]
              : form.ltlMethod === "ldm"
                ? [{ label: `Loading metres (${ldmN})`, amount: ldmN * rates.ratePerLdm }, ...driverLine]
                : form.ltlMethod === "class"
                  ? [
                      {
                        label: `Freight class ${form.freightClass} (${cwt.toFixed(1)} cwt)`,
                        amount: cwt * rates.ratePerCwt * classMult,
                      },
                      ...driverLine,
                    ]
                  : [
                      {
                        label: `Volume charge (${(volume ?? 0).toFixed(2)} m³)`,
                        amount: (volume ?? 0) * rates.ratePerCubicMeter,
                      },
                      ...driverLine,
                    ];
        const baseSum = baseLines.reduce((s, c) => s + c.amount, 0);
    const minTopUp =
      !isFTL && carrierRate <= 0 && rates.ltlMinimum > 0 && baseSum < rates.ltlMinimum
        ? rates.ltlMinimum - baseSum
        : 0;
    const fuelAmount = rates.fuelPercent > 0 ? ((baseSum + minTopUp) * rates.fuelPercent) / 100 : 0;
    const charges: ChargeLine[] = [
      ...baseLines,
      ...(minTopUp > 0 ? [{ label: "Minimum charge", amount: minTopUp }] : []),
      ...(fuelAmount > 0 ? [{ label: `Fuel surcharge (${rates.fuelPercent}%)`, amount: fuelAmount }] : []),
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
    const taxAmount = subtotal * (rates.taxPercent / 100);
    const total = subtotal + taxAmount;

    // Customer version: the margin is hidden inside each line, so the lines add up to the total
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const factor = beforeMargin > 0 ? subtotal / beforeMargin : 1;
    const customerCharges = charges.map((c) => ({ ...c, amount: r2(c.amount * factor) }));
    const roundingGap = r2(subtotal - customerCharges.reduce((sum, c) => sum + c.amount, 0));
    if (roundingGap !== 0 && customerCharges.length > 0) {
      const biggest = customerCharges.reduce((a, b, i, arr) => (b.amount > arr[a].amount ? i : a), 0);
      customerCharges[biggest] = {
        ...customerCharges[biggest],
        amount: r2(customerCharges[biggest].amount + roundingGap),
      };
    }

    return {
      charges,
      customerCharges,
      marginOnly,
      appliedMinimum: minPrice > 0 && beforeMargin + marginOnly < minPrice,
      taxLabel,
      taxPercent: rates.taxPercent,
      taxAmount,
      total,
    };
  }

  // Calculate button: shows the price and saves the quote automatically
  function calculate() {
        const carrierGiven = parseFloat(form.carrierRate) > 0;
    if (!carrierGiven && form.loadType === "FTL" && (rates.trucks[form.truckType]?.ratePerKm ?? 0) <= 0) {
      setError(`Set the rate for ${form.truckType} first (Settings → My price rates)`);
      setPrice(null);
      return;
    }
    if (!carrierGiven && form.loadType === "LTL" && form.ltlMethod === "cbm" && (rates.ratePerCubicMeter ?? 0) <= 0) {
      setError("Set the rate per cubic meter first (Settings → My price rates)");
      setPrice(null);
      return;
    }
    if (!carrierGiven && form.loadType === "LTL" && form.ltlMethod === "weight" && (rates.ratePerKg ?? 0) <= 0) {
      setError("Set the rate per kg first (Settings → My price rates)");
      setPrice(null);
      return;
    }
    if (!carrierGiven && form.loadType === "LTL" && form.ltlMethod === "pallet" && (rates.ratePerPallet ?? 0) <= 0) {
      setError("Set the rate per pallet first (Settings → My price rates)");
      setPrice(null);
      return;
    }
    if (!carrierGiven && form.loadType === "LTL" && form.ltlMethod === "ldm" && (rates.ratePerLdm ?? 0) <= 0) {
      setError("Set the rate per loading metre first (Settings → My price rates)");
      setPrice(null);
      return;
    }
    if (!carrierGiven && form.loadType === "LTL" && form.ltlMethod === "class" && (rates.ratePerCwt ?? 0) <= 0) {
      setError("Set the freight class rate first (Settings → My price rates)");
      setPrice(null);
      return;
    }
    const q = buildQuote();
    if (!q) {
      setError("Please fill all fields");
      setPrice(null);
      return;
    }
    setError(null);
    setEditing(false);
    const { customerCharges: charges, taxAmount, total } = q;
    setQuote(q);
    setPrice(total);
        const reuseId =
      editing && lastSavedId.current && loadSavedQuotes().some((x) => x.id === lastSavedId.current)
        ? lastSavedId.current
        : null;
    const savedId = reuseId ?? String(Date.now());
    lastSavedId.current = savedId;
        // carrier rate used: remember what it costs you and what you earn (before tax)
    const buyCost = carrierGiven ? r2c(q.charges.reduce((s, c) => s + c.amount, 0)) : undefined;
    const profit = buyCost !== undefined ? r2c(total - taxAmount - buyCost) : undefined;
    const savedData = {
      id: savedId,
      date: new Date().toISOString(),
      customerName: form.customerName,
      pickup: form.pickup,
      drop: form.drop,
      truckType: displayTruckLabel,
      total,
      buy: buyCost,
      margin: profit,
      distance: form.distance,
      length: form.length,
      breadth: form.breadth,
      height: form.height,
      ...(carrierGiven ? { buy: parseFloat(form.carrierRate) } : {}),
      text: buildQuoteText({
        companyName: appSettings.companyName,
        quoteDate: formatDate(new Date(), region.dateFormat),
        customerName: form.customerName,
        pickup: form.pickup,
        drop: form.drop,
        distance: form.distance,
        length: form.length,
        breadth: form.breadth,
        height: form.height,
        volume: volume ?? 0,
        truckType: displayTruckLabel,
        charges,
        taxLabel,
        taxPercent: rates.taxPercent,
        taxAmount,
        totalPrice: total,
        currency: region.currency,
        distanceUnit: unit,
        dateFormat: region.dateFormat,
        gstNumber: appSettings.gstNumber,
        companyPhone: appSettings.companyPhone,
        companyAddress: appSettings.companyAddress,
        companyEmail: appSettings.companyEmail,
        paymentDetails: appSettings.paymentDetails,
        brandColor: appSettings.brandColor,
        logoDataUrl: appSettings.logoDataUrl,
        terms: appSettings.terms,
        validityDays: appSettings.validityDays,
      }),
        };
        if (reuseId) {
      // editing a saved quote: update it, and mark it as edited only if something changed
      const old = loadSavedQuotes().find((x) => x.id === reuseId);
      const changed =
        !old ||
        old.customerName !== savedData.customerName ||
        old.pickup !== savedData.pickup ||
        old.drop !== savedData.drop ||
        old.truckType !== savedData.truckType ||
        (old.distance ?? "") !== savedData.distance ||
        (old.length ?? "") !== savedData.length ||
        (old.breadth ?? "") !== savedData.breadth ||
        (old.height ?? "") !== savedData.height ||
        Math.abs(old.total - savedData.total) > 0.005;
      if (changed) {
        const patch: Partial<typeof savedData> & { edited?: boolean } = { ...savedData, edited: true };
        delete patch.id;
        delete patch.date;
        updateSavedQuote(reuseId, patch);
      }
    } else {
      addSavedQuote(savedData);
    }
    ensureCustomer(form.customerName);
    setQuoteNumber((loadSavedQuotes().find((x) => x.id === savedId) as { number?: string } | undefined)?.number ?? "");
        if (!reuseId) setUnseenQuotes((n) => n + 1);
    setToast({
        message: reuseId ? "Quote updated" : "Quote saved",
        actionLabel: "Tap to preview",
        onAction: () => {
          setFocusQuoteId(savedId);
          setView("quotes");
          setToast(null);
        },
      });
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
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
    }
    setToast({
      message: "Quote sent",
      actionLabel: "New quote",
      onAction: () => {
        reset();
        setToast(null);
      },
    });
  }

  function reset() {
    lastSavedId.current = null;
    manualDist.current = false;
    autoDist.current = false;
    setDistInfo({ text: "" });
    setForm(EMPTY_FORM);
    setPrice(null);
    setQuote(null);
    setEditing(false);
    setTransportMode("road");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function requestEarlyAccess(mode: "air" | "ocean") {
    if (modeInterest[mode]) return;
    const next: ModeInterest = {
      ...modeInterest,
      [mode]: true,
      [`${mode}At`]: new Date().toISOString(),
    };
    setModeInterest(next);
    saveModeInterest(next);
    setToast({
      message:
        mode === "air"
          ? "You're on the Air early-access list. We'll prioritise this."
          : "You're on the Ocean early-access list. We'll prioritise this.",
    });
  }

  // New quote that keeps the customer and truck type (quick repeat quotes)
  function newForSameCustomer() {
    const keep = { customerName: form.customerName, truckType: form.truckType };
    reset();
    setForm({ ...EMPTY_FORM, ...keep });
  }

  const brandTitle = "Fletz";

 // Saved customer names, suggested while typing the customer name
  // eslint-disable-next-line react-hooks/exhaustive-deps
  
  const customerNames = useMemo(() => loadCustomers().map((c) => c.name), [view]);
   // First open: one short screen to pick a country before anything else
  if (region.country === "") {
    return (
      <RegionPicker
        onDone={(country) => {
          const p = COUNTRY_PRESETS.find((x) => x.country === country);
          if (!p) return;
          const next: AppSettings = {
            ...appSettings,
            region: {
              ...region,
              country,
              currency: p.currency,
              distanceUnit: p.distanceUnit,
              weightUnit: p.weightUnit,
              taxLabel: p.taxLabel,
              phoneCode: p.phoneCode,
              dateFormat: p.dateFormat,
              trucks: p.trucks,
            },
          };
          setAppSettings(next);
          saveAppSettings(next);
          // First-time setup: give the region's starting truck list and tax default,
          // but never overwrite rates the user already saved
          if (!localStorage.getItem("fletz.rates")) {
            const trucks: Record<string, { ratePerKm: number; truckRent: number }> = {};
            for (const t of p.trucks) {
              trucks[t] =
                DEFAULT_RATES.trucks[t as keyof typeof DEFAULT_RATES.trucks] ?? { ratePerKm: 0, truckRent: 0 };
            }
            saveRates({
              ...DEFAULT_RATES,
              truckTypes: p.trucks,
              trucks,
              taxPercent: p.taxPercent ?? 0,
            });
            setRates(loadRates());
          }
        }}
      />
    );
  }

  

  const segments = quote
    ? [
        ...quote.charges.map((c) => ({ label: c.label, amount: c.amount })),
        ...(rates.marginPercent > 0 ? [{ label: "Margin", amount: quote.marginOnly }] : []),
        ...(quote.taxPercent > 0
          ? [{ label: quote.taxLabel, amount: quote.taxAmount }]
          : []),
      ]
    : [];
  const showForm = price == null || quote == null || editing;
  const showResult = price != null && quote != null && !editing;
  const segTotal = segments.reduce((sum, x) => sum + x.amount, 0);
  const marginIdx = quote ? quote.charges.length : 0;
  const taxIdx = marginIdx + (rates.marginPercent > 0 ? 1 : 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hides the browser's little dropdown arrow on inputs that have name suggestions (the suggestions still work) */}
      <style>{`
        input[list]::-webkit-calendar-picker-indicator { display: none !important; opacity: 0 !important; }
        input[list]::-webkit-list-button { display: none !important; }
      `}</style>
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10">
        <div className="max-w-2xl sm:max-w-none mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <button
            onClick={() => setView("calc")}
            aria-label="Calculator"
            className="flex flex-1 items-center gap-3 text-left active:opacity-70"
          >
            <Logo size={40} />
            <div>
              <h1 className="text-xl font-bold tracking-tight">{brandTitle}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 -mt-0.5">
                Rates to quotes, instantly
              </p>
            </div>
          </button>
                    {enabled && !user && (
            <button
              onClick={openAuth}
              className="rounded-xl border border-orange-500 px-3.5 py-2 text-sm font-semibold text-orange-600 dark:text-orange-300 hover:bg-orange-50 dark:hover:bg-orange-500/10 active:scale-95"
            >
              Sign up
            </button>
          )}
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
                    {id === "quotes" && <NavBadge count={unseenQuotes} className="ml-auto" />}
                    {id === "records" && <NavDot show={unseenBookings > 0} className="ml-1" />}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <div className="flex-1 min-w-0">
      <div key={view} className={flip ? "animate-[flipIn_0.6s_ease-out]" : "animate-[fadeIn_0.3s_ease-out]"}>
      {view === "calc" && (
        <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32 flex flex-col">
          {showForm && (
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
            {/* Transport mode */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Truck className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Transport mode
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTransportMode("road")}
                  className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition active:scale-[0.97] flex flex-col items-center gap-1 ${
                    transportMode === "road"
                      ? "border-teal-500 bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  Road
                </button>
                <button
                  type="button"
                  onClick={() => setTransportMode("air")}
                  className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition active:scale-[0.97] flex flex-col items-center gap-1 ${
                    transportMode === "air"
                      ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Plane className="w-4 h-4" />
                  <span>
                    Air <span className="text-[10px] font-medium opacity-80">(Soon)</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setTransportMode("ocean")}
                  className={`rounded-xl border-2 px-3 py-3 text-sm font-semibold transition active:scale-[0.97] flex flex-col items-center gap-1 ${
                    transportMode === "ocean"
                      ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Ship className="w-4 h-4" />
                  <span>
                    Ocean <span className="text-[10px] font-medium opacity-80">(Soon)</span>
                  </span>
                </button>
              </div>
            </div>

            {/* Coming soon panel for Air / Ocean */}
            {transportMode !== "road" && (
              <div className="rounded-2xl border-2 border-dashed border-orange-300 dark:border-orange-500/40 bg-orange-50/80 dark:bg-orange-500/5 p-5 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300">
                  {transportMode === "air" ? (
                    <Plane className="w-6 h-6" />
                  ) : (
                    <Ship className="w-6 h-6" />
                  )}
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  {transportMode === "air" ? "Air" : "Ocean"} quoting is currently in process
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                  We&apos;re building this next. Request early access so we know how many people want it and can prioritise the work.
                </p>
                <button
                  type="button"
                  onClick={() => requestEarlyAccess(transportMode)}
                  disabled={modeInterest[transportMode]}
                  className={`mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition active:scale-[0.97] ${
                    modeInterest[transportMode]
                      ? "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-default"
                      : "bg-orange-500 hover:bg-orange-600 text-white shadow-sm"
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  {modeInterest[transportMode]
                    ? "You're on the list ✓"
                    : "Request early access"}
                </button>
                {modeInterest[transportMode] && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Thanks — we&apos;ll prioritise {transportMode === "air" ? "Air" : "Ocean"} based on interest.
                  </p>
                )}
              </div>
            )}

            {transportMode === "road" && (
            <>
            {/* Customer name */}
            <Field label="Customer name" icon={<User className="w-4 h-4" />}>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => update("customerName", e.target.value)}
                placeholder="Enter name"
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
                  placeholder="Enter location"
                  enterKeyHint="next"
                className={inputClass}
                />
              </Field>
              <Field label="Drop location" icon={<MapPin className="w-4 h-4" />}>
                <input
                  type="text"
                  value={form.drop}
                  onChange={(e) => update("drop", e.target.value)}
                  placeholder="Enter location"
                  enterKeyHint="next"
                className={inputClass}
                />
              </Field>
            </div>

            {/* Distance */}
                  <Field label={`Distance (${unit})`} icon={<Ruler className="w-4 h-4" />} busy={distSearching}>
              <input
                type="text"
                inputMode="decimal"
                value={form.distance}
                onChange={(e) => {
                  const v = cleanNumber(e.target.value);
                  manualDist.current = v !== "";
                  autoDist.current = false;
                  update("distance", v);
                }}
                placeholder={distSearching ? `Searching${dots}` : "Enter distance"}
                enterKeyHint="next"
                className={inputClass}
              />
              {form.distance !== "" && Number(form.distance) <= 0 && (
                <p className="mt-1 text-sm text-red-600">Enter a valid distance</p>
              )}
              {distFailed && (
                <p className="mt-1 text-sm text-red-600">Couldn't find distance, please enter it manually.</p>
              )}
              {distInfo.text && !distSearching && !distFailed && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{distInfo.text}</p>
              )}
              {!canAutoDistance && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 px-3 py-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Want the distance filled in automatically? Sign in to use that.
                  </p>
                  <button
                    type="button"
                    onClick={openAuth}
                    className="shrink-0 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white active:scale-95"
                  >
                    Sign in
                  </button>
                </div>
              )}
            </Field>
                                {/* Load type: Full truck / Partial load (arrow opens the pricing methods) */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Package className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Load type</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { update("loadType", "FTL"); setShowLtlMenu(false); }}
                  className={`rounded-xl border-2 px-4 py-3 text-sm font-semibold transition active:scale-[0.97] ${
                    form.loadType === "FTL"
                      ? "border-teal-500 bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Full truck (FTL)
                </button>
                <div className="relative">
                  <div
                    className={`flex rounded-xl border-2 transition ${
                      form.loadType === "LTL"
                        ? "border-teal-500 bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => update("loadType", "LTL")}
                      className="flex-1 px-4 py-3 text-sm font-semibold"
                    >
                      Partial load (LTL)
                    </button>
                    <button
                      type="button"
                      aria-label="Choose how to price a partial load"
                      onClick={() => { update("loadType", "LTL"); setShowLtlMenu((s) => !s); }}
                      className="px-3 border-l-2 border-inherit"
                    >
                      <ChevronDown className={`w-4 h-4 transition ${showLtlMenu ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                  {showLtlMenu && (
                    <div className="absolute right-0 z-20 mt-1 w-64 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg">
                      {LTL_METHODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => { update("loadType", "LTL"); update("ltlMethod", m.id); setShowLtlMenu(false); }}
                          className={`block w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${
                            form.loadType === "LTL" && form.ltlMethod === m.id ? "bg-teal-50 dark:bg-teal-500/10" : ""
                          }`}
                        >
                          <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{m.label}</span>
                          {m.hint && <span className="block text-xs text-slate-500 dark:text-slate-400">{m.hint}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {form.loadType === "LTL" && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Priced: {LTL_METHODS.find((m) => m.id === form.ltlMethod)?.label}
                </p>
              )}
            </div>

            {/* Truck type cards — FTL only */}
            {form.loadType === "FTL" && (
            <Field label="Truck type" icon={<Truck className="w-4 h-4" />}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {rates.truckTypes.map((t) => {
                  const selected = form.truckType === t;
                  const rate = rates.trucks[t as TruckTypeFromRates]?.ratePerKm ?? 0;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => update("truckType", t as TruckTypeFromRates)}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 px-3 py-3 transition active:scale-[0.97] ${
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
                                               {rate > 0 ? (
                          `${fmt(rate)}/${unit}`
                        ) : (
                          <>
                            <span className="font-medium text-orange-600 dark:text-orange-400">Rate not set</span>
                            <span
                              role="link"
                              onClick={(e) => {
                                e.stopPropagation();
                                goToRates();
                              }}
                              className="block text-[11px] font-semibold text-sky-600 dark:text-sky-400 underline underline-offset-2"
                            >
                              Set my rate
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-400">If your desired truck type is not here, You can add one from Settings → Region.</p>
            </Field>
            )}

           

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
                      {fmt(latestLane.rate)}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {" "}
                        {[latestLane.truckType, latestLane.carrier, daysAgo(latestLane.date)].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    {lowestLane && lowestLane.id !== latestLane.id && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Lowest saved: {fmt(lowestLane.rate)}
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
                placeholder={`Carrier's rate for this load (${currencyShort(region.currency)})`}
                enterKeyHint="next"
                className={inputClass}
              />
              {parseFloat(form.carrierRate) > 0 && (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  The quote will show this as one freight charge. Margin, extras and tax are added on top.
                </p>
              )}
            </div>

                       {/* Partial load inputs: depend on the pricing method */}
            {form.loadType === "LTL" && (
              <>
                {(form.ltlMethod === "cbm" || form.ltlMethod === "weight") && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Boxes className="w-4 h-4 text-slate-400" />
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Cargo dimensions (meters)</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <DimensionInput label="Length" value={form.length} onChange={(v) => update("length", v)} />
                      <DimensionInput label="Breadth" value={form.breadth} onChange={(v) => update("breadth", v)} />
                      <DimensionInput label="Height" value={form.height} onChange={(v) => update("height", v)} />
                    </div>
                  </div>
                )}

                {(form.ltlMethod === "cbm" || form.ltlMethod === "weight" || form.ltlMethod === "class") && (
                  <DimensionInput
                    label={`Actual weight (${region.weightUnit})`}
                    value={form.weight}
                    onChange={(v) => update("weight", v)}
                  />
                )}

                {form.ltlMethod === "pallet" && (
                  <DimensionInput label="Number of pallets" value={form.pallets} onChange={(v) => update("pallets", v)} />
                )}

                {form.ltlMethod === "ldm" && (
                  <DimensionInput label="Loading metres (1 LDM = 1 m of truck floor length)" value={form.ldm} onChange={(v) => update("ldm", v)} />
                )}

                {form.ltlMethod === "class" && (
                  <div>
                    <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Freight class</label>
                    <select
                      value={form.freightClass}
                      onChange={(e) => update("freightClass", e.target.value)}
                      className={inputClass}
                    >
                      {["50","55","60","65","70","77.5","85","92.5","100","110","125","150","175","200","250","300","400","500"].map((c) => (
                        <option key={c} value={c}>Class {c}</option>
                      ))}
                    </select>
                  </div>
                )}

                {(form.ltlMethod === "cbm" || form.ltlMethod === "weight") && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Volume</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {volume != null && volume > 0 ? `${volume.toFixed(2)} m³` : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Volumetric weight</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {volumetricWeight != null ? `${volumetricWeight.toFixed(1)} ${region.weightUnit}` : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-600 pt-2">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Chargeable weight</span>
                      <span className="font-bold text-teal-600 dark:text-teal-400">
                        {chargeableWeight != null ? `${chargeableWeight.toFixed(1)} ${region.weightUnit}` : "—"}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
            {/* Extra charges */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Coins className="w-4 h-4 text-slate-400" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Extra charges (optional)
                </span>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <DimensionInput label={`Toll (${currencyShort(region.currency)})`} value={form.toll} onChange={(v) => update("toll", v)} />
                <DimensionInput label={`Loading & unloading (${currencyShort(region.currency)})`} value={form.loadingUnloading} onChange={(v) => update("loadingUnloading", v)} />
                <DimensionInput label={`Waiting charge (${currencyShort(region.currency)})`} value={form.waitingCharge} onChange={(v) => update("waitingCharge", v)} />
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 px-4 py-3 text-sm text-red-700 dark:text-red-400">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                <span className="flex-1">{error}</span>
                {error.startsWith("Set the rate") && (
                  <button
                    type="button"
                    onClick={goToRates}
                    className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white active:scale-95"
                  >
                    Open Settings
                  </button>
                )}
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
            </>
            )}
          </div>
          )}
                  {showResult && (
            <button
              onClick={() => setShowBreakdown((s) => !s)}
              className="order-2 mt-4 w-full rounded-xl border border-slate-300 dark:border-slate-600 py-3 text-sm font-semibold text-slate-600 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {showBreakdown ? "Hide" : "Show"} my costs and margin (private)
            </button>
          )}
          {/* Price breakdown */}
          {showResult && showBreakdown && quote != null && price != null && (
            <div
              ref={resultRef}
              className={`order-2 mt-5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 shadow-md animate-[fadeIn_0.3s_ease-out] transition-all duration-500 scroll-mt-24 ${
                highlight ? "ring-4 ring-orange-400 ring-offset-2 ring-offset-slate-50 dark:ring-offset-slate-950" : ""
              }`}
            >
              <p className="text-sm text-slate-300">Estimated total price</p>
              <p className="text-4xl font-bold mt-1">
                <AnimatedNumber value={price} format={fmt} />
              </p>
              {quote.appliedMinimum && (
                <p className="mt-2 text-xs text-orange-300">Minimum price applied</p>
              )}
              <RouteLine pickup={form.pickup} drop={form.drop} distance={form.distance} unit={unit} />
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
                    value={fmt(c.amount)}
                    color={BAR_COLORS[i % BAR_COLORS.length]}
                  />
                ))}
                {rates.marginPercent > 0 && (
                  <Row
                    label={`Margin (${rates.marginPercent}%)`}
                    value={`+ ${fmt(quote.marginOnly)}`}
                    color={BAR_COLORS[marginIdx % BAR_COLORS.length]}
                  />
                )}
                {quote.taxPercent > 0 && (
                  <Row
                    label={`${quote.taxLabel} (${quote.taxPercent}%)`}
                    value={`+ ${fmt(quote.taxAmount)}`}
                    color={BAR_COLORS[taxIdx % BAR_COLORS.length]}
                  />
                )}
                {parseFloat(form.carrierRate) > 0 && (
                  <Row label="Buy rate (carrier)" value={fmt(parseFloat(form.carrierRate))} />
                )}
                <Row label={form.loadType === "FTL" ? "Truck type" : "Load"} value={displayTruckLabel} />
              </div>
            </div>
          )}

          {/* Quote card with share actions */}
          {showResult && quote != null && price != null && (
               <div className="order-1"
              onClickCapture={(e) => {
                const el = (e.target as HTMLElement).closest("button, a");
                if (el && /whatsapp|share/i.test(el.textContent || "")) markLastSent();
              }}
            >
            <QuoteCard
              companyName={appSettings.companyName}
              logoDataUrl={appSettings.logoDataUrl}
              quoteDate={formatDate(new Date(), region.dateFormat)}
              customerName={form.customerName}
              pickup={form.pickup}
              drop={form.drop}
              distance={form.distance}
              length={form.length}
              breadth={form.breadth}
              height={form.height}
              volume={volume ?? 0}
              truckType={displayTruckLabel}
              charges={quote.customerCharges}
              taxLabel={quote.taxLabel}
              taxPercent={quote.taxPercent}
              taxAmount={quote.taxAmount}
              totalPrice={price}
              currency={region.currency}
              distanceUnit={unit}
              dateFormat={region.dateFormat}
              quoteNumber={quoteNumber}
              gstNumber={appSettings.gstNumber}
              terms={appSettings.terms}
              validityDays={appSettings.validityDays}
              companyPhone={appSettings.companyPhone}
              companyEmail={appSettings.companyEmail}
              companyAddress={appSettings.companyAddress}
              paymentDetails={appSettings.paymentDetails}
              brandColor={appSettings.brandColor}
              localQuoteId={lastSavedId.current ?? ""}
            />
            </div>
          )}

          {showResult && (
            <div className="order-3 mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setEditing(true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="rounded-xl border border-slate-300 dark:border-slate-600 py-3.5 text-base font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.99]"
                >
                  Edit
                </button>
                <button
                  onClick={reset}
                  className="rounded-xl bg-orange-500 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.99]"
                >
                  New quote
                </button>
              </div>
              <button
                onClick={newForSameCustomer}
                className="w-full rounded-xl border-2 border-orange-500 py-3 text-sm font-semibold text-orange-600 dark:text-orange-300 transition hover:bg-orange-50 dark:hover:bg-orange-500/10 active:scale-[0.99]"
              >
                New quote, same customer
              </button>
            </div>
          )}
        </main>
      )}

           {view === "quotes" && enabled && !user && !nudgeHidden && loadSavedQuotes().length > 0 && (
        <div className="max-w-2xl mx-auto px-4 pt-4 animate-[bannerDrop_0.35s_ease-out]">
          <div className="flex items-center gap-3 rounded-2xl border border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/10 px-4 py-3">
            <p className="flex-1 text-sm text-slate-700 dark:text-slate-200">
              Want to keep these quotes safe? Sign up to back them up.
            </p>
            <button
              onClick={openAuth}
              className="shrink-0 rounded-lg bg-orange-500 px-3 py-1.5 text-sm font-semibold text-white active:scale-95"
            >
              Sign up
            </button>
            <button
              onClick={() => setNudgeHidden(true)}
              aria-label="Dismiss"
              className="shrink-0 text-slate-400 hover:text-slate-600 px-1 text-lg leading-none"
            >
              ×
            </button>
          </div>
        </div>
      )}
      {view === "quotes" && (
        <QuotesPage
          onGoToBookings={() => {
            setRecordsTab("bookings");
            setView("records");
          }}
          highlightId={focusQuoteId}
        />
      )}
      {view === "records" && <RecordsPage tab={recordsTab} onTab={setRecordsTab} />}
      {view === "lanes" && <LaneRatesPage prefill={requestPrefill} onUse={useLaneRate} />}
      {view === "settings" && (
        <SettingsHub
        initialPart={ratesPart}
          settings={appSettings}
          onChange={(next) => {
            setAppSettings(next);
            applyTheme(next.theme);
            setRates(loadRates());
          }}
                    onRatesSaved={() => {
            const r = loadRates();
            setRates(r);
            const missing = r.truckTypes.filter((t) => !((r.trucks[t]?.ratePerKm ?? 0) > 0));
            if (cameFromPrompt.current && r.truckTypes.length > 0) {
             if (form.loadType === "LTL" || missing.length === 0) {
                cameFromPrompt.current = false;
                setFlip(true);
                setView("calc");
              } else {
                setToast({ message: `Still need a rate for: ${missing.join(", ")}` });
              }
            }
          }}
        />
      )}
      </div>
        </div>
      </div>

      {/* Bottom tabs (mobile) */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 z-10 pb-[env(safe-area-inset-bottom)]">
        <div className="flex">
          {MOBILE_MAIN.map((id) => {
            const t = TAB_BY_ID[id];
            const Icon = t.icon;
            return (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`flex-1 min-w-0 flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${
                  view === id ? "text-orange-600" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {id === "quotes" && <NavBadge count={unseenQuotes} className="absolute -top-2 -right-3" />}
                 {id === "records" && <NavDot show={unseenBookings > 0} className="absolute -top-0.5 -right-1" />}
                </span>
                <span className="text-center leading-tight px-0.5">{t.label}</span>
              </button>
            );
          })}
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
        @keyframes bannerDrop { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes flipIn { from { opacity: 0; transform: perspective(800px) rotateY(-90deg); } to { opacity: 1; transform: perspective(800px) rotateY(0deg); } }
      `}</style>
    </div>
  );
}
// Small red blinking dot (shown only when there is something new)
function NavDot({ show, className = "" }: { show: boolean; className?: string }) {
  if (!show) return null;
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_8px_2px_rgba(239,68,68,0.7)] animate-pulse ${className}`}
    />
  );
}
// Small glowing number shown next to a tab (hidden when the count is 0)
function NavBadge({ count, className = "" }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold text-white shadow-[0_0_10px_2px_rgba(45,212,191,0.7)] animate-pulse ${className}`}
    >
      {count}
    </span>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

function Field({
  label,
  icon,
  busy,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  busy?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-slate-400">{icon}</span>
        <label className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
        {busy && (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
        )}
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

function RouteLine({ pickup, drop, distance, unit }: { pickup: string; drop: string; distance: string; unit: string }) {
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
      <p className="mt-1 text-center text-xs text-slate-400">{distance} {unit}</p>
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

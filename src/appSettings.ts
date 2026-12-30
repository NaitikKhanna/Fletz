import { store } from "./store";
import type { CurrencyCode, RegionSettings } from "./region";
import {
  COUNTRY_PRESETS,
  currencyShort,
  formatDate as formatRegionDate,
  formatMoney,
} from "./region";
import { loadRates } from "./rates";

export type AppSettings = {
  theme: "light" | "dark";
  companyName: string;
  logoDataUrl: string | null;
    gstNumber: string;
  terms: string;
  validityDays: number;
  companyPhone: string;
  companyEmail: string;
  companyAddress: string;
  paymentDetails: string;
  brandColor: string;
  region: RegionSettings & { trucks: string[] };
};

// What loadAppSettings() returns: the saved settings plus flat shortcuts
// (currency, taxLabel, ...) that the pages use. The shortcuts are never saved.
export type AppSettingsView = AppSettings & {
  currency: string;
  distanceUnit: RegionSettings["distanceUnit"];
  weightUnit: RegionSettings["weightUnit"];
  taxLabel: string;
  taxPercent: number;
  phoneCountryCode: string;
  truckTypes: string[];
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: "light",
  companyName: "",
  logoDataUrl: null,
    gstNumber: "",
  terms: "",
  validityDays: 7,
  companyPhone: "",
  companyEmail: "",
  companyAddress: "",
  paymentDetails: "",
  brandColor: "#0f766e",
  region: {
    country: "",
    trucks: [],
    currency: "INR",
    distanceUnit: "km",
    weightUnit: "kg",
    taxLabel: "GST",
    phoneCode: "+91",
    dateFormat: "dmy",
  },
};

const STORAGE_KEY = "fletz.appSettings";

function withShortcuts(s: AppSettings): AppSettingsView {
  const rates = loadRates();
  return {
    ...s,
    currency: currencyShort(s.region.currency),
    distanceUnit: s.region.distanceUnit,
    weightUnit: s.region.weightUnit,
    taxLabel: s.region.taxLabel,
    taxPercent: rates.taxPercent,
    phoneCountryCode: s.region.phoneCode,
    truckTypes: rates.truckTypes,
  };
}

export function loadAppSettings(): AppSettingsView {
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return withShortcuts(DEFAULT_APP_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const region = (parsed.region ?? {}) as Partial<RegionSettings>;
    return withShortcuts({
      theme: parsed.theme === "dark" ? "dark" : "light",
      companyName: typeof parsed.companyName === "string" ? parsed.companyName : "",
      logoDataUrl: typeof parsed.logoDataUrl === "string" ? parsed.logoDataUrl : null,
            gstNumber: typeof parsed.gstNumber === "string" ? parsed.gstNumber : "",
      terms: typeof parsed.terms === "string" ? parsed.terms : "",
      validityDays: typeof parsed.validityDays === "number" ? parsed.validityDays : 7,
      companyPhone: typeof parsed.companyPhone === "string" ? parsed.companyPhone : "",
      companyEmail: typeof parsed.companyEmail === "string" ? parsed.companyEmail : "",
      companyAddress: typeof parsed.companyAddress === "string" ? parsed.companyAddress : "",
      paymentDetails: typeof parsed.paymentDetails === "string" ? parsed.paymentDetails : "",
      brandColor:
        typeof parsed.brandColor === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.brandColor)
          ? parsed.brandColor
          : "#0f766e",
      region: {
        country: typeof region.country === "string" ? region.country : "",
        currency: (region.currency as CurrencyCode) || "INR",
        distanceUnit: region.distanceUnit === "miles" ? "miles" : "km",
        weightUnit: region.weightUnit === "lb" ? "lb" : "kg",
        taxLabel: typeof region.taxLabel === "string" ? region.taxLabel : "GST",
        phoneCode: typeof region.phoneCode === "string" ? region.phoneCode : "",
        dateFormat: region.dateFormat === "mdy" ? "mdy" : "dmy",
        trucks: Array.isArray((region as { trucks?: unknown }).trucks)
          ? ((region as { trucks?: unknown }).trucks as unknown[]).filter(
              (t): t is string => typeof t === "string"
            )
          : [],
      },
    });
  } catch {
    return withShortcuts(DEFAULT_APP_SETTINGS);
  }
}

export function saveAppSettings(settings: AppSettings) {
   const {
    theme,
    companyName,
    logoDataUrl,
    region,
    gstNumber,
    terms,
    validityDays,
    companyPhone,
    companyEmail,
    companyAddress,
    paymentDetails,
    brandColor,
  } = settings;
  store.setItem(
    STORAGE_KEY,
    JSON.stringify({
      theme,
      companyName,
      logoDataUrl,
      region,
      gstNumber,
      terms,
      validityDays,
      companyPhone,
      companyEmail,
      companyAddress,
      paymentDetails,
      brandColor,
    })
  );
}

export function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

// True until the user picks a country on the first-run screen
export function isRegionChosen(settings: AppSettings): boolean {
  return settings.region.country !== "";
}

// ----- Helpers used by the pages -----

export function formatCurrency(n: number) {
  return formatMoney(n, loadAppSettings().region.currency);
}

export function formatDate(date: Date | string) {
  return formatRegionDate(date, loadAppSettings().region.dateFormat);
}

export function getTruckTypes(): string[] {
  return loadRates().truckTypes;
}

export function withCountryCode(phone: string) {
  const value = phone.trim();
  if (!value || value.startsWith("+")) return value;
  const code = loadAppSettings().region.phoneCode;
  return `${code}${value.replace(/\D/g, "")}`;
}

export { COUNTRY_PRESETS };
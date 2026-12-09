export type AppSettings = {
  theme: "light" | "dark";
  companyName: string;
  logoDataUrl: string | null;
  region: "India" | "UAE" | "US";
  currency: "₹" | "$" | "AED" | "€" | "£";
  distanceUnit: "km" | "miles";
  weightUnit: "kg" | "lb";
  taxLabel: "GST" | "VAT" | "Sales tax";
  taxPercent: number;
  truckTypes: string[];
  phoneCountryCode: string;
  dateFormat: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
  taxState: string;
  usStateTaxRates: Record<string, number>;
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: "light",
  companyName: "",
  logoDataUrl: null,
  region: "India",
  currency: "₹",
  distanceUnit: "km",
  weightUnit: "kg",
  taxLabel: "GST",
  taxPercent: 0,
  truckTypes: ["Mini truck", "14ft", "17ft", "20ft", "Container"],
  phoneCountryCode: "+91",
  dateFormat: "DD/MM/YYYY",
  taxState: "",
  usStateTaxRates: {},
};

const STORAGE_KEY = "fletz.appSettings";

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;

    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme === "dark" ? "dark" : "light",
      companyName: typeof parsed.companyName === "string" ? parsed.companyName : "",
      logoDataUrl: typeof parsed.logoDataUrl === "string" ? parsed.logoDataUrl : null,
      region: parsed.region === "UAE" || parsed.region === "US" ? parsed.region : "India",
      currency: ["₹", "$", "AED", "€", "£"].includes(parsed.currency || "")
        ? (parsed.currency as AppSettings["currency"])
        : "₹",
      distanceUnit: parsed.distanceUnit === "miles" ? "miles" : "km",
      weightUnit: parsed.weightUnit === "lb" ? "lb" : "kg",
      taxLabel:
        parsed.taxLabel === "VAT" || parsed.taxLabel === "Sales tax"
          ? parsed.taxLabel
          : "GST",
      taxPercent: typeof parsed.taxPercent === "number" ? parsed.taxPercent : 0,
      truckTypes:
        Array.isArray(parsed.truckTypes) &&
        parsed.truckTypes.every((x) => typeof x === "string")
          ? parsed.truckTypes
          : DEFAULT_APP_SETTINGS.truckTypes,
      phoneCountryCode:
        typeof parsed.phoneCountryCode === "string" ? parsed.phoneCountryCode : "+91",
      dateFormat:
        parsed.dateFormat === "MM/DD/YYYY" || parsed.dateFormat === "YYYY-MM-DD"
          ? parsed.dateFormat
          : "DD/MM/YYYY",
      taxState: typeof parsed.taxState === "string" ? parsed.taxState : "",
      usStateTaxRates:
        parsed.usStateTaxRates && typeof parsed.usStateTaxRates === "object"
          ? (parsed.usStateTaxRates as Record<string, number>)
          : {},
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function formatCurrency(n: number) {
  const currency = loadAppSettings().currency;
  const locale = currency === "₹" ? "en-IN" : "en-US";
  return `${currency === "AED" ? "AED " : currency}${n.toLocaleString(locale, {
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(date: Date | string) {
  const d =
    typeof date === "string"
      ? new Date(date.includes("T") ? date : `${date}T00:00:00`)
      : date;
  const { dateFormat } = loadAppSettings();
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();

  return dateFormat === "MM/DD/YYYY"
    ? `${month}/${day}/${year}`
    : dateFormat === "YYYY-MM-DD"
      ? `${year}-${month}-${day}`
      : `${day}/${month}/${year}`;
}

export function getTruckTypes() {
  return loadAppSettings().truckTypes;
}

export function withCountryCode(phone: string) {
  const value = phone.trim();
  if (!value || value.startsWith("+")) return value;

  const code = loadAppSettings().phoneCountryCode;
  return `${code}${value.replace(/\D/g, "")}`;
}

export function saveAppSettings(settings: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
}
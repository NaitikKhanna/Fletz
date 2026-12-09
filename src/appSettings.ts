import { RegionSettings } from "./region";

export type AppSettings = {
  theme: "light" | "dark";
  companyName: string;
  logoDataUrl: string | null;
  region: RegionSettings & { trucks: string[] };
};

import { COUNTRY_PRESETS, CurrencyCode } from "./region";

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: "light",
  companyName: "",
  logoDataUrl: null,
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

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const region = (parsed.region ?? {}) as Partial<RegionSettings>;
    return {
      theme: parsed.theme === "dark" ? "dark" : "light",
      companyName: typeof parsed.companyName === "string" ? parsed.companyName : "",
      logoDataUrl: typeof parsed.logoDataUrl === "string" ? parsed.logoDataUrl : null,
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
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

// True until the user picks a country on the first-run screen
export function isRegionChosen(settings: AppSettings): boolean {
  return settings.region.country !== "";
}

export { COUNTRY_PRESETS };

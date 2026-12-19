export type CurrencyCode = "INR" | "AED" | "USD" | "GBP" | "EUR";

export type RegionSettings = {
  country: string; // "" until the user picks one
  currency: CurrencyCode;
  distanceUnit: "km" | "miles";
  weightUnit: "kg" | "lb";
  taxLabel: string; // "GST" | "VAT" | "Sales tax" | anything
  phoneCode: string; // like "+91", "" for none
  dateFormat: "dmy" | "mdy";
};

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: "INR", symbol: "₹", label: "Indian rupee" },
  { code: "AED", symbol: "AED ", label: "UAE dirham" },
  { code: "USD", symbol: "$", label: "US dollar" },
  { code: "GBP", symbol: "£", label: "British pound" },
  { code: "EUR", symbol: "€", label: "Euro" },
];

export function currencySymbol(c: CurrencyCode): string {
  return CURRENCIES.find((x) => x.code === c)?.symbol ?? "₹";
}

type CountryPreset = {
  country: string;
  currency: CurrencyCode;
  distanceUnit: "km" | "miles";
  weightUnit: "kg" | "lb";
  taxLabel: string;
  phoneCode: string;
  dateFormat: "dmy" | "mdy";
  trucks: string[];
  kgPerM3: number;
  ltlMinimum: number;
  fuelPercent: number;
  freeHours: number;
  taxPercent?: number;
};

export const COUNTRY_PRESETS: CountryPreset[] = [
  {
    country: "India",
    currency: "INR",
    distanceUnit: "km",
    weightUnit: "kg",
    taxLabel: "GST",
    phoneCode: "+91",
    dateFormat: "dmy",
    trucks: ["Mini truck", "14ft", "17ft", "20ft", "Container"],
    kgPerM3: 200,
    ltlMinimum: 330,
    fuelPercent: 12,
    freeHours: 24,
  },
  {
    country: "UAE",
    currency: "AED",
    distanceUnit: "km",
    weightUnit: "kg",
    taxLabel: "VAT",
    phoneCode: "+971",
    dateFormat: "dmy",
    trucks: ["Pickup", "3-ton", "7-ton", "10-ton", "Trailer"],
    kgPerM3: 250,
    ltlMinimum: 0,
    fuelPercent: 0,
    freeHours: 4,
    taxPercent: 5,
  },
  {
    country: "USA",
    currency: "USD",
    distanceUnit: "miles",
    weightUnit: "lb",
    taxLabel: "Sales tax",
    phoneCode: "+1",
    dateFormat: "mdy",
    trucks: ["Dry van", "Flatbed", "Reefer", "Box truck", "Step deck"],
    kgPerM3: 200,
    ltlMinimum: 0,
    fuelPercent: 0,
    freeHours: 2,
  },
  {
    country: "UK",
    currency: "GBP",
    distanceUnit: "miles",
    weightUnit: "kg",
    taxLabel: "VAT",
    phoneCode: "+44",
    dateFormat: "dmy",
    trucks: ["Small van", "Large van", "7.5-tonne", "Rigid", "Artic"],
    kgPerM3: 250,
    ltlMinimum: 0,
    fuelPercent: 0,
    freeHours: 2,
    
    taxPercent: 20,
  },
  {
    country: "Other",
    currency: "EUR",
    distanceUnit: "km",
    weightUnit: "kg",
    taxLabel: "VAT",
    phoneCode: "",
    dateFormat: "dmy",
    trucks: ["Small truck", "Medium truck", "Large truck", "Trailer"],
    kgPerM3: 250,
    ltlMinimum: 0,
    fuelPercent: 0,
    freeHours: 2,
  },
];

export function presetFor(country: string): CountryPreset | undefined {
  return COUNTRY_PRESETS.find((p) => p.country === country);
}
export function ltlDefaultsFor(country: string) {
  const p = presetFor(country) ?? presetFor("Other")!;
  return {
    kgPerM3: p.kgPerM3,
    ltlMinimum: p.ltlMinimum,
    fuelPercent: p.fuelPercent,
    freeHours: p.freeHours,
  };
}

// Money formatting: symbol, whole-unit grouping (Indian groups 1,00,000 elsewhere 100,000)
export function formatMoney(n: number, currency: CurrencyCode, decimalLocale = false): string {
  const symbol = currencySymbol(currency);
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const s = n.toLocaleString(locale, { maximumFractionDigits: 2 });
  return symbol.trim() + " " + s;
}

// Short symbol for inline labels, e.g. "₹/km" or "AED/km"
export function currencyShort(currency: CurrencyCode): string {
  return currencySymbol(currency).trim();
}

export function formatDate(d: Date | string, fmt: "dmy" | "mdy", withYear = true): string {
  const date = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
  if (isNaN(date.getTime())) return "";
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "short" });
  const year = date.getFullYear();
  if (fmt === "mdy") {
    return withYear ? `${month} ${day}, ${year}` : `${month} ${day}`;
  }
  return withYear ? `${day} ${month} ${year}` : `${day} ${month}`;
}

export function formatDateTime(d: string | Date, fmt: "dmy" | "mdy"): string {
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return "";
  const time = date.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${formatDate(date, fmt)} ${time}`;
}

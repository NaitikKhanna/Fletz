import { store } from "./store";
export type TruckRates = {
  ratePerKm: number;
  truckRent: number;
};

export type Rates = {
  truckTypes: string[];
  trucks: Record<string, TruckRates>;
  ratePerCubicMeter: number;
  ratePerKg: number;
  ratePerPallet: number;
  ratePerLdm: number;
  ratePerCwt: number;
  kgPerM3: number;
  ltlMinimum: number;
  fuelPercent: number;
  driverCharge: number;
  marginPercent: number;
  minimumPrice: number;
  taxPercent: number;
};

export const DEFAULT_TRUCK_TYPES = ["Mini truck", "14ft", "17ft", "20ft", "Container"];

export const DEFAULT_RATES: Rates = {
  truckTypes: DEFAULT_TRUCK_TYPES,
  trucks: {
    "Mini truck": { ratePerKm: 20, truckRent: 2000 },
    "14ft": { ratePerKm: 25, truckRent: 3000 },
    "17ft": { ratePerKm: 30, truckRent: 4000 },
    "20ft": { ratePerKm: 35, truckRent: 5000 },
    Container: { ratePerKm: 50, truckRent: 8000 },
  },
  ratePerCubicMeter: 500,
  ratePerKg: 8,
  ratePerPallet: 0,
  ratePerLdm: 0,
  ratePerCwt: 0,
  kgPerM3: 0,
  ltlMinimum: 0,
  fuelPercent: 0,
  driverCharge: 1000,
  marginPercent: 10,
  minimumPrice: 0,
  taxPercent: 0,
};

const STORAGE_KEY = "fletz.rates";

function sanitizeTruckRates(value: unknown): TruckRates | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as { ratePerKm?: unknown; truckRent?: unknown };
  if (typeof v.ratePerKm !== "number" || typeof v.truckRent !== "number") return null;
  return { ratePerKm: v.ratePerKm, truckRent: v.truckRent };
}

export function loadRates(): Rates {
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_RATES;
    const parsed = JSON.parse(raw) as {
      truckTypes?: unknown;
      trucks?: unknown;
      ratePerCubicMeter?: unknown;
      ratePerKg?: unknown;
      ratePerPallet?: unknown;
      ratePerLdm?: unknown;
      ratePerCwt?: unknown;
      kgPerM3?: unknown;
      ltlMinimum?: unknown;
      fuelPercent?: unknown;
      driverCharge?: unknown;
      marginPercent?: unknown;
      minimumPrice?: unknown;
      gstPercent?: unknown;
      taxPercent?: unknown;
    };

    const truckTypes: string[] = Array.isArray(parsed.truckTypes)
      ? parsed.truckTypes.filter((t): t is string => typeof t === "string" && t.trim() !== "")
      : [];
    const types = truckTypes.length > 0 ? truckTypes : [...DEFAULT_TRUCK_TYPES];

    const trucks: Record<string, TruckRates> = {};
    const src = (parsed.trucks ?? {}) as Record<string, unknown>;
    for (const t of types) {
      const sanitized = sanitizeTruckRates(src[t]);
      if (sanitized) trucks[t] = sanitized;
    }
    for (const t of types) {
      if (!trucks[t]) trucks[t] = { ratePerKm: 0, truckRent: 0 };
    }

    const gst = typeof parsed.taxPercent === "number" ? parsed.taxPercent : undefined;
    const gstLegacy = typeof parsed.gstPercent === "number" ? parsed.gstPercent : undefined;

    return {
      truckTypes: types,
      trucks,
      ratePerCubicMeter:
        typeof parsed.ratePerCubicMeter === "number"
          ? parsed.ratePerCubicMeter
          : DEFAULT_RATES.ratePerCubicMeter,
      ratePerKg:
        typeof parsed.ratePerKg === "number" ? parsed.ratePerKg : DEFAULT_RATES.ratePerKg,
        ratePerPallet: typeof parsed.ratePerPallet === "number" ? parsed.ratePerPallet : 0,
        ratePerLdm: typeof parsed.ratePerLdm === "number" ? parsed.ratePerLdm : 0,
        ratePerCwt: typeof parsed.ratePerCwt === "number" ? parsed.ratePerCwt : 0,
        kgPerM3: typeof parsed.kgPerM3 === "number" ? parsed.kgPerM3 : 0,
        ltlMinimum: typeof parsed.ltlMinimum === "number" ? parsed.ltlMinimum : 0,
        fuelPercent: typeof parsed.fuelPercent === "number" ? parsed.fuelPercent : 0,
        driverCharge:
        typeof parsed.driverCharge === "number" ? parsed.driverCharge : DEFAULT_RATES.driverCharge,
      marginPercent:
        typeof parsed.marginPercent === "number"
          ? parsed.marginPercent
          : DEFAULT_RATES.marginPercent,
      minimumPrice:
        typeof parsed.minimumPrice === "number"
          ? parsed.minimumPrice
          : DEFAULT_RATES.minimumPrice,
      taxPercent: gst ?? gstLegacy ?? DEFAULT_RATES.taxPercent,
    };
  } catch {
    return DEFAULT_RATES;
  }
}

export function saveRates(rates: Rates) {
  store.setItem(STORAGE_KEY, JSON.stringify(rates));
}

export function clearRates() {
  store.removeItem(STORAGE_KEY);
}
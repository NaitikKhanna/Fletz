export type TruckType = "Mini truck" | "14ft" | "17ft" | "20ft" | "Container";

export const TRUCK_TYPES: TruckType[] = ["Mini truck", "14ft", "17ft", "20ft", "Container"];

export type TruckRates = {
  ratePerKm: number;
  truckRent: number;
};

export type Rates = {
  trucks: Record<TruckType, TruckRates>;
  ratePerCubicMeter: number;
  driverCharge: number;
  marginPercent: number;
  minimumPrice: number;
  gstPercent: number;
};

export const DEFAULT_RATES: Rates = {
  trucks: {
    "Mini truck": { ratePerKm: 20, truckRent: 2000 },
    "14ft": { ratePerKm: 25, truckRent: 3000 },
    "17ft": { ratePerKm: 30, truckRent: 4000 },
    "20ft": { ratePerKm: 35, truckRent: 5000 },
    Container: { ratePerKm: 50, truckRent: 8000 },
  },
  ratePerCubicMeter: 500,
  driverCharge: 1000,
  marginPercent: 10,
  minimumPrice: 0,
  gstPercent: 0,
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
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_RATES;
    const parsed = JSON.parse(raw) as { trucks?: unknown; ratePerCubicMeter?: unknown; driverCharge?: unknown; marginPercent?: unknown; minimumPrice?: unknown; gstPercent?: unknown };

    // Old format has no "trucks" object — fall back to defaults entirely.
    const trucks: Record<TruckType, TruckRates> = { ...DEFAULT_RATES.trucks };
    if (typeof parsed.trucks === "object" && parsed.trucks !== null) {
      for (const t of TRUCK_TYPES) {
        const sanitized = sanitizeTruckRates((parsed.trucks as Record<string, unknown>)[t]);
        if (sanitized) trucks[t] = sanitized;
      }
    }

    return {
      trucks,
      ratePerCubicMeter:
        typeof parsed.ratePerCubicMeter === "number"
          ? parsed.ratePerCubicMeter
          : DEFAULT_RATES.ratePerCubicMeter,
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
      gstPercent:
        typeof parsed.gstPercent === "number" ? parsed.gstPercent : DEFAULT_RATES.gstPercent,
    };
  } catch {
    return DEFAULT_RATES;
  }
}

export function saveRates(rates: Rates) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rates));
}

export function clearRates() {
  localStorage.removeItem(STORAGE_KEY);
}

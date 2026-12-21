import { useState } from "react";
import { Save, RotateCcw, Check, Truck } from "lucide-react";
import { Rates, DEFAULT_RATES, loadRates, saveRates } from "./rates";
import { getTruckTypes, loadAppSettings } from "./appSettings";
import { enterNext } from "./enterNext";
type Props = {
  onSaved: () => void;
};

export default function MyRatesPage({ onSaved }: Props) {
  const types = getTruckTypes();
  const settings = loadAppSettings();
  const [draft, setDraft] = useState<Rates>(() => {
    const r = loadRates();
    return {
      ...r,
      trucks: Object.fromEntries(
        types.map((t) => [
          t,
          r.trucks[t] || { ratePerKm: 0, truckRent: 0 },
        ]),
      ),
    };
  });
  const [savedTrucks, setSavedTrucks] = useState(false);
  const [savedExtras, setSavedExtras] = useState(false);

  function updateTruck(
    truck: string,
    field: "ratePerKm" | "truckRent",
    value: string,
  ) {
    const n = parseFloat(value);
    setDraft((d) => ({
      ...d,
      trucks: {
        ...d.trucks,
        [truck]: {
          ...d.trucks[truck],
          [field]: isNaN(n) ? 0 : n,
        },
      },
    }));
    setSavedTrucks(false)
  }

  function updateShared(
    key: "ratePerCubicMeter" | "ratePerKg" | "ratePerPallet" | "ratePerLdm" | "ratePerCwt" | "driverCharge" | "marginPercent" | "minimumPrice"| "kgPerM3" | "ltlMinimum" | "fuelPercent",
    value: string,
  ) {
    const n = parseFloat(value);
    setDraft((d) => ({ ...d, [key]: isNaN(n) ? 0 : n }));
    setSavedExtras(false);
  }

    function saveTrucks() {
    saveRates({ ...loadRates(), trucks: draft.trucks });
    setSavedTrucks(true);
    onSaved();
  }

  function saveExtras() {
    saveRates({
      ...loadRates(),
      ratePerCubicMeter: draft.ratePerCubicMeter,
      ratePerKg: draft.ratePerKg,
      kgPerM3: draft.kgPerM3,
      ltlMinimum: draft.ltlMinimum,
      fuelPercent: draft.fuelPercent,
      ratePerPallet: draft.ratePerPallet,
      ratePerLdm: draft.ratePerLdm,
      ratePerCwt: draft.ratePerCwt,
      driverCharge: draft.driverCharge,
      marginPercent: draft.marginPercent,
      minimumPrice: draft.minimumPrice,
    });
    setSavedExtras(true);
    onSaved();
  }

  function resetExtras() {
    const d = DEFAULT_RATES;
    const extras = {
      ratePerCubicMeter: d.ratePerCubicMeter,
      ratePerKg: d.ratePerKg,
      driverCharge: d.driverCharge,
      marginPercent: d.marginPercent,
      minimumPrice: d.minimumPrice,
      kgPerM3: d.kgPerM3,
      ltlMinimum: d.ltlMinimum,
      fuelPercent: d.fuelPercent,
    };
    setDraft((cur) => ({ ...cur, ...extras }));
    saveRates({ ...loadRates(), ...extras });
    setSavedExtras(false);
    onSaved();
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32">
      <div onKeyDown={enterNext()} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 sm:p-6 space-y-5">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          These rates are used to calculate your quotes.
        </p>

        <div>
          <div className="flex items-center gap-2 mb-2">
            <Truck className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Rates per truck type
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-3 py-2.5">Truck</th>
                  <th className="text-left font-medium px-3 py-2.5 w-32">
                    {settings.currency}/
                    {settings.distanceUnit === "miles" ? "mile" : "km"}
                  </th>
                  <th className="text-left font-medium px-3 py-2.5 w-32">
                    Rent ({settings.currency})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {types.map((t) => (
                  <tr key={t}>
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">
                      {t}
                    </td>
                    <td className="px-3 py-2">
                      <NumberCell
                        value={draft.trucks[t].ratePerKm}
                        onChange={(v) => updateTruck(t, "ratePerKm", v)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <NumberCell
                        value={draft.trucks[t].truckRent}
                        onChange={(v) => updateTruck(t, "truckRent", v)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
                    <button
            onClick={saveTrucks}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 bg-orange-500 text-white font-semibold text-base py-3 rounded-xl shadow-sm transition hover:bg-orange-600 active:scale-[0.99]"
          >
            {savedTrucks ? <Check className="w-5 h-5" /> : <Save className="w-5 h-5" />}
            {savedTrucks ? "Saved" : "Save truck rates"}
          </button>
        </div>
                <hr className="border-slate-200 dark:border-slate-700" />
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">More options</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Used for every truck.</p>
        </div>

        <div className="space-y-4 pt-1">
          <SharedField
            label="Rate per cubic meter"
            suffix={`${settings.currency}/m³`}
            value={draft.ratePerCubicMeter}
            onChange={(v) => updateShared("ratePerCubicMeter", v)}
          />
                    <SharedField
            label="Rate per kg (partial load)"
            suffix={`${settings.currency}/kg`}
            value={draft.ratePerKg}
            onChange={(v) => updateShared("ratePerKg", v)}
          />
          <SharedField label="Rate per pallet" suffix={`${settings.currency}/pallet`} value={draft.ratePerPallet} onChange={(v) => updateShared("ratePerPallet", v)} />
          <SharedField label="Rate per loading metre" suffix={`${settings.currency}/LDM`} value={draft.ratePerLdm} onChange={(v) => updateShared("ratePerLdm", v)} />
          <SharedField label="Rate per 100 lb at class 100 (freight class)" suffix={`${settings.currency}/cwt`} value={draft.ratePerCwt} onChange={(v) => updateShared("ratePerCwt", v)} />
          <SharedField
            label="Driver charge"
            suffix={settings.currency}
            value={draft.driverCharge}
            onChange={(v) => updateShared("driverCharge", v)}
          />
          <SharedField
            label="Margin"
            suffix="%"
            value={draft.marginPercent}
            onChange={(v) => updateShared("marginPercent", v)}
          />
          <SharedField
            label="Minimum price"
            suffix={settings.currency}
            value={draft.minimumPrice}
            onChange={(v) => updateShared("minimumPrice", v)}
          />
                    <details className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300">
              Advanced (optional)
            </summary>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Leave blank if you don't use them.
            </p>
            <div className="space-y-4 pt-3">
              <SharedField
                label="Volume to weight (partial loads)"
                suffix="kg/m³"
                value={draft.kgPerM3}
                onChange={(v) => updateShared("kgPerM3", v)}
              />
              <SharedField
                label="Minimum charge (partial loads)"
                suffix={settings.currency}
                value={draft.ltlMinimum}
                onChange={(v) => updateShared("ltlMinimum", v)}
              />
              <SharedField
                label="Fuel surcharge"
                suffix="%"
                value={draft.fuelPercent}
                onChange={(v) => updateShared("fuelPercent", v)}
              />
            </div>
          </details>
        </div>

        <div className="flex gap-3 pt-1">
          <button
             onClick={saveExtras}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-orange-500 text-white font-semibold text-lg py-4 rounded-xl shadow-sm transition hover:bg-orange-600 active:scale-[0.99]"
          >
            {savedExtras ? <Check className="w-5 h-5" /> : <Save className="w-5 h-5" />}
            {savedExtras ? "Saved" : "Save"}
          </button>
          <button
            onClick={resetExtras}
            className="px-5 py-4 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 font-medium transition hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.99] inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset to default
          </button>
        </div>
      </div>
    </main>
  );
}

const cellClass =
  "w-full rounded-lg border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-2.5 py-2 text-base outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

function NumberCell({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: string) => void;
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min="0"
      step="any"
      value={value === 0 ? "" : value}
      placeholder="0"
      onChange={(e) => onChange(e.target.value)}
      className={cellClass}
    />
  );
}

function SharedField({
  label,
  suffix,
  value,
  onChange,
}: {
  label: string;
  suffix: string;
  value: number;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
        {label}
      </label>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value === 0 ? "" : value}
          placeholder="0"
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 pr-14 text-base outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
        />
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
          {suffix}
        </span>
      </div>
    </div>
  );
}
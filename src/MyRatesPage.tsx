import { useState } from "react";
import { Tag, Save, RotateCcw, Check, Truck } from "lucide-react";
import { Rates, TRUCK_TYPES, DEFAULT_RATES, loadRates, saveRates, clearRates } from "./rates";

type Props = {
  onSaved: () => void;
};

export default function MyRatesPage({ onSaved }: Props) {
  const [draft, setDraft] = useState<Rates>(loadRates);
  const [saved, setSaved] = useState(false);

  function updateTruck(truck: string, field: "ratePerKm" | "truckRent", value: string) {
    const n = parseFloat(value);
    setDraft((d) => ({
      ...d,
      trucks: { ...d.trucks, [truck]: { ...d.trucks[truck as keyof typeof d.trucks], [field]: isNaN(n) ? 0 : n } },
    }));
    setSaved(false);
  }

  function updateShared(
    key: "ratePerCubicMeter" | "driverCharge" | "marginPercent" | "minimumPrice" | "gstPercent",
    value: string,
  ) {
    const n = parseFloat(value);
    setDraft((d) => ({ ...d, [key]: isNaN(n) ? 0 : n }));
    setSaved(false);
  }

  function save() {
    saveRates(draft);
    setSaved(true);
    onSaved();
  }

  function resetToDefault() {
    setDraft(DEFAULT_RATES);
    clearRates();
    setSaved(false);
    onSaved();
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 sm:p-6 space-y-5">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          These rates are used to calculate your quotes.
        </p>

        {/* Per-truck rates table */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Truck className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Rates per truck type</span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-3 py-2.5">Truck</th>
                  <th className="text-left font-medium px-3 py-2.5 w-32">₹/km</th>
                  <th className="text-left font-medium px-3 py-2.5 w-32">Rent (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {TRUCK_TYPES.map((t) => (
                  <tr key={t}>
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-100">{t}</td>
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
        </div>

        {/* Shared rates */}
        <div className="space-y-4 pt-1">
          <SharedField
            label="Rate per cubic meter"
            suffix="₹/m³"
            value={draft.ratePerCubicMeter}
            onChange={(v) => updateShared("ratePerCubicMeter", v)}
          />
          <SharedField
            label="Driver charge"
            suffix="₹"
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
            suffix="₹"
            value={draft.minimumPrice}
            onChange={(v) => updateShared("minimumPrice", v)}
          />
          <div>
            <SharedField
              label="GST %"
              suffix="%"
              value={draft.gstPercent}
              onChange={(v) => updateShared("gstPercent", v)}
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Set to 5 or 18 if you charge GST.
            </p>
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <button
            onClick={save}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-orange-500 text-white font-semibold text-lg py-4 rounded-xl shadow-sm transition hover:bg-orange-600 active:scale-[0.99]"
          >
            {saved ? <Check className="w-5 h-5" /> : <Save className="w-5 h-5" />}
            {saved ? "Saved" : "Save"}
          </button>
          <button
            onClick={resetToDefault}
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

function NumberCell({ value, onChange }: { value: number; onChange: (v: string) => void }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min="0"
      step="any"
      value={value}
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
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">{label}</label>
      <div className="relative">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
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

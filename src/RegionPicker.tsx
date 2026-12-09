import { useState } from "react";
import { Globe, Check } from "lucide-react";
import { COUNTRY_PRESETS } from "./region";

// One short screen on first open: pick a country, everything is set at once
export default function RegionPicker({
  onDone,
}: {
  onDone: (country: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const preset = COUNTRY_PRESETS.find((p) => p.country === picked);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-500 text-white mb-4">
            <Globe className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Where do you operate?</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            We'll set your currency, units, tax and truck types to match.
          </p>
        </div>

        <div className="space-y-2">
          {COUNTRY_PRESETS.map((p) => {
            const active = picked === p.country;
            return (
              <button
                key={p.country}
                onClick={() => setPicked(p.country)}
                className={`w-full rounded-xl border-2 px-4 py-3.5 text-left transition active:scale-[0.99] ${
                  active
                    ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 shadow-sm"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-500"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{p.country}</span>
                  {active && (
                    <span className="w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {p.phoneCode || "No prefix"} · {p.currency} · {p.distanceUnit === "km" ? "km" : "miles"} · {p.taxLabel}
                </p>
              </button>
            );
          })}
        </div>

        {preset && (
          <button
            onClick={() => onDone(preset.country)}
            className="mt-6 w-full bg-orange-500 text-white font-semibold text-lg py-4 rounded-xl shadow-sm transition hover:bg-orange-600 active:scale-[0.98]"
          >
            Start using Fletz
          </button>
        )}
        {!preset && (
          <p className="mt-6 text-center text-xs text-slate-400">
            You can change everything later in Settings.
          </p>
        )}
      </div>
    </div>
  );
}

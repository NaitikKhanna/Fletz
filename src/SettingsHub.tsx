import { useState } from "react";
import SettingsPage from "./SettingsPage";
import MyRatesPage from "./MyRatesPage";
import type { AppSettings } from "./appSettings";

// Settings screen with two parts: general settings and "My price rates" (used by the Calculator)
export default function SettingsHub({
  settings,
  onChange,
  onRatesSaved,
  initialPart = "general",
}: {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onRatesSaved: () => void;
    initialPart?: "general" | "region" | "rates";
}) {
   const [part, setPart] = useState<"general" | "region" | "rates">(initialPart);
  const chips: { id: "general" | "region" | "rates"; label: string }[] = [
    { id: "general", label: "General" },
    { id: "region", label: "Region" },
    { id: "rates", label: "My price rates" },
  ];
  return (
    <div>
      <div className="max-w-2xl mx-auto px-4 pt-4">
        <div className="flex gap-2">
          {chips.map((c) => (
            <button
              key={c.id}
              onClick={() => setPart(c.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium border transition active:scale-95 ${
                part === c.id
                  ? "bg-orange-500 border-orange-500 text-white"
                  : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      {part !== "rates" ? (
        <SettingsPage settings={settings} onChange={onChange} section={part} />
      ) : (
        <MyRatesPage onSaved={onRatesSaved} />
      )}
    </div>
  );
}
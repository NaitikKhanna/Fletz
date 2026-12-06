import { useRef, useState } from "react";
import { Settings, Sun, Moon, Building2, ImagePlus, Trash2, Check } from "lucide-react";
import { AppSettings, saveAppSettings } from "./appSettings";

type Props = {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
};

export default function SettingsPage({ settings, onChange }: Props) {
  const [justSaved, setJustSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function persist(next: AppSettings) {
    onChange(next);
    saveAppSettings(next);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1500);
  }

  function handleLogoFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        persist({ ...settings, logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 sm:p-6 space-y-5">
        {/* Appearance */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Sun className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Appearance</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => persist({ ...settings, theme: "light" })}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl border font-medium transition active:scale-[0.99] ${
                settings.theme === "light"
                  ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 text-orange-600"
                  : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Sun className="w-5 h-5" />
              Light
            </button>
            <button
              onClick={() => persist({ ...settings, theme: "dark" })}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl border font-medium transition active:scale-[0.99] ${
                settings.theme === "dark"
                  ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 text-orange-600"
                  : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Moon className="w-5 h-5" />
              Dark
            </button>
          </div>
        </div>

        {/* Company name */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="w-4 h-4 text-slate-400" />
            <label htmlFor="company-name" className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Company name
            </label>
          </div>
          <input
            id="company-name"
            type="text"
            value={settings.companyName}
            onChange={(e) => persist({ ...settings, companyName: e.target.value })}
            placeholder="e.g. Sharma Transport Co."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
          />
        </div>

        {/* Company logo */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ImagePlus className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Company logo</span>
          </div>
          <div className="flex items-center gap-3">
            {settings.logoDataUrl ? (
              <img
                src={settings.logoDataUrl}
                alt="Company logo"
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-600"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-400">
                <ImagePlus className="w-6 h-6" />
              </div>
            )}
            <div className="flex-1 flex flex-col gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-medium py-2.5 px-4 text-sm transition hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.99]"
              >
                <ImagePlus className="w-4 h-4" />
                {settings.logoDataUrl ? "Change logo" : "Upload logo"}
              </button>
              {settings.logoDataUrl && (
                <button
                  onClick={() => persist({ ...settings, logoDataUrl: null })}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 text-red-600 font-medium py-2 px-4 text-sm transition hover:bg-red-50 active:scale-[0.99]"
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              )}
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleLogoFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        {/* Saved indicator */}
        <div className="flex items-center justify-end h-6 text-sm text-green-600" aria-live="polite">
          {justSaved && (
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              Saved
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-2 text-slate-400 text-xs">
        <Settings className="w-3.5 h-3.5" />
        App settings are saved on this device only.
      </div>
    </main>
  );
}

import { useRef, useState } from "react";
import {
  Settings,
  Sun,
  Moon,
  Building2,
  ImagePlus,
  Trash2,
  Check,
  Globe,
  Coins,
  Ruler,
  Percent,
  Phone,
  Wallet,
  Palette,
  CalendarDays,
  Truck,
  Plus,
  X,
  Mail,
  MapPin,
  
} from "lucide-react";
import { AppSettings, saveAppSettings } from "./appSettings";
import { COUNTRY_PRESETS, CURRENCIES, CurrencyCode, presetFor } from "./region";
import { loadRates, saveRates } from "./rates";
import { AccountCard } from "./AccountUI";
type Props = {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  section: "general" | "region" | "rates";
};

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 px-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-slate-400">{icon}</span>
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{title}</span>
      </div>
      {children}
    </div>
  );
}

export default function SettingsPage({ settings, onChange, section }: Props) {
  const [justSaved, setJustSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [newTruck, setNewTruck] = useState("");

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

  const region = settings.region;

  // Picking a country sets currency, units, tax label, phone code, date format and trucks
  function setCountry(country: string) {
    const p = presetFor(country);
    if (!p) return;

    // 1. Update rates FIRST (so Calculator gets new trucks immediately)
    const current = loadRates();
    const trucks: Record<string, { ratePerKm: number; truckRent: number }> = {};
    for (const t of p.trucks) {
      trucks[t] = current.trucks[t] ?? { ratePerKm: 0, truckRent: 0 };
    }
    saveRates({
      ...current,
      truckTypes: p.trucks,
      trucks,
      taxPercent: p.taxPercent ?? current.taxPercent,
    });

    // 2. THEN update settings (this triggers the Calculator refresh)
    const next: AppSettings = {
      ...settings,
      region: {
        ...region,
        country,
        currency: p.currency,
        distanceUnit: p.distanceUnit,
        weightUnit: p.weightUnit,
        taxLabel: p.taxLabel,
        phoneCode: p.phoneCode,
        dateFormat: p.dateFormat,
        trucks: p.trucks,
      },
    };
    persist(next);
  }

  function setRegion(patch: Partial<AppSettings["region"]>) {
    persist({ ...settings, region: { ...region, ...patch } });
  }

  function syncTrucksToRates(nextTrucks: string[]) {
    const current = loadRates();
    const trucks: Record<string, { ratePerKm: number; truckRent: number }> = {};
    for (const t of nextTrucks) {
      trucks[t] = current.trucks[t] ?? { ratePerKm: 0, truckRent: 0 };
    }
    saveRates({
      ...current,
      truckTypes: nextTrucks,
      trucks,
    });
  }

  function addTruck(name: string) {
    const t = name.trim();
    if (!t) return;
    const next = [...new Set([...region.trucks, t])];
    syncTrucksToRates(next); // rates first
    setRegion({ trucks: next });
    setNewTruck("");
  }

  function removeTruck(name: string) {
    const next = region.trucks.filter((t) => t !== name);
    syncTrucksToRates(next); // rates first
    setRegion({ trucks: next });
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-40 sm:pb-32">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 sm:p-6 space-y-6">
        {section === "region" && (
          <>
            {/* Region */}
            <Section icon={<Globe className="w-4 h-4" />} title="Where do you operate?">
              <select
                className={input}
                value={region.country}
                onChange={(e) => setCountry(e.target.value)}
              >
                <option value="">Choose a country</option>
                {COUNTRY_PRESETS.map((p) => (
                  <option key={p.country} value={p.country}>
                    {p.country}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Picking a country sets currency, units, tax label, phone code and date format in one go.
              </p>
            </Section>

            {/* Currency */}
            <Section icon={<Coins className="w-4 h-4" />} title="Currency">
              <select
                className={input}
                value={region.currency}
                onChange={(e) => setRegion({ currency: e.target.value as CurrencyCode })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {c.code} — {c.label}
                  </option>
                ))}
              </select>
            </Section>

            {/* Units */}
            <Section icon={<Ruler className="w-4 h-4" />} title="Units">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Distance</label>
                  <select
                    className={input}
                    value={region.distanceUnit}
                    onChange={(e) => setRegion({ distanceUnit: e.target.value as "km" | "miles" })}
                  >
                    <option value="km">Kilometers (km)</option>
                    <option value="miles">Miles</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Weight</label>
                  <select
                    className={input}
                    value={region.weightUnit}
                    onChange={(e) => setRegion({ weightUnit: e.target.value as "kg" | "lb" })}
                  >
                    <option value="kg">Kilograms (kg)</option>
                    <option value="lb">Pounds (lb)</option>
                  </select>
                </div>
              </div>
            </Section>

            {/* Tax */}
            <Section icon={<Percent className="w-4 h-4" />} title="Tax label">
              <input
                type="text"
                className={input}
                value={region.taxLabel}
                onChange={(e) => setRegion({ taxLabel: e.target.value })}
                placeholder="GST, VAT or Sales tax"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Shown on quotes and invoices instead of "GST". Set the percentage in My price rates.
              </p>
            </Section>

            {/* Truck types */}
            <Section icon={<Truck className="w-4 h-4" />} title="Truck types">
              <div className="flex flex-wrap gap-2 mb-3">
                {region.trucks.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    {t}
                    <button
                      onClick={() => removeTruck(t)}
                      aria-label={`Remove ${t}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
                {region.trucks.length === 0 && (
                  <span className="text-sm text-slate-400">No truck types yet</span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  className={input}
                  value={newTruck}
                  onChange={(e) => setNewTruck(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTruck(newTruck);
                    }
                  }}
                  placeholder="Add a truck type"
                />
                <button
                  onClick={() => addTruck(newTruck)}
                  className="shrink-0 inline-flex items-center justify-center w-12 rounded-xl bg-orange-500 text-white hover:bg-orange-600 active:scale-[0.98]"
                  aria-label="Add truck type"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                These appear in the Calculator. Set each one's rates in My price rates.
              </p>
            </Section>

            {/* Phone code */}
            <Section icon={<Phone className="w-4 h-4" />} title="Phone code">
              <input
                type="text"
                className={input}
                value={region.phoneCode}
                onChange={(e) => setRegion({ phoneCode: e.target.value })}
                placeholder="+91, +971, +1…"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Filled in automatically when you add a phone number.
              </p>
            </Section>

            {/* Date format */}
            <Section icon={<CalendarDays className="w-4 h-4" />} title="Date format">
              <div className="flex gap-2">
                {(["dmy", "mdy"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setRegion({ dateFormat: f })}
                    className={`flex-1 py-3 rounded-xl border font-medium transition active:scale-[0.99] ${
                      region.dateFormat === f
                        ? "border-orange-500 bg-orange-50 dark:bg-orange-500/10 text-orange-600"
                        : "border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {f === "dmy" ? "9 Dec 2026" : "Dec 9, 2026"}
                  </button>
                ))}
              </div>
            </Section>
          </>
        )}
        {section === "general" && (
          <>
          <AccountCard />
            {/* Appearance */}
            <Section icon={<Sun className="w-4 h-4" />} title="Appearance">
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
            </Section>

            {/* Company name */}
            <Section icon={<Building2 className="w-4 h-4" />} title="Company name">
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) => persist({ ...settings, companyName: e.target.value })}
                placeholder="Enter your company name"
                className={input}
              />
            </Section>
            
            {/* Tax number */}
            <Section icon={<Percent className="w-4 h-4" />} title={`${settings.region.taxLabel || "GST"} number`}>
              <input
                type="text"
                value={settings.gstNumber}
                onChange={(e) => persist({ ...settings, gstNumber: e.target.value })}
                placeholder="Shown on your quotes"
                className={input}
              />
            </Section>
            
            {/* Phone */}
            <Section icon={<Phone className="w-4 h-4" />} title="Company phone">
              <input
                type="tel"
                inputMode="tel"
                value={settings.companyPhone}
                onChange={(e) => persist({ ...settings, companyPhone: e.target.value })}
                placeholder={`${region.phoneCode || "+91"} 98765 43210`}
                className={input}
              />
            </Section>

            {/* Email */}
            <Section icon={<Mail className="w-4 h-4" />} title="Company email">
              <input
                type="email"
                value={settings.companyEmail}
                onChange={(e) => persist({ ...settings, companyEmail: e.target.value })}
                placeholder="you@company.com"
                className={input}
              />
            </Section>

            {/* Address */}
            <Section icon={<MapPin className="w-4 h-4" />} title="Company address">
              <textarea
                rows={3}
                value={settings.companyAddress}
                onChange={(e) => persist({ ...settings, companyAddress: e.target.value })}
                placeholder="Street, city, state, postcode"
                className={input}
              />
            </Section>

            {/* Payment details */}
            <Section icon={<Wallet className="w-4 h-4" />} title="Payment details">
              <textarea
                rows={3}
                value={settings.paymentDetails}
                onChange={(e) => persist({ ...settings, paymentDetails: e.target.value })}
                placeholder="UPI ID, bank name, account number, IFSC"
                className={input}
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Shown on your quotes so customers know how to pay.
              </p>
            </Section>

            {/* Brand color */}
            <Section icon={<Palette className="w-4 h-4" />} title="Brand color">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={settings.brandColor || "#0f766e"}
                  onChange={(e) => persist({ ...settings, brandColor: e.target.value })}
                  className="h-12 w-16 cursor-pointer rounded-xl border border-slate-300 dark:border-slate-600 bg-transparent p-1"
                  aria-label="Brand color"
                />
                <span className="text-sm text-slate-500 dark:text-slate-400">{settings.brandColor}</span>
                <button
                  type="button"
                  onClick={() => persist({ ...settings, brandColor: "#0f766e" })}
                  className="ml-auto text-sm font-medium text-slate-500 underline underline-offset-2"
                >
                  Reset
                </button>
              </div>
            </Section>

            {/* Brand color */}
            <Section icon={<Palette className="w-4 h-4" />} title="Brand color">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={settings.brandColor}
                  onChange={(e) => persist({ ...settings, brandColor: e.target.value })}
                  className="h-11 w-16 cursor-pointer rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 p-1"
                />
                <span className="text-sm font-mono text-slate-500 dark:text-slate-400">
                  {settings.brandColor}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Used for accents on your PDF quote.
              </p>
            </Section>

            {/* Contact details (shown on the PDF quote) */}
            <Section icon={<Phone className="w-4 h-4" />} title="Contact details">
              <div className="space-y-3">
                <input
                  type="tel"
                  value={settings.companyPhone}
                  onChange={(e) => persist({ ...settings, companyPhone: e.target.value })}
                  placeholder="Phone number"
                  className={input}
                />
                <input
                  type="email"
                  value={settings.companyEmail}
                  onChange={(e) => persist({ ...settings, companyEmail: e.target.value })}
                  placeholder="Email address"
                  className={input}
                />
                <textarea
                  rows={2}
                  value={settings.companyAddress}
                  onChange={(e) => persist({ ...settings, companyAddress: e.target.value })}
                  placeholder="Business address"
                  className={input}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Shown at the top of your PDF quote.
              </p>
            </Section>

            {/* Payment details */}
            <Section icon={<Wallet className="w-4 h-4" />} title="Payment details">
              <textarea
                rows={3}
                value={settings.paymentDetails}
                onChange={(e) => persist({ ...settings, paymentDetails: e.target.value })}
                placeholder="Shown on your PDF quote. Example: Bank transfer to Acct 123456, IFBI CODE0000. UPI: you@bank"
                className={input}
              />
            </Section>

            {/* Quote validity */}
            <Section icon={<CalendarDays className="w-4 h-4" />} title="Quote valid for (days)">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={settings.validityDays || ""}
                onChange={(e) => persist({ ...settings, validityDays: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                placeholder="7"
                className={input}
              />
            </Section>

            {/* Terms and conditions */}
            <Section icon={<Building2 className="w-4 h-4" />} title="Terms & conditions">
              <textarea
                rows={5}
                value={settings.terms}
                onChange={(e) => persist({ ...settings, terms: e.target.value })}
                placeholder="Shown at the bottom of your PDF quote. Example: Payment within 7 days of delivery."
                className={input}
              />
            </Section>

            {/* Company logo */}
            <Section icon={<ImagePlus className="w-4 h-4" />} title="Company logo">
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
            </Section>
          </>
        )}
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
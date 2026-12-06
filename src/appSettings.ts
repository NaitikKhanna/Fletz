export type AppSettings = {
  theme: "light" | "dark";
  companyName: string;
  logoDataUrl: string | null;
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: "light",
  companyName: "",
  logoDataUrl: null,
};

const STORAGE_KEY = "fletz.appSettings";

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme === "dark" ? "dark" : "light",
      companyName: typeof parsed.companyName === "string" ? parsed.companyName : "",
      logoDataUrl: typeof parsed.logoDataUrl === "string" ? parsed.logoDataUrl : null,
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

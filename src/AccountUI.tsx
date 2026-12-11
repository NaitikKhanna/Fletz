import { useState, useSyncExternalStore } from "react";
import { Cloud, CloudOff, UserRound, X } from "lucide-react";
import { useAuth } from "./auth";
import { getSyncStatus, subscribeSync } from "./store";

const BANNER_KEY = "fletz.__bannerHidden";

export function GuestBanner() {
  const { enabled, user, openAuth } = useAuth();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(BANNER_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (!enabled || user || hidden) return null;
  return (
    <div className="bg-amber-50 dark:bg-amber-500/10 border-b border-amber-200 dark:border-amber-500/30">
      <div className="max-w-2xl sm:max-w-none mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-3 text-sm text-amber-800 dark:text-amber-200">
        <span className="flex-1">
          Your data is saved on this device only. Sign up to back it up and use it on any device.
        </span>
        <button
          onClick={openAuth}
          className="shrink-0 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 active:scale-95"
        >
          Sign up
        </button>
        <button
          onClick={() => {
            try {
              sessionStorage.setItem(BANNER_KEY, "1");
            } catch {
              // ignore
            }
            setHidden(true);
          }}
          aria-label="Dismiss"
          className="shrink-0 text-amber-700/70 dark:text-amber-200/70 hover:text-amber-900"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function AccountCard() {
  const { enabled, user, openAuth, signOut } = useAuth();
  const status = useSyncExternalStore(subscribeSync, getSyncStatus);
  if (!enabled) return null;

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
        <div className="flex items-center gap-2 mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
          <UserRound className="w-4 h-4 text-slate-400" />
          Account
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
          You're using Fletz as a guest. Your data is saved on this device only.
        </p>
        <button
          onClick={openAuth}
          className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 active:scale-[0.99]"
        >
          Sign up or log in
        </button>
      </div>
    );
  }

  const statusText =
    status === "saving"
      ? "Saving…"
      : status === "error"
        ? "Can't reach the server. Your changes are kept on this device and will be saved when you're back online."
        : "All changes are saved to your account.";

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
      <div className="flex items-center gap-2 mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
        <UserRound className="w-4 h-4 text-slate-400" />
        Account
      </div>
      <p className="text-sm text-slate-900 dark:text-slate-100 break-all">{user.email}</p>
      <p
        className={`mt-1.5 flex items-start gap-1.5 text-xs ${
          status === "error" ? "text-amber-600" : "text-slate-500 dark:text-slate-400"
        }`}
      >
        {status === "error" ? (
          <CloudOff className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        ) : (
          <Cloud className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        )}
        {statusText}
      </p>
      <button
        onClick={() => void signOut()}
        className="mt-3 w-full rounded-xl border border-slate-300 dark:border-slate-600 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.99]"
      >
        Sign out
      </button>
    </div>
  );
}
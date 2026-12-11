import { useState } from "react";
import { Mail, Lock } from "lucide-react";
import Logo from "./Logo";
import { supabase } from "./supabase";

const input =
  "w-full rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 pl-10 pr-3.5 py-3 text-base placeholder:text-slate-400 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

export default function AuthScreen({
  onSkip,
  onBack,
  notice,
}: {
  onSkip?: () => void;
  onBack?: () => void;
  notice?: string;
}) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setError("");
    setInfo("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (mode === "signup" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (err) setError(err.message);
        else if (!data.session) {
          setInfo("Check your email to confirm your account, then come back and log in.");
          setMode("login");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) setError(err.message);
      }
    } catch {
      setError("Something went wrong. Check your internet connection and try again.");
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <Logo size={56} />
          <h1 className="mt-3 text-2xl font-bold tracking-tight">Fletz</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Rates to quotes, instantly</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-5 space-y-4">
                  <h2 className="text-base font-semibold text-center">
            {mode === "signup" ? "Create your account" : "Log in to Fletz"}
          </h2>

          <form onSubmit={submit} className="space-y-3">
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                autoComplete="email"
                className={input}
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className={input}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {notice && <p className="text-sm text-amber-600">{notice}</p>}
            {error && <p className="text-sm text-red-600">{error}</p>}
            {info && <p className="text-sm text-green-600">{info}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-orange-500 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.99] disabled:opacity-60"
            >
              {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}
            </button>
          </form>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            or
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="text-center space-y-2">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {mode === "signup" ? "Already have an account?" : "New to Fletz?"}
            </p>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "signup" ? "login" : "signup");
                setError("");
                setInfo("");
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.99]"
            >
              {mode === "signup" ? "Log in" : "Create account"}
            </button>
          </div>
        </div>

        {onSkip && (
          <div className="mt-5 text-center">
            <button
              onClick={onSkip}
              className="text-base font-semibold text-slate-600 dark:text-slate-300 underline underline-offset-4 active:opacity-70"
            >
              Skip for now
            </button>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Your data is saved on this device only. Sign up to back it up and use it on any device.
            </p>
          </div>
        )}
        {onBack && (
          <div className="mt-5 text-center">
            <button
              onClick={onBack}
              className="text-base font-semibold text-slate-600 dark:text-slate-300 underline underline-offset-4 active:opacity-70"
            >
              Back to the app
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
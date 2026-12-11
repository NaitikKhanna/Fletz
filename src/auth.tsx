import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import {
  GUEST_KEY,
  OWNER_KEY,
  clearLocalData,
  flush,
  hasPendingChanges,
  localDataKeys,
  markAllDirty,
  pendingKeys,
  pullCloud,
  startSync,
  stopSync,
} from "./store";
import AuthScreen from "./AuthScreen";

type Phase = "loading" | "auth" | "hydrating" | "ready";

type AuthContextValue = {
  enabled: boolean;
  user: User | null;
  openAuth: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  enabled: false,
  user: null,
  openAuth: () => {},
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

function Splash({ text }: { text: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-sm">
      {text}
    </div>
  );
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(supabase ? "loading" : "ready");
  const [user, setUser] = useState<User | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [notice, setNotice] = useState("");
  const hydratedFor = useRef<string | null>(null);
  const busy = useRef(false);

  const hydrate = useCallback(async (session: Session) => {
    if (!supabase) return;
    const uid = session.user.id;
    if (hydratedFor.current === uid || busy.current) return;
    busy.current = true;
    setPhase("hydrating");
    setShowAuth(false);

    const owner = localStorage.getItem(OWNER_KEY);
    const sameOwner = owner === uid;
    try {
      if (owner && !sameOwner) clearLocalData();

      startSync(uid);
      if (sameOwner) await flush();

      const cloud = await pullCloud(uid);
      const cloudKeys = Object.keys(cloud);
      const local = localDataKeys();

      if (cloudKeys.length === 0) {
        if (local.length > 0) {
          markAllDirty();
          await flush();
        }
      } else {
        if (!sameOwner && local.length > 0) {
          const useAccount = window.confirm(
            "Your account already has saved data.\n\nOK = use your account data on this device (data made as a guest on this device will be replaced).\nCancel = stay a guest and keep this device's data."
          );
          if (!useAccount) {
            stopSync();
            await supabase.auth.signOut();
            localStorage.setItem(GUEST_KEY, "1");
            hydratedFor.current = null;
            setUser(null);
            setPhase("ready");
            return;
          }
        }
        const unsent = new Set(pendingKeys());
        for (const k of cloudKeys) {
          if (!unsent.has(k)) localStorage.setItem(k, cloud[k]);
        }
        for (const k of local) {
          if (!(k in cloud) && !unsent.has(k)) localStorage.removeItem(k);
        }
      }

      localStorage.setItem(OWNER_KEY, uid);
      localStorage.removeItem(GUEST_KEY);
      hydratedFor.current = uid;
      setUser(session.user);
      setPhase("ready");
    } catch {
      if (sameOwner) {
        hydratedFor.current = uid;
        setUser(session.user);
        setPhase("ready");
      } else {
        stopSync();
        await supabase.auth.signOut();
        setUser(null);
        setNotice("Couldn't load your data. Check your internet connection and try again.");
        setPhase("auth");
      }
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      if (data.session) void hydrate(data.session);
      else setPhase(localStorage.getItem(GUEST_KEY) ? "ready" : "auth");
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        setTimeout(() => void hydrate(session), 0);
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [hydrate]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    if (!window.confirm("Sign out? Your data stays in your account and will come back when you log in.")) {
      return;
    }
    if (hasPendingChanges()) await flush();
    if (
      hasPendingChanges() &&
      !window.confirm(
        "Some recent changes haven't been saved to your account yet (you may be offline). Sign out anyway? Those changes will be lost."
      )
    ) {
      return;
    }
    stopSync();
    await supabase.auth.signOut();
    clearLocalData();
    hydratedFor.current = null;
    setUser(null);
    setShowAuth(false);
    setPhase("auth");
  }, []);

  if (!supabase) return <>{children}</>;

  if (phase === "loading") return <Splash text="Loading…" />;
  if (phase === "hydrating") return <Splash text="Loading your data…" />;
  if (phase === "auth") {
    return (
      <AuthScreen
        notice={notice}
        onSkip={() => {
          localStorage.setItem(GUEST_KEY, "1");
          setNotice("");
          setPhase("ready");
        }}
      />
    );
  }

  return (
    <AuthContext.Provider
      value={{ enabled: true, user, openAuth: () => setShowAuth(true), signOut }}
    >
      {children}
      {showAuth && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <AuthScreen onBack={() => setShowAuth(false)} />
        </div>
      )}
    </AuthContext.Provider>
  );
}
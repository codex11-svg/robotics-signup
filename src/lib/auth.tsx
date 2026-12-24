import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./supabase";

interface AuthState {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  isScanner: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null,
  user: null,
  isAdmin: false,
  isScanner: false,
  loading: false,
  signIn: async () => ({ ok: false, error: "Supabase is not configured." }),
  signOut: async () => {},
});

async function fetchRoles(): Promise<{ isAdmin: boolean; isScanner: boolean }> {
  if (!supabase) return { isAdmin: false, isScanner: false };
  const [adminRes, scannerRes] = await Promise.all([
    supabase.rpc("am_i_admin"),
    supabase.rpc("am_i_scanner"),
  ]);
  return {
    isAdmin: !adminRes.error && adminRes.data === true,
    isScanner: !scannerRes.error && scannerRes.data === true,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isScanner, setIsScanner] = useState(false);
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured);
  const [rolesReady, setRolesReady] = useState(!isSupabaseConfigured);

  /* Load initial session and subscribe WITHOUT calling async RPCs inside onAuthStateChange */
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        setSessionReady(true);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setSessionReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  /* Resolve roles whenever the signed-in user changes */
  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!supabase) return;
    if (!sessionReady) return;
    let active = true;

    if (!userId) {
      setIsAdmin(false);
      setIsScanner(false);
      setRolesReady(true);
      return;
    }

    setRolesReady(false);
    fetchRoles()
      .then((roles) => {
        if (!active) return;
        setIsAdmin(roles.isAdmin);
        setIsScanner(roles.isScanner);
        setRolesReady(true);
      })
      .catch(() => {
        if (!active) return;
        setIsAdmin(false);
        setIsScanner(false);
        setRolesReady(true);
      });

    return () => {
      active = false;
    };
  }, [userId, sessionReady]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { ok: false, error: "Supabase is not configured." };
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return { ok: false, error: "Invalid email or password." };
    }
    const roles = await fetchRoles();
    if (!roles.isAdmin && !roles.isScanner) {
      await supabase.auth.signOut();
      return { ok: false, error: "This account does not have organizer or scanner access." };
    }
    setSession(data.session);
    setIsAdmin(roles.isAdmin);
    setIsScanner(roles.isScanner);
    setRolesReady(true);
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
    setIsScanner(false);
  }, []);

  const loading = isSupabaseConfigured && (!sessionReady || !rolesReady);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAdmin,
        isScanner,
        loading,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

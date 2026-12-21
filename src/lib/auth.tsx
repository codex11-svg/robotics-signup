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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isScanner, setIsScanner] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const checkAdmin = useCallback(async () => {
    if (!supabase) return false;
    const { data, error } = await supabase.rpc("am_i_admin");
    return !error && data === true;
  }, []);

  const checkScanner = useCallback(async () => {
    if (!supabase) return false;
    const { data, error } = await supabase.rpc("am_i_scanner");
    return !error && data === true;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      const s = data.session;
      setIsAdmin(s ? await checkAdmin() : false);
      setIsScanner(s ? await checkScanner() : false);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, s) => {
      setSession(s);
      const admin = s ? await checkAdmin() : false;
      const scanner = s ? await checkScanner() : false;
      setIsAdmin(admin);
      setIsScanner(scanner);
    });
    return () => listener.subscription.unsubscribe();
  }, [checkAdmin, checkScanner]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return { ok: false, error: "Supabase is not configured." };
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        return { ok: false, error: "Invalid email or password." };
      }
      const admin = await checkAdmin();
      const scanner = await checkScanner();
      if (!admin && !scanner) {
        await supabase.auth.signOut();
        return { ok: false, error: "This account does not have organizer or scanner access." };
      }
      setIsAdmin(admin);
      setIsScanner(scanner);
      return { ok: true };
    },
    [checkAdmin, checkScanner]
  );

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setIsAdmin(false);
    setIsScanner(false);
  }, []);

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

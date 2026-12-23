import { useState } from "react";
import { AlertCircle, Lock, Mail, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";

export default function AdminLogin({
  onClose,
  onSuccess,
  localMode = false,
}: {
  onClose: () => void;
  onSuccess?: () => void;
  localMode?: boolean;
}) {
  const { signIn, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    if (localMode) {
      const pin = import.meta.env.VITE_LOCAL_ADMIN_PIN;
      if (!pin) {
        setBusy(false);
        setError("Local organizer PIN is not configured. Set VITE_LOCAL_ADMIN_PIN and reload.");
        return;
      }
      if (password !== pin) {
        setBusy(false);
        setError("Incorrect organizer PIN.");
        return;
      }
      setBusy(false);
      onSuccess?.();
      return;
    }
    const res = await signIn(email.trim(), password);
    setBusy(false);
    if (!res.ok) setError(res.error ?? "Login failed.");
    else onSuccess?.();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-obsidian/85 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md animate-pop rounded-t-3xl border border-white/12 bg-ink p-6 sm:rounded-3xl sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-400 transition hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <h2 className="font-display text-xl font-bold text-white">Admin Login</h2>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          Organizer access only — manage teams and registrations.
        </p>

        {localMode ? (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                <Lock className="h-3.5 w-3.5 text-accent" />
                Organizer PIN
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter organizer PIN"
                autoComplete="current-password"
                className="w-full rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3.5 text-[15px] text-white placeholder:text-slate-600 transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </label>
            {error && (
              <p className="flex items-start gap-2 text-sm text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-6 py-4 text-[15px] font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-70"
            >
              <ShieldCheck className="h-4.5 w-4.5" />
              {busy || loading ? "Verifying…" : "Unlock Local Organizer"}
            </button>
            <p className="text-center text-xs text-slate-500">
              Local demo gate. Set VITE_LOCAL_ADMIN_PIN to configure this device.
            </p>
          </form>
        ) : isSupabaseConfigured ? (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                <Mail className="h-3.5 w-3.5 text-accent" />
                Admin Email
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@aiktc.ac.in"
                autoComplete="username"
                className="w-full rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3.5 text-[15px] text-white placeholder:text-slate-600 transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </label>
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                <Lock className="h-3.5 w-3.5 text-accent" />
                Password
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3.5 text-[15px] text-white placeholder:text-slate-600 transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </label>

            {error && (
              <p className="flex items-start gap-2 text-sm text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-6 py-4 text-[15px] font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-70"
            >
              <ShieldCheck className="h-4.5 w-4.5" />
              {busy ? "Verifying…" : "Sign In as Admin"}
            </button>
            <p className="text-center text-xs text-slate-500">
              Secured by Supabase Auth + Row Level Security.
            </p>
          </form>
        ) : (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand/40 bg-brand/10 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            <p className="text-sm leading-relaxed text-slate-200">
              Backend not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then reload.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

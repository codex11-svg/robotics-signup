import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Barcode, Lock, Mail, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";

export default function AdminLogin({
  onClose,
  onSuccess,
  localMode = false,
  mode = "admin",
}: {
  onClose: () => void;
  onSuccess?: () => void;
  localMode?: boolean;
  mode?: "admin" | "scanner";
}) {
  const { signIn, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isScannerMode = mode === "scanner";
  const Icon = isScannerMode ? Barcode : ShieldCheck;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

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

  const inputCls = (err?: string) =>
    "w-full rounded-xl border-2 bg-paper px-4 py-3.5 text-[15px] text-ink placeholder:text-ink/40 transition focus:outline-none focus:ring-2 " +
    (err
      ? "border-red-600/70 focus:border-red-600 focus:ring-red-600/20"
      : "border-ink focus:border-leaf focus:ring-leaf/15");

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-login-title"
    >
      <div className="absolute inset-0 bg-ink/80" onClick={onClose} />
      <div className="relative w-full max-w-md animate-pop rounded-t-[1.75rem] border-2 border-ink bg-cream p-6 shadow-[8px_8px_0_#050811] sm:rounded-[1.75rem] sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login dialog"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-paper text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
        >
          <X className="h-5 w-5" strokeWidth={2.5} />
        </button>

        <div className="flex items-center gap-2.5 pr-12">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]">
            <Icon className="h-5 w-5" />
          </span>
          <h2 id="auth-login-title" className="font-display text-2xl font-black text-ink">
            {isScannerMode ? "Scanner Login" : "Admin Login"}
          </h2>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-ink/75">
          {isScannerMode
            ? "Volunteer check-in access — scan QR codes and mark attendance."
            : "Organizer access only — manage teams, payments, and approvals."}
        </p>

        {localMode ? (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/70">
                <Lock className="h-3.5 w-3.5 text-leaf" />
                Organizer PIN
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter organizer PIN"
                autoComplete="current-password"
                className={inputCls()}
              />
            </label>
            {error && (
              <p className="flex items-start gap-2 rounded-xl border-2 border-[#FCA5A5]/60 bg-[#7F1D1D]/40 p-3 text-sm font-semibold text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || loading}
              className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-6 py-4 text-[15px] font-extrabold text-white shadow-[5px_5px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft hover:shadow-[7px_7px_0_#050811] disabled:cursor-wait disabled:opacity-70"
            >
              <Icon className="h-4.5 w-4.5" />
              {busy || loading
                ? "Verifying…"
                : isScannerMode
                  ? "Unlock Local Scanner"
                  : "Unlock Local Organizer"}
            </button>
            <p className="text-center text-xs font-medium text-ink/60">
              Local demo gate. Set <code className="font-mono font-bold">VITE_LOCAL_ADMIN_PIN</code> to configure this device.
            </p>
          </form>
        ) : isSupabaseConfigured ? (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/70">
                <Mail className="h-3.5 w-3.5 text-leaf" />
                {isScannerMode ? "Scanner Email" : "Admin Email"}
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@aiktc.ac.in"
                autoComplete="username"
                className={inputCls()}
              />
            </label>
            <label className="block">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/70">
                <Lock className="h-3.5 w-3.5 text-leaf" />
                Password
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className={inputCls()}
              />
            </label>

            {error && (
              <p className="flex items-start gap-2 rounded-xl border-2 border-[#FCA5A5]/60 bg-[#7F1D1D]/40 p-3 text-sm font-semibold text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || loading}
              className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-6 py-4 text-[15px] font-extrabold text-white shadow-[5px_5px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft hover:shadow-[7px_7px_0_#050811] disabled:cursor-wait disabled:opacity-70"
            >
              <Icon className="h-4.5 w-4.5" />
              {busy
                ? "Verifying…"
                : isScannerMode
                  ? "Sign In to Scanner"
                  : "Sign In as Admin"}
            </button>
            <p className="text-center text-xs font-medium text-ink/60">
              Secured by Supabase Auth + Row Level Security.
            </p>
          </form>
        ) : (
          <div className="mt-6 flex items-start gap-3 rounded-[1.75rem] border-2 border-ink bg-sun/25 p-4 shadow-[3px_3px_0_#050811]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
            <p className="text-sm leading-relaxed text-ink/80">
              Backend not configured. Set <code className="font-mono font-bold">VITE_SUPABASE_URL</code> and{" "}
              <code className="font-mono font-bold">VITE_SUPABASE_ANON_KEY</code>, then reload.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}

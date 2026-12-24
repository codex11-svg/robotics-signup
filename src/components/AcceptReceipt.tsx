import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Smartphone, User, X } from "lucide-react";
import {
  applyReceiptToPass,
  verifyReceipt,
  type ReceiptPayload,
  type RegistryEntry,
} from "../lib/teamJoin";
import { notifyPassChanged, useLocalStorage } from "../hooks";
import { addMemberToTeam, type TeamPass } from "../lib/db";

export default function AcceptReceipt({
  receipt,
  onClose,
}: {
  receipt: ReceiptPayload;
  onClose: () => void;
}) {
  const [pass, setPass] = useLocalStorage<TeamPass | null>("eyw-team-pass", null);
  const [registry, setRegistry] = useLocalStorage<RegistryEntry[]>("eyw-registrations", []);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const check = useMemo(
    () => (pass ? verifyReceipt(receipt, pass, registry) : null),
    [pass, receipt, registry]
  );

  const confirm = async () => {
    if (!pass || busy) return;
    setSaveError(null);
    const res = applyReceiptToPass(pass, receipt, registry);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setBusy(true);
    const saved = await addMemberToTeam(pass.id, {
      name: receipt.m.name,
      email: receipt.m.email,
      phone: receipt.m.phone,
    });
    if (!saved.ok) {
      setBusy(false);
      setSaveError(saved.error ?? "Could not add this teammate. Please try again.");
      return;
    }
    setPass(res.pass);
    setRegistry((prev) => [...prev, res.entry]);
    notifyPassChanged();
    setDone(true);
    window.setTimeout(onClose, 1800);
  };

  const m = receipt.m;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accept-receipt-title"
    >
      <div className="absolute inset-0 bg-obsidian/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-3xl border border-white/12 bg-ink p-6 sm:rounded-3xl sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close join request"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-400 transition hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="flex items-center gap-2.5">
          <User className="h-5 w-5 text-accent" />
          <h2 id="accept-receipt-title" className="font-display text-xl font-bold text-white">
            Join Request
          </h2>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          A friend claimed a seat on team{" "}
          <span className="font-bold text-white">“{receipt.tn}”</span>. Review their details
          and confirm to add them.
        </p>

        {done ? (
          <div className="mt-8 flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 ring-1 ring-accent/40">
              <Check className="h-7 w-7 text-accent" strokeWidth={3} />
            </span>
            <p className="mt-4 font-display text-xl font-bold text-white">
              {m.name} added to your team!
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              Your team pass is updated. See you at the lab.
            </p>
          </div>
        ) : !pass ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-brand/40 bg-brand/10 p-4">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            <p className="text-sm leading-relaxed text-slate-200">
              <span className="font-bold text-white">This request belongs to another device.</span>
              <br />
              If you&apos;re the team leader, open this receipt link on the same device where
              you registered your team.
            </p>
          </div>
        ) : check && !check.ok ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-400/40 bg-red-400/10 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
            <p className="text-sm leading-relaxed text-slate-200">{check.error}</p>
          </div>
        ) : (
          <>
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <p className="micro-label text-slate-500">Teammate details</p>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Name</dt>
                  <dd className="font-semibold text-white">{m.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="break-all text-right text-slate-200">{m.email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="font-mono text-slate-200">{m.phone}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">College</dt>
                  <dd className="text-right text-slate-200">{m.college}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Dept / Year</dt>
                  <dd className="text-slate-200">{m.dept}</dd>
                </div>
              </dl>
              <p className="mt-4 border-t border-white/8 pt-3 text-xs text-slate-500">
                Team will go from {pass.size} to {pass.size + 1} of 4 members.
              </p>
            </div>

            {saveError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-400/10 p-3.5 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => void confirm()}
                disabled={busy}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 py-3.5 text-sm font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-70"
              >
                <Check className="h-4.5 w-4.5" strokeWidth={3} />
                {busy ? "Adding…" : "Add to Team"}
              </button>
              <button
                onClick={onClose}
                className="rounded-full border border-white/15 px-5 py-3.5 text-sm font-bold text-white transition hover:border-white/30"
              >
                Decline
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

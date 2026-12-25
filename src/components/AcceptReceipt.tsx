import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Check, Smartphone, User, X } from "lucide-react";
import {
  applyReceiptToPass,
  verifyReceipt,
  type ReceiptPayload,
  type RegistryEntry,
} from "../lib/teamJoin";
import { notifyPassChanged, useLocalStorage } from "../hooks";
import { addMemberToTeam, fetchTeam, type TeamPass } from "../lib/db";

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
    const fresh = await fetchTeam(pass.id);
    setPass(
      fresh
        ? { ...fresh, invite: fresh.size >= 4 ? undefined : pass.invite }
        : res.pass
    );
    setRegistry((prev) => [...prev, res.entry]);
    notifyPassChanged();
    setDone(true);
    window.setTimeout(onClose, 1800);
  };

  const m = receipt.m;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accept-receipt-title"
    >
      <div className="absolute inset-0 bg-ink/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-[1.75rem] border-2 border-ink bg-cream p-6 sm:rounded-[1.75rem] sm:p-8 shadow-[8px_8px_0_#0c2b1b]">
        <button
          onClick={onClose}
          aria-label="Close join request"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink/30 text-ink/60 transition hover:border-ink hover:text-ink hover:bg-ink/5"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <User className="h-5 w-5 text-leaf" />
          <h2 id="accept-receipt-title" className="font-display text-xl font-black text-ink">
            Join Request
          </h2>
        </div>
        <p className="mt-2 text-sm text-ink/70">
          A friend claimed a seat on team{" "}
          <span className="font-extrabold text-ink">“{receipt.tn}”</span>. Review their details
          and confirm to add them.
        </p>

        {done ? (
          <div className="mt-8 flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-leaf/15 ring-1 ring-leaf/40">
              <Check className="h-7 w-7 text-leaf" strokeWidth={3} />
            </span>
            <p className="mt-4 font-display text-xl font-black text-ink">
              {m.name} added to your team!
            </p>
            <p className="mt-1.5 text-sm text-ink/70">
              Your team pass is updated. See you at the lab.
            </p>
          </div>
        ) : !pass ? (
          <div className="mt-6 flex items-start gap-3 rounded-[1.75rem] border-2 border-pink bg-pink/10 p-4 shadow-[3px_3px_0_#0c2b1b]">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-pink" />
            <p className="text-sm leading-relaxed text-ink/70">
              <span className="font-extrabold text-ink">This request belongs to another device.</span>
              <br />
              If you&apos;re the team leader, open this receipt link on the same device where
              you registered your team — or open your Team Pass and use Add Directly.
            </p>
          </div>
        ) : check && !check.ok ? (
          <div className="mt-6 flex items-start gap-3 rounded-[1.75rem] border-2 border-red-600 bg-red-600/10 p-4 shadow-[3px_3px_0_#0c2b1b]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="text-sm leading-relaxed text-ink/70">{check.error}</p>
          </div>
        ) : (
          <>
            <div className="mt-6 rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#0c2b1b]">
              <p className="micro-label text-ink/50">Teammate details</p>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Name</dt>
                  <dd className="font-extrabold text-ink">{m.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Email</dt>
                  <dd className="break-all text-right font-extrabold text-ink">{m.email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Phone</dt>
                  <dd className="font-mono font-bold text-ink">{m.phone}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">College</dt>
                  <dd className="text-right font-extrabold text-ink">{m.college}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Dept / Year</dt>
                  <dd className="font-extrabold text-ink">{m.dept}</dd>
                </div>
              </dl>
              <p className="mt-4 border-t-2 border-t-ink pt-3 text-xs text-ink/50">
                Team will go from {pass.size} to {pass.size + 1} of 4 members.
              </p>
            </div>

            {saveError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-[1.75rem] border-2 border-red-600 bg-red-600/10 p-3.5 text-sm text-red-600 shadow-[3px_3px_0_#0c2b1b]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => void confirm()}
                disabled={busy}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-pink border-2 border-ink px-4 py-3.5 text-sm font-extrabold text-ink shadow-[5px_5px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#0c2b1b] disabled:cursor-wait disabled:opacity-70"
              >
                <Check className="h-4.5 w-4.5 " strokeWidth={3} />
                {busy ? "Adding…" : "Add to Team"}
              </button>
              <button
                onClick={onClose}
                className="rounded-full border-2 border-ink bg-cream px-5 py-3.5 text-sm font-extrabold text-ink shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#0c2b1b] hover:bg-leaf/10 hover:border-leaf"
              >
                Decline
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

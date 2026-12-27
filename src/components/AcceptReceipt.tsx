import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Check, Clock, Smartphone, User, UserPlus, X } from "lucide-react";
import { MAX_TEAM_SIZE } from "../data/workshop";
import {
  applyReceiptToPass,
  verifyReceipt,
  type ReceiptPayload,
  type RegistryEntry,
} from "../lib/teamJoin";
import { notifyPassChanged, useLocalStorage } from "../hooks";
import { addMemberToTeam, fetchTeam, type TeamPass } from "../lib/db";

const normEmail = (v: string) => v.trim().toLowerCase();
const digitsOnly = (v: string) => v.replace(/\D/g, "");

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

  /* If the leader opened a receipt on the exact same team whose 2h invite
   * expired or was regenerated/cleared locally, still allow them to confirm
   * the teammate as long as the team has open seats and no duplicates exist. */
  const canLeaderOverride = useMemo(() => {
    if (!pass || (check && check.ok)) return false;
    if (receipt.tid !== pass.id) return false;
    if (pass.size >= MAX_TEAM_SIZE) return false;
    const em = normEmail(receipt.m.email);
    const ph = digitsOnly(receipt.m.phone);
    if (
      normEmail(pass.leader.email) === em ||
      digitsOnly(pass.leader.phone) === ph ||
      pass.members.some((m) => normEmail(m.email) === em || digitsOnly(m.phone) === ph)
    ) {
      return false;
    }
    return true;
  }, [pass, check, receipt]);

  const confirm = async (override = false) => {
    if (!pass || busy) return;
    setSaveError(null);

    let fallbackPass: TeamPass | null = null;
    let newEntry: RegistryEntry | null = null;

    if (!override) {
      const res = applyReceiptToPass(pass, receipt, registry);
      if (!res.ok) {
        setSaveError(res.error);
        return;
      }
      fallbackPass = res.pass;
      newEntry = res.entry;
    } else {
      const newSize = pass.size + 1;
      fallbackPass = {
        ...pass,
        size: newSize,
        members: [
          ...pass.members,
          { name: receipt.m.name, email: receipt.m.email, phone: receipt.m.phone },
        ],
        invite: newSize >= MAX_TEAM_SIZE ? undefined : pass.invite,
      };
      newEntry = {
        id: pass.id,
        email: normEmail(receipt.m.email),
        phone: digitsOnly(receipt.m.phone),
        teamName: normEmail(pass.teamName),
      };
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
        ? { ...fresh, invite: fresh.size >= MAX_TEAM_SIZE ? undefined : pass.invite }
        : fallbackPass
    );
    if (newEntry) {
      setRegistry((prev) => [...prev, newEntry as RegistryEntry]);
    }
    notifyPassChanged();
    setDone(true);
    window.setTimeout(onClose, 1800);
  };

  const m = receipt.m;
  const hardBlock = !!check && !check.ok && !canLeaderOverride;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accept-receipt-title"
    >
      <div className="absolute inset-0 bg-[#050811]/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92dvh] w-full max-w-lg animate-pop flex-scroll-safe safe-bottom overflow-y-auto rounded-t-[1.75rem] border-2 border-ink bg-cream p-6 text-ink shadow-[8px_8px_0_#050811] sm:rounded-[1.75rem] sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close join request"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/25 bg-paper text-ink/70 transition hover:border-ink hover:bg-pink hover:text-[#0B1020]"
        >
          <X className="h-4 w-4" strokeWidth={2.5} />
        </button>

        <div className="flex items-center gap-2.5 pr-10">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-leaf/15 text-leaf">
            <User className="h-4.5 w-4.5" />
          </span>
          <h2 id="accept-receipt-title" className="font-display text-xl font-black text-ink">
            Join Request
          </h2>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-ink/75">
          A friend claimed a seat on team{" "}
          <span className="font-extrabold text-ink">“{receipt.tn}”</span>. Review their details
          and confirm to add them.
        </p>

        {done ? (
          <div className="mt-8 flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink bg-leaf text-[#0B1020] shadow-[3px_3px_0_#050811]">
              <Check className="h-7 w-7" strokeWidth={3} />
            </span>
            <p className="mt-4 font-display text-xl font-black text-ink">
              {m.name} added to your team!
            </p>
            <p className="mt-1.5 text-sm text-ink/70">
              Your team pass is updated. See you at the lab.
            </p>
          </div>
        ) : !pass ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border-2 border-ink bg-sun/25 p-4 shadow-[3px_3px_0_#050811]">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
            <p className="text-sm leading-relaxed text-ink/80">
              <span className="font-extrabold text-ink">This request belongs to another device.</span>
              <br />
              Open this receipt link on the same device where you registered your team — or
              open your Team Pass, find your team with its Registration ID, and use{" "}
              <span className="font-bold text-ink">Add Directly</span>.
            </p>
          </div>
        ) : hardBlock ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border-2 border-red-600 bg-red-50 p-4 shadow-[3px_3px_0_#050811]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="text-sm font-semibold leading-relaxed text-red-800">{check?.error}</p>
          </div>
        ) : (
          <>
            {canLeaderOverride && check && !check.ok && (
              <div className="mt-5 flex items-start gap-2.5 rounded-2xl border-2 border-ink bg-sun/25 p-3.5 text-xs font-semibold leading-relaxed text-ink/85 shadow-[3px_3px_0_#050811]">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                <span>
                  The original 2-hour invite link is no longer active ({check.error.toLowerCase()}),
                  but you&apos;re verified as this team&apos;s leader. You can still approve and
                  add this teammate directly below.
                </span>
              </div>
            )}

            <div className="mt-6 rounded-2xl border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_#050811]">
              <p className="micro-label text-ink/60">Teammate details</p>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/65">Name</dt>
                  <dd className="font-extrabold text-ink">{m.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/65">Email</dt>
                  <dd className="break-all text-right font-extrabold text-ink">{m.email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/65">Phone</dt>
                  <dd className="font-mono font-bold text-ink">{m.phone}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/65">College</dt>
                  <dd className="text-right font-extrabold text-ink">{m.college}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/65">Dept / Year</dt>
                  <dd className="font-extrabold text-ink">{m.dept}</dd>
                </div>
              </dl>
              <p className="mt-4 border-t-2 border-ink/20 pt-3 text-xs font-semibold text-ink/65">
                Team will go from {pass.size} to {pass.size + 1} of {MAX_TEAM_SIZE} members.
              </p>
            </div>

            {saveError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border-2 border-red-600 bg-red-50 p-3.5 text-sm font-semibold text-red-800 shadow-[3px_3px_0_#050811]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => void confirm(canLeaderOverride)}
                disabled={busy}
                className="flex flex-1 items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-4 py-3.5 text-sm font-extrabold text-white shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft hover:shadow-[6px_6px_0_#050811] disabled:cursor-wait disabled:opacity-70"
              >
                {canLeaderOverride ? (
                  <UserPlus className="h-4.5 w-4.5" strokeWidth={2.5} />
                ) : (
                  <Check className="h-4.5 w-4.5" strokeWidth={3} />
                )}
                {busy
                  ? "Adding…"
                  : canLeaderOverride
                    ? "Approve & Add Directly"
                    : "Add to Team"}
              </button>
              <button
                onClick={onClose}
                className="rounded-full border-2 border-ink bg-paper px-5 py-3.5 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-leaf/10 hover:border-leaf"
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

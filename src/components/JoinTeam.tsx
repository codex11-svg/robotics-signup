import { useEffect, useState, type ReactNode } from "react";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Ticket,
  User,
  Users,
  X,
} from "lucide-react";
import {
  buildReceiptLink,
  isExpired,
  timeLeft,
  type InvitePayload,
  type JoinedTeam,
  type MemberDetails,
} from "../lib/teamJoin";
import { checkDuplicate } from "../lib/db";
import { notifyJoinedChanged, useLocalStorage } from "../hooks";
import { cn } from "../utils/cn";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, "");

const inputCls = (err?: string) =>
  cn(
    "w-full rounded-xl border-2 border-ink/20 bg-cream px-4 py-3.5 text-[15px] text-ink placeholder:text-ink/40 transition focus:outline-none focus:ring-2",
    err
      ? "border-red-600/70 focus:border-red-600 focus:ring-red-600/20"
      : "border-ink focus:border-leaf focus:ring-leaf/15"
  );

function Field({
  label,
  icon: Icon,
  error,
  children,
}: {
  label: string;
  icon: React.ElementType;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/50">
        <Icon className="h-3.5 w-3.5 fill-leaf" />
        {label}
      </span>
      {children}
      {error && <span className="mt-1.5 block text-xs font-extrabold text-red-600">{error}</span>}
    </label>
  );
}

export default function JoinTeam({
  invite,
  onClose,
}: {
  invite: InvitePayload;
  onClose: () => void;
}) {
  const [joined, setJoined] = useLocalStorage<JoinedTeam | null>("eyw-joined-team", null);
  const [existingPass] = useLocalStorage<{ id: string } | null>("eyw-team-pass", null);

  const [code, setCode] = useState(invite.code);
  const [form, setForm] = useState<MemberDetails>({
    name: "",
    email: "",
    phone: "",
    college: "",
    dept: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [receiptLink, setReceiptLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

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

  const expired = isExpired(invite.exp);
  const alreadyJoined = joined?.tid === invite.tid;
  const joinedOther = !!joined && joined.tid !== invite.tid;

  const set = (k: keyof MemberDetails, v: string) => {
    setForm((p) => ({ ...p, [k]: k === "phone" ? digits(v).slice(0, 10) : v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (code.trim().toUpperCase() !== invite.code)
      e.code = "That invite code doesn't match this link.";
    if (form.name.trim().length < 3) e.name = "Your full name is required.";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Enter a valid email address.";
    if (!/^\d{10}$/.test(digits(form.phone))) e.phone = "Enter a 10-digit phone number.";
    if (form.college.trim().length < 2) e.college = "College / institution is required.";
    if (form.dept.trim().length < 2) e.dept = "Department / year is required.";
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }

    setBusy(true);
    const dup = await checkDuplicate(form.email, form.phone, "");
    if (dup.error) {
      setBusy(false);
      setErrors({ email: dup.error });
      return;
    }
    if (dup.duplicate) {
      setBusy(false);
      setErrors({ email: "This email or phone already has a registration." });
      return;
    }

    const member: MemberDetails = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: digits(form.phone),
      college: form.college.trim(),
      dept: form.dept.trim(),
    };
    const link = await buildReceiptLink(invite, member);
    setJoined({
      tid: invite.tid,
      teamName: invite.tn,
      member,
      status: "pending",
      receiptLink: link,
      joinedAt: new Date().toISOString(),
    });
    notifyJoinedChanged();
    setReceiptLink(link);
    setBusy(false);
  };

  const sendReceipt = () => {
    if (!receiptLink) return;
    const msg = [
      `Hi! I just claimed a seat on team "${invite.tn}" for Engineer Mode 2.0 by Elite Club • Electronics & Computer Science Engineering • Anjuman Islam Kalsekar Technical Campus.`,
      ``,
      `Please confirm my seat by opening this join receipt on your device:`,
      receiptLink,
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  const copyLink = async () => {
    if (!receiptLink) return;
    try {
      await navigator.clipboard.writeText(receiptLink);
    } catch {
      /* clipboard unavailable */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const viewPass = () => {
    onClose();
    window.setTimeout(
      () => document.getElementById("team-pass")?.scrollIntoView({ behavior: "smooth" }),
      120
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-team-title"
    >
      <div className="absolute inset-0 bg-ink/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-[1.75rem] border-2 border-ink bg-cream p-6 sm:rounded-[1.75rem] sm:p-8 shadow-[8px_8px_0_#0c2b1b]">
        <button
          onClick={onClose}
          aria-label="Close join team dialog"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink/30 text-ink/60 transition hover:border-ink hover:text-ink hover:bg-ink/5"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* header */}
        <div className="flex items-center gap-2.5">
          <Ticket className="h-5 w-5 fill-leaf text-leaf" />
          <h2 id="join-team-title" className="font-display text-xl font-black text-ink">
            Join Team
          </h2>
          <span className="ml-auto mr-8 -rotate-1 sticker px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink">
            <ShieldCheck className="h-3 w-3 fill-ink" />
            Secure Invite
          </span>
        </div>

        {/* team card */}
        <div className="mt-5 rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#0c2b1b]">
          <p className="micro-label text-ink/50">You&apos;re joining</p>
          <p className="mt-1.5 font-display text-2xl font-black text-ink">{invite.tn}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-extrabold text-ink/50">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 fill-leaf" />
              {invite.sz} of 4 seats taken
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 fill-leaf" />
              Link expires in {timeLeft(invite.exp)}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink/50">
            Elite Club • ECS, AIKTC. Your details go only to the team leader — your seat is
            confirmed once they accept your receipt.
          </p>
        </div>

        {expired ? (
          <div className="mt-6 flex items-start gap-3 rounded-[1.75rem] border-2 border-pink bg-pink/10 p-4 shadow-[3px_3px_0_#0c2b1b]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-pink" />
            <p className="text-sm leading-relaxed text-ink/60">
              <span className="font-extrabold text-ink">This invite link has expired.</span>
              <br />
              Ask your team leader to generate a fresh link — it takes a few seconds.
            </p>
          </div>
        ) : existingPass ? (
          <div className="mt-6 flex items-start gap-3 rounded-[1.75rem] border-2 border-pink bg-pink/10 p-4 shadow-[3px_3px_0_#0c2b1b]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-pink" />
            <p className="text-sm leading-relaxed text-ink/60">
              <span className="font-extrabold text-ink">You already registered a team on this device.</span>
              <br />
              One registration per person — you can&apos;t join another team. Contact the
              organizing team if you need to switch.
            </p>
          </div>
        ) : joinedOther ? (
          <div className="mt-6 flex items-start gap-3 rounded-[1.75rem] border-2 border-pink bg-pink/10 p-4 shadow-[3px_3px_0_#0c2b1b]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-pink" />
            <p className="text-sm leading-relaxed text-ink/60">
              <span className="font-extrabold text-ink">You&apos;re already on team “{joined.teamName}”.</span>
              <br />
              One team per person — you can&apos;t join a second one.
            </p>
          </div>
        ) : receiptLink ? (
          <div className="mt-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-leaf/15 ring-1 ring-leaf/40">
                <Check className="h-5 w-5 fill-leaf" strokeWidth={3} />
              </span>
              <div>
                <p className="font-display text-lg font-black text-ink">Seat request ready!</p>
                <p className="text-xs text-ink/50">
                  Send this receipt to your team leader to confirm your seat.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl border-2 border-ink bg-cream px-3.5 py-3 font-mono font-bold text-xs tracking-wider text-leaf shadow-[2px_2px_0_#0c2b1b]">
                {receiptLink}
              </code>
              <button
                onClick={copyLink}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-3 text-sm font-extrabold transition shadow-[3px_3px_0_#0c2b1b]",
                  copied
                    ? "bg-leaf text-ink hover:bg-leaf/80"
                    : "border-2 border-ink bg-cream text-ink hover:bg-leaf/10 hover:border-leaf"
                )}
              >
                {copied ? <Check className="h-4 w-4 fill-ink" /> : <Copy className="h-4 w-4 fill-ink" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <button
              onClick={sendReceipt}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3.5 text-sm font-extrabold text-[#062b16] transition hover:brightness-110"
            >
              <MessageCircle className="h-4.5 w-4.5 fill-[#062b16]" />
              Send Receipt to Team Leader
            </button>
            <button
              onClick={viewPass}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-3.5 text-sm font-extrabold text-ink shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#0c2b1b] hover:bg-leaf/10 hover:border-leaf"
            >
              <Ticket className="h-4 w-4 fill-ink" />
              View My Team Pass
            </button>
            <p className="mt-4 text-center text-xs leading-relaxed text-ink/50">
              Your seat is confirmed once your leader accepts the receipt. Show your
              Registration ID at check-in.
            </p>
          </div>
        ) : alreadyJoined ? (
          <div className="mt-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-leaf/15 ring-1 ring-leaf/40">
                <Check className="h-5 w-5 fill-leaf" strokeWidth={3} />
              </span>
              <div>
                <p className="font-display text-lg font-black text-ink">You&apos;re on this team!</p>
                <p className="text-xs text-ink/50">
                  Your seat request is saved on this device.
                </p>
              </div>
            </div>
            <button
              onClick={viewPass}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-pink border-2 border-ink px-4 py-3.5 text-sm font-extrabold text-ink shadow-[5px_5px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#0c2b1b]"
            >
              <Ticket className="h-4 w-4 fill-ink" />
              View My Team Pass
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-6 space-y-5">
            <Field label="Invite Code" icon={ShieldCheck} error={errors.code}>
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setErrors((er) => ({ ...er, code: "" }));
                }}
                placeholder="6-character code"
                className={cn(inputCls(errors.code), "font-mono uppercase tracking-[0.3em]")}
              />
            </Field>
            <Field label="Full Name" icon={User} error={errors.name}>
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Your full name"
                autoComplete="name"
                className={inputCls(errors.name)}
              />
            </Field>
            <Field label="Email" icon={Mail} error={errors.email}>
              <input
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="you@college.edu"
                autoComplete="email"
                className={inputCls(errors.email)}
              />
            </Field>
            <Field label="Phone Number" icon={Phone} error={errors.phone}>
              <input
                type="tel"
                inputMode="numeric"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="10-digit mobile number"
                autoComplete="tel"
                className={inputCls(errors.phone)}
              />
            </Field>
            <Field label="College / Institution" icon={Building2} error={errors.college}>
              <input
                value={form.college}
                onChange={(e) => set("college", e.target.value)}
                placeholder="Your college name"
                autoComplete="organization"
                className={inputCls(errors.college)}
              />
            </Field>
            <Field label="Department / Year" icon={BookOpen} error={errors.dept}>
              <input
                value={form.dept}
                onChange={(e) => set("dept", e.target.value)}
                placeholder="e.g. ECE, 2nd Year"
                className={inputCls(errors.dept)}
              />
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-pink border-2 border-ink px-6 py-4 text-[15px] font-extrabold text-ink shadow-[5px_5px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#0c2b1b] disabled:cursor-wait disabled:opacity-70"
            >
              {busy ? "Claiming your seat…" : "Claim My Seat"}
            </button>
            <p className="text-center text-xs text-ink/50">
              ₹600 per team of 4 (₹150 per head, paid by your team leader). Your leader confirms
              your seat.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

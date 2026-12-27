import { useEffect, useState, type ReactNode } from "react";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  Clock,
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
import { MAX_TEAM_SIZE } from "../data/workshop";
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
    "w-full rounded-xl border-2 bg-paper px-4 py-3.5 text-[15px] text-ink placeholder:text-ink/40 transition focus:outline-none focus:ring-2",
    err
      ? "border-red-600 focus:border-red-600 focus:ring-red-600/20"
      : "border-ink/25 focus:border-leaf focus:ring-leaf/15"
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
      <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/65">
        <Icon className="h-3.5 w-3.5 text-leaf" />
        {label}
      </span>
      {children}
      {error && <span className="mt-1.5 block text-xs font-extrabold text-red-700">{error}</span>}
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
    if (isExpired(invite.exp)) {
      e.code = "This 2-hour invite link has expired. Ask your leader for a fresh link.";
    }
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
      `Hi! I just claimed a seat on team "${invite.tn}" for Engineer Mode 2.0 by Elite Club • Electronics & Computer Science Engineering • Anjuman-I-Islam’s Kalsekar Technical Campus.`,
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
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-team-title"
    >
      <div className="absolute inset-0 bg-[#050811]/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92dvh] w-full max-w-lg animate-pop flex-scroll-safe safe-bottom overflow-y-auto rounded-t-[1.75rem] border-2 border-ink bg-cream p-6 text-ink shadow-[8px_8px_0_#050811] sm:rounded-[1.75rem] sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close join team dialog"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/25 bg-paper text-ink/70 transition hover:border-ink hover:bg-pink hover:text-[#0B1020]"
        >
          <X className="h-4.5 w-4.5" strokeWidth={2.5} />
        </button>

        {/* header */}
        <div className="flex flex-wrap items-center gap-2.5 pr-12">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-leaf/15 text-leaf">
            <Ticket className="h-4.5 w-4.5" />
          </span>
          <h2 id="join-team-title" className="font-display text-xl font-black text-ink">
            Join Team
          </h2>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink shadow-[2px_2px_0_#050811]">
            <ShieldCheck className="h-3 w-3" />
            2h Invite
          </span>
        </div>

        {/* team card */}
        <div className="mt-5 rounded-2xl border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_#050811]">
          <p className="micro-label text-ink/60">You&apos;re joining</p>
          <p className="mt-1.5 font-display text-2xl font-black text-ink">{invite.tn}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-extrabold text-ink/70">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-leaf" />
              {invite.sz} of {MAX_TEAM_SIZE} seats taken
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-leaf" />
              {expired ? "Link expired (2h limit)" : `Expires in ${timeLeft(invite.exp)}`}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink/65">
            Elite Club • ECS, AIKTC. Invite links are valid for 2 hours only. Your seat is
            confirmed once the team leader accepts your join receipt.
          </p>
        </div>

        {expired ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border-2 border-ink bg-sun/25 p-4 shadow-[3px_3px_0_#050811]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
            <p className="text-sm leading-relaxed text-ink/80">
              <span className="font-extrabold text-ink">
                This 2-hour invite link has expired.
              </span>
              <br />
              Ask your team leader to generate a fresh 2-hour link. If the team isn&apos;t
              formed yet, organizers can assign members from the Admin Console.
            </p>
          </div>
        ) : existingPass ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border-2 border-ink bg-sun/25 p-4 shadow-[3px_3px_0_#050811]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
            <p className="text-sm leading-relaxed text-ink/80">
              <span className="font-extrabold text-ink">
                You already registered a team on this device.
              </span>
              <br />
              One registration per person — you can&apos;t join another team. Contact the
              organizing team if you need to switch.
            </p>
          </div>
        ) : joinedOther ? (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border-2 border-ink bg-sun/25 p-4 shadow-[3px_3px_0_#050811]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
            <p className="text-sm leading-relaxed text-ink/80">
              <span className="font-extrabold text-ink">
                You&apos;re already on team “{joined.teamName}”.
              </span>
              <br />
              One team per person — you can&apos;t join a second one.
            </p>
          </div>
        ) : receiptLink ? (
          <div className="mt-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]">
                <Check className="h-5 w-5" strokeWidth={3} />
              </span>
              <div>
                <p className="font-display text-lg font-black text-ink">Seat request ready!</p>
                <p className="text-xs text-ink/65">
                  Send this receipt to your team leader to confirm your seat.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl border-2 border-ink bg-paper px-3.5 py-3 font-mono text-xs font-bold tracking-wider text-[#F5C518] shadow-[2px_2px_0_#050811]">
                {receiptLink}
              </code>
              <button
                onClick={copyLink}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-ink px-3.5 py-3 text-sm font-extrabold shadow-[3px_3px_0_#050811] transition",
                  copied
                    ? "bg-leaf text-[#0B1020]"
                    : "bg-paper text-ink hover:bg-leaf/10 hover:border-leaf"
                )}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <button
              onClick={sendReceipt}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-[#25D366] px-4 py-3.5 text-sm font-extrabold text-[#062b16] shadow-[3px_3px_0_#050811] transition hover:brightness-110"
            >
              <MessageCircle className="h-4.5 w-4.5" />
              Send Receipt to Team Leader
            </button>
            <button
              onClick={viewPass}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-paper px-4 py-3.5 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-leaf/10 hover:border-leaf"
            >
              <Ticket className="h-4 w-4" />
              View My Team Pass
            </button>
            <p className="mt-4 text-center text-xs leading-relaxed text-ink/65">
              Your seat is confirmed once your leader accepts the receipt. Show your
              Registration ID at check-in.
            </p>
          </div>
        ) : alreadyJoined ? (
          <div className="mt-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]">
                <Check className="h-5 w-5" strokeWidth={3} />
              </span>
              <div>
                <p className="font-display text-lg font-black text-ink">You&apos;re on this team!</p>
                <p className="text-xs text-ink/65">
                  Your seat request is saved on this device.
                </p>
              </div>
            </div>
            <button
              onClick={viewPass}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-4 py-3.5 text-sm font-extrabold text-white shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft hover:shadow-[6px_6px_0_#050811]"
            >
              <Ticket className="h-4 w-4" />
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
              className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-6 py-4 text-[15px] font-extrabold text-white shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft hover:shadow-[6px_6px_0_#050811] disabled:cursor-wait disabled:opacity-70"
            >
              {busy ? "Claiming your seat…" : "Claim My Seat"}
            </button>
            <p className="text-center text-xs text-ink/65">
              ₹600 per team of 4 (₹150 per head, paid by your team leader). Your leader confirms
              your seat.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

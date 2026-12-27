import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import {
  AlertCircle,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  Copy,
  Download,
  Link2,
  Lock,
  Upload,
  ScanLine,
  Mail,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  ShieldCheck,
  Ticket,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { COMMUNITY_WHATSAPP_URL, DAY_DATES, MAX_TEAM_SIZE, PRICE_PER_HEAD, fmtDate } from "../data/workshop";
import { safeCommunityUrl, useRegistrationWindow } from "../lib/registrationWindow";
import { compressPaymentScreenshot, savePaymentProofForTeam, scanPaymentScreenshotForUtr } from "../lib/paymentProof";
import {
  adminWindowTimeLeft,
  applyReceiptToPass,
  buildInvite,
  inviteLink,
  isExpired,
  needsAdminAssignment,
  parseReceiptText,
  payloadFromInviteState,
  timeLeft,
  type ReceiptPayload,
  type RegistryEntry,
} from "../lib/teamJoin";
import {
  addMemberToTeam,
  checkDuplicate,
  createTeam,
  fetchTeam,
  type Person,
  type TeamPass,
} from "../lib/db";
import {
  ATTENDANCE_SLOTS,
  buildDailyQrPayload,
  getAttendanceCount,
  getEffectiveWorkshopDay,
  getQrRotationConfig,
  isSlotPresent,
  subscribeQrRotationConfig,
  syncQrRotationConfigFromServer,
} from "../lib/attendance";
import {
  downloadText,
  notifyPassChanged,
  useJoinedTeam,
  useLocalStorage,
} from "../hooks";
import {
  recordFromTeamPass,
  useTeamPassRecord,
  type TeamPassRecordExt,
} from "../context/TeamPassProvider";
import {
  APPROVAL_FALLBACK_MESSAGE,
  NOT_FOUND_MESSAGE,
  ORGANIZER_EMAIL,
} from "../../types/teamPass";
import { cn } from "../utils/cn";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import upiQrImg from "../assets/upi-qr.png";

const EMPTY: Person = { name: "", email: "", phone: "" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, "");
const norm = (v: string) => v.trim().toLowerCase();
const formatPhone = (d: string) => d.replace(/(\d{5})(\d{1,5})/, "$1 $2");

/* UPI payment — replace UPI_ID / UPI_QR_IMAGE with your own before launch */
const UPI_ID = import.meta.env.VITE_UPI_ID ?? "rawalrayyan100@okaxis";
const UPI_NAME = import.meta.env.VITE_UPI_NAME ?? "Engineer Mode 2.0 Workshop";
const UPI_AMOUNT = 600;
const UPI_QR_IMAGE = import.meta.env.VITE_UPI_QR_IMAGE || upiQrImg;
const upiLink = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(UPI_NAME)}&am=${UPI_AMOUNT}&cu=INR`;

function safeWhatsAppGroupUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" && parsed.hostname === "chat.whatsapp.com") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function WhatsAppUpdates({
  approved,
  link,
}: {
  approved: boolean;
  link: string | null;
}) {
  const safeLink = safeWhatsAppGroupUrl(link);
  return (
    <div className="rounded-[1.75rem] border-2 border-ink bg-cream p-6 shadow-[5px_5px_0_#050811] sm:p-8">
      <h3 className="flex items-center gap-2 font-display font-black leading-[1.03] text-ink">
        <MessageCircle className="h-5 w-5 text-[#25D366]" />
        WhatsApp Workshop Updates
      </h3>
      {approved && safeLink ? (
        <>
          <p className="mt-2 text-sm text-ink/60">
            Your team is approved. Join the group for workshop updates and announcements.
          </p>
          <a
            href={safeLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3.5 text-sm font-extrabold text-[#062b16] transition hover:brightness-110"
          >
            <MessageCircle className="h-4.5 w-4.5 text-[#062b16]" />
            Join WhatsApp Group
          </a>
        </>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-ink/60">
          The team is awaiting admin approval. The group invite link will appear here
          once your team is approved.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Approval status banner (kept visually separate from WhatsApp)       */
/* ------------------------------------------------------------------ */

function formatCheckedAt(iso: string | null) {
  if (!iso) return "never";
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

function TeamPassStatusBanner({
  record,
  isChecking,
  error,
  notFound,
  onRefresh,
  onSwitch,
}: {
  record: TeamPassRecordExt;
  isChecking: boolean;
  error: string | null;
  notFound: boolean;
  onRefresh: () => void;
  onSwitch: () => void;
}) {
  const degraded = notFound || record.isCachedFallback || Boolean(error);
  if (!degraded) return null;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Hi! I need help with my Engineer Mode 2.0 team pass. Registration ID: ${record.registrationId}. Team: ${record.teamName}.`
  )}`;

  return (
    <div
      role="alert"
      className="rounded-2xl border-2 border-ink bg-sun/25 p-5 shadow-[4px_4px_0_#050811] sm:p-6"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-base font-black text-ink">
              {notFound ? "Registration not found" : APPROVAL_FALLBACK_MESSAGE}
            </p>
            <span className="rounded-full border border-brand/40 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand">
              Saved on this device
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-ink/80">
            {notFound
              ? NOT_FOUND_MESSAGE
              : error ??
                "We couldn't refresh the live approval status. Your last saved status is still shown below."}
          </p>
          <p className="mt-1 text-xs font-semibold text-ink/60">
            Last checked: {formatCheckedAt(record.lastCheckedAt)} • Team{" "}
            {record.registrationId}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isChecking}
              className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-2.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020] disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? "animate-spin" : ""}`} />
              {isChecking ? "Checking…" : "Retry status check"}
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-[#062b16] transition hover:brightness-110"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp organizer
            </a>
            <a
              href={`mailto:${ORGANIZER_EMAIL}?subject=${encodeURIComponent(
                `Team pass status — ${record.registrationId}`
              )}`}
              className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-2.5 text-xs font-bold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
            >
              Email organizer
            </a>
            {notFound && (
              <button
                type="button"
                onClick={onSwitch}
                className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2.5 text-xs font-extrabold text-obsidian transition hover:bg-brand-soft"
              >
                Switch / Register New Team
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Field wrapper (with valid-state check)                             */
/* ------------------------------------------------------------------ */

function Field({
  label,
  icon: Icon,
  error,
  valid,
  children,
}: {
  label: string;
  icon: React.ElementType;
  error?: string;
  valid?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/65">
        <Icon className="h-3.5 w-3.5 text-leaf" />
        {label}
        {valid && !error && (
          <Check className="ml-auto h-3.5 w-3.5 text-leaf" strokeWidth={3} />
        )}
      </span>
      {children}
      {error && <span className="mt-1.5 block text-xs font-extrabold text-[#FDE047]">{error}</span>}
    </label>
  );
}

const inputCls = (err?: string) =>
  cn(
    "w-full rounded-xl border-2 bg-paper px-4 py-3.5 text-base text-ink placeholder:text-ink/40 transition focus:outline-none focus:ring-2",
    err
      ? "border-[#FDE047] focus:border-[#FDE047] focus:ring-red-600/20"
      : "border-ink/25 focus:border-leaf focus:ring-leaf/15"
  );

/* ------------------------------------------------------------------ */
/*  Real scannable QR code for the pass (matches ScannerPanel)          */
/* ------------------------------------------------------------------ */

function TeamQR({ value }: { value: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [qrConfig, setQrConfig] = useState(() => getQrRotationConfig());

  useEffect(() => {
    const unsubscribeQr = subscribeQrRotationConfig(setQrConfig);
    void syncQrRotationConfigFromServer().then(setQrConfig);
    return () => {
      unsubscribeQr();
    };
  }, []);

  const activeDay = getEffectiveWorkshopDay(qrConfig);
  const dailyPayload = buildDailyQrPayload(value, activeDay, qrConfig);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(dailyPayload, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 288,
      color: { dark: "#0B1020", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [dailyPayload]);

  if (!dataUrl) {
    return (
      <div
        className="flex h-full w-full items-center justify-center bg-cream text-[10px] font-mono font-bold text-ink/60"
        aria-label={`Daily QR code for ${value}`}
      >
        Loading QR…
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`Day ${activeDay} rotating QR code for Registration ID ${value}`}
      className="h-full w-full object-contain"
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Lightweight confetti (respects reduced motion)                     */
/* ------------------------------------------------------------------ */

function fireConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:80";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const colors = ["#0B1020", "#141B34", "#F5C518", "#FFF8E7", "#F9D448"];
  const parts = Array.from({ length: 130 }, () => ({
    x: window.innerWidth / 2 + (Math.random() - 0.5) * 320,
    y: window.innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 15,
    vy: -(Math.random() * 12 + 6),
    size: Math.random() * 7 + 3,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
  }));
  let frames = 0;
  const tick = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    parts.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25;
      p.vx *= 0.99;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    if (++frames < 110) requestAnimationFrame(tick);
    else canvas.remove();
  };
  tick();
}

/* ------------------------------------------------------------------ */
/*  Tiny toast                                                         */
/* ------------------------------------------------------------------ */

function Toast({ message }: { message: string | null }) {
  return (
    <div
      className={cn(
        "pointer-events-none fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 transition-all duration-300 md:bottom-8",
        message ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      )}
    >
      <div className="flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-2.5 text-sm font-extrabold text-ink shadow-[5px_5px_0_#050811]">
        <Check className="h-4 w-4 text-leaf" />
        {message}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export default function Registration() {
  const regWindow = useRegistrationWindow();
  const communityLink = safeCommunityUrl(regWindow.communityUrl || COMMUNITY_WHATSAPP_URL);
  const [pass, setPass] = useLocalStorage<TeamPass | null>("eyw-team-pass", null);
  const [registry, setRegistry] = useLocalStorage<RegistryEntry[]>("eyw-registrations", []);
  const joined = useJoinedTeam();
  const {
    record: teamRecord,
    isChecking,
    error: statusError,
    notFound,
    refresh: refreshStatus,
    switchTeam,
    setRecord,
  } = useTeamPassRecord();

  const [teamName, setTeamName] = useState("");
  const [memberCount, setMemberCount] = useState(0);
  const size = 1 + memberCount;
  const [leader, setLeader] = useState<Person & { college: string; dept: string }>({
    ...EMPTY,
    college: "",
    dept: "",
  });
  const [members, setMembers] = useState<Person[]>([EMPTY, EMPTY, EMPTY]);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [duplicateId, setDuplicateId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [upiUtr, setUpiUtr] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState<string | null>(null);
  const [proofScanning, setProofScanning] = useState(false);
  const [proofDetectedUtr, setProofDetectedUtr] = useState<string | null>(null);
  const [proofCandidates, setProofCandidates] = useState<string[]>([]);
  const [proofOcrError, setProofOcrError] = useState("");

  const handlePaymentScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofOcrError("");
    setProofDetectedUtr(null);
    setProofCandidates([]);
    try {
      const compressed = await compressPaymentScreenshot(file);
      setProofDataUrl(compressed);
      setProofScanning(true);
      const res = await scanPaymentScreenshotForUtr(compressed);
      setProofDetectedUtr(res.best);
      setProofCandidates(res.candidates);
      if (res.best && !digits(upiUtr)) {
        setUpiUtr(res.best);
        setErrors((er) => ({ ...er, utr: "" }));
      }
      if (!res.best) {
        setProofOcrError("Could not auto-read a 12-digit UTR — please enter it above. Admin can still verify from your screenshot.");
      }
    } catch {
      setProofOcrError("Auto-OCR could not run offline. Your screenshot is attached for manual admin verification.");
    } finally {
      setProofScanning(false);
      e.target.value = "";
    }
  };
  const [upiCopied, setUpiCopied] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "cash">("upi");

  /* invite + receipt + direct-add state */
  const [invBusy, setInvBusy] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [receiptText, setReceiptText] = useState("");
  const [pendingReceipt, setPendingReceipt] = useState<ReceiptPayload | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [receiptCopied, setReceiptCopied] = useState(false);
  const [addMode, setAddMode] = useState<"direct" | "receipt">("direct");
  const [directMember, setDirectMember] = useState<Person>({ ...EMPTY });
  const [directError, setDirectError] = useState<string | null>(null);
  const [directBusy, setDirectBusy] = useState(false);

  /* find-my-pass state */
  const [findId, setFindId] = useState("");
  const [finding, setFinding] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);

  const total = MAX_TEAM_SIZE * PRICE_PER_HEAD;
  const visibleMembers = useMemo(() => members.slice(0, size - 1), [members, size]);

const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  /* Keep the unified TeamPassProvider record in sync with the operational
   * pass object (invite, payment, leader details live on `pass`). Using a ref
   * for `teamRecord` prevents a render loop when `setRecord` returns a new object. */
  const teamRecordRef = useRef(teamRecord);
  useEffect(() => {
    teamRecordRef.current = teamRecord;
  }, [teamRecord]);

  useEffect(() => {
    if (!pass) return;
    setRecord(recordFromTeamPass(pass, teamRecordRef.current));
  }, [pass, setRecord]);

  const viewRecord = teamRecord ?? (pass ? recordFromTeamPass(pass) : null);
  const leaderId = viewRecord?.leaderId ?? (pass ? `${pass.id}-leader` : undefined);
  const isApproved = viewRecord?.approvalStatus === "approved";

  /* find a pass by Registration ID (works on any device) */
  const findPass = async () => {
    const id = findId.trim().toUpperCase();
    if (!id) return;
    setFinding(true);
    setFindError(null);
    const found = await fetchTeam(id);
    setFinding(false);
    if (found) {
      setPass((prev) =>
        prev && prev.id === found.id && prev.invite
          ? { ...found, invite: prev.invite }
          : found
      );
      notifyPassChanged();
      showToast("Pass loaded — welcome back!");
    } else {
      setFindError("No team found with that Registration ID. Check the ID and try again.");
    }
  };

  /* ------------------------- field validation ------------------------- */

  const fieldError = (kind: string, value: string): string => {
    switch (kind) {
      case "teamName":
        return value.trim().length < 3 ? "Give your team a name (min 3 characters)." : "";
      case "name":
        return value.trim().length < 3 ? "Full name is required (min 3 characters)." : "";
      case "email":
        return EMAIL_RE.test(value.trim()) ? "" : "Enter a valid email address.";
      case "phone":
        return /^\d{10}$/.test(digits(value)) ? "" : "Enter a 10-digit phone number.";
      case "college":
        return value.trim().length < 2 ? "College / institution is required." : "";
      case "dept":
        return value.trim().length < 2 ? "Department / year is required." : "";
      default:
        return "";
    }
  };

  const blurValidate = (key: string, kind: string, value: string) => {
    setErrors((e) => ({ ...e, [key]: fieldError(kind, value) }));
  };

  const isValid = (kind: string, value: string) =>
    value.trim().length > 0 && fieldError(kind, value) === "";

  /* form progress */
  const requiredTotal = 1 + 5 + (size - 1) * 3 + 1;
  const requiredDone =
    (teamName.trim().length >= 3 ? 1 : 0) +
    (leader.name.trim().length >= 3 ? 1 : 0) +
    (EMAIL_RE.test(leader.email.trim()) ? 1 : 0) +
    (digits(leader.phone).length === 10 ? 1 : 0) +
    (leader.college.trim().length >= 2 ? 1 : 0) +
    (leader.dept.trim().length >= 2 ? 1 : 0) +
    visibleMembers.reduce(
      (acc, m) =>
        acc +
        (m.name.trim().length >= 3 ? 1 : 0) +
        (EMAIL_RE.test(m.email.trim()) ? 1 : 0) +
        (digits(m.phone).length === 10 ? 1 : 0),
      0
    ) +
    (agree ? 1 : 0);
  const formPct = Math.round((requiredDone / requiredTotal) * 100);

  /* ---------------------------- form logic ---------------------------- */

  const setLeaderField = (k: keyof typeof leader, v: string) => {
    setLeader((p) => ({ ...p, [k]: k === "phone" ? digits(v).slice(0, 10) : v }));
    setErrors((e) => ({ ...e, [`leader_${k}`]: "" }));
    setDuplicateId(null);
  };
  const setMemberField = (i: number, k: keyof Person, v: string) => {
    setMembers((prev) =>
      prev.map((m, idx) => (idx === i ? { ...m, [k]: k === "phone" ? digits(v).slice(0, 10) : v } : m))
    );
    setErrors((e) => ({ ...e, [`member_${i}_${k}`]: "" }));
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (teamName.trim().length < 3) e.teamName = "Give your team a name (min 3 characters).";
    if (leader.name.trim().length < 3) e.leader_name = "Leader's full name is required.";
    if (!EMAIL_RE.test(leader.email.trim())) e.leader_email = "Enter a valid email address.";
    if (!/^\d{10}$/.test(digits(leader.phone))) e.leader_phone = "Enter a 10-digit phone number.";
    if (leader.college.trim().length < 2) e.leader_college = "College / institution is required.";
    if (leader.dept.trim().length < 2) e.leader_dept = "Department / year is required.";
    visibleMembers.forEach((m, i) => {
      if (m.name.trim().length < 3) e[`member_${i}_name`] = "Member name is required.";
      if (!EMAIL_RE.test(m.email.trim())) e[`member_${i}_email`] = "Enter a valid email address.";
      if (!/^\d{10}$/.test(digits(m.phone))) e[`member_${i}_phone`] = "Enter a 10-digit phone number.";
    });

    /* ---- duplicate entries within the team ---- */
    const allPeople = [
      { email: leader.email, phone: leader.phone },
      ...visibleMembers.map((m) => ({ email: m.email, phone: m.phone })),
    ];
    const seenEmails = new Set<string>();
    const seenPhones = new Set<string>();
    allPeople.forEach((p, idx) => {
      const em = norm(p.email);
      const ph = digits(p.phone);
      const key = idx === 0 ? "leader" : `member_${idx - 1}`;
      if (em && seenEmails.has(em))
        e[`${key}_email`] = "This email is already used by another team member.";
      if (ph && seenPhones.has(ph))
        e[`${key}_phone`] = "This phone number is already used by another team member.";
      if (em) seenEmails.add(em);
      if (ph) seenPhones.add(ph);
    });

    /* ---- members must not already have their own registration ---- */
    visibleMembers.forEach((m, i) => {
      const em = norm(m.email);
      const ph = digits(m.phone);
      const dup = registry.find(
        (r) => (em && r.email === em) || (ph && r.phone === ph)
      );
      if (dup && !e[`member_${i}_email`])
        e[`member_${i}_email`] = `This person already has a registration (${dup.id}). One person can only be on one team.`;
    });
    if (!agree) e.agree = "Please confirm the checkbox to continue.";

    /* ---- payment requirement ---- */
    if (paymentMethod === "upi" && !/^\d{12}$/.test(digits(upiUtr))) {
      e.utr = "Enter a valid 12-digit UPI transaction reference (UTR).";
    }
    if (paymentMethod === "cash" && !agree) {
      e.agree = "Please confirm the checkbox to continue.";
    }

    setErrors(e);

    if (Object.keys(e).length > 0) {
      const firstKey = Object.keys(e)[0];
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-field="${firstKey}"]`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
        }
      }, 50);
      return false;
    }
    return true;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    try {
      /* ---- duplicate registration guard (server + local) ---- */
      const dup = await checkDuplicate(leader.email, leader.phone, teamName);
      if (dup.duplicate && dup.registrationId) {
        setDuplicateId(dup.registrationId);
        window.setTimeout(() => {
          document.getElementById("duplicate-banner")?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }, 50);
        return;
      }
      for (const m of visibleMembers) {
        const mdup = await checkDuplicate(m.email, m.phone, "");
        if (mdup.duplicate && mdup.registrationId) {
          setDuplicateId(mdup.registrationId);
          window.setTimeout(() => {
            document.getElementById("duplicate-banner")?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }, 50);
          return;
        }
      }

      const cleanLeader = {
        ...leader,
        name: leader.name.trim(),
        email: leader.email.trim(),
        phone: digits(leader.phone),
      };
      const cleanMembers = visibleMembers.map((m) => ({
        ...m,
        name: m.name.trim(),
        email: m.email.trim(),
        phone: digits(m.phone),
      }));
    const res = await createTeam({
      teamName: teamName.trim(),
      leader: cleanLeader,
      members: cleanMembers,
      paymentUTR: paymentMethod === "upi" ? upiUtr.trim() || null : null,
      paymentMethod,
    });
    if (!res.ok || !res.id) {
      showToast(res.error ?? "Something went wrong. Please try again.");
      return;
    }

    const newPass: TeamPass = {
      id: res.id,
      teamName: teamName.trim(),
      size,
      leader: cleanLeader,
      members: cleanMembers,
      total,
      createdAt: new Date().toISOString(),
      approved: false,
      whatsappGroupLink: null,
      paymentUTR: paymentMethod === "upi" ? upiUtr.trim() || null : null,
      paymentMethod,
      paymentStatus: "pending",
      attended: false,
      attendedAt: null,
    };
    if (paymentMethod === "upi" && proofDataUrl) {
      const cleanUtr = digits(upiUtr);
      const proofObj = {
        dataUrl: proofDataUrl,
        detectedUtr: proofDetectedUtr,
        candidates: proofCandidates,
        enteredUtr: cleanUtr,
        verified: Boolean(proofDetectedUtr && cleanUtr && proofDetectedUtr === cleanUtr),
        checkedAt: Date.now(),
      };
      savePaymentProofForTeam(newPass.id, cleanUtr, newPass.teamName, proofObj);
    }
    setPass(newPass);
    notifyPassChanged();
    fireConfetti();
    setRegistrationComplete(true);

    /* Auto-generate an invite link (non-blocking — never blocks the UI). */
    buildInvite(res.id, teamName.trim(), size).then((inv) => {
      setPass((p) => {
        if (!p || p.id !== res.id) return p;
        return {
          ...p,
          invite: {
            code: inv.code,
            exp: inv.exp,
            ph: inv.ph,
            sz: inv.sz,
            createdAt: new Date().toISOString(),
          },
        };
      });
      notifyPassChanged();
    }).catch(() => {
      /* invite generation is non-critical */
    });
  } finally {
    setSubmitting(false);
  }
};

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
    } catch {
      /* clipboard unavailable */
    }
    setUpiCopied(true);
    window.setTimeout(() => setUpiCopied(false), 2000);
    showToast("UPI ID copied");
  };

  /* --------------------------- pass actions --------------------------- */

  const copyId = async () => {
    if (!pass) return;
    try {
      await navigator.clipboard.writeText(pass.id);
    } catch {
      /* clipboard unavailable */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
    showToast("Registration ID copied");
  };

  const downloadPass = () => {
    if (!pass) return;
    const lines = [
      "==================================================",
      "  ENGINEER MODE 2.0 — ELITE CLUB • ELECTRONICS & COMPUTER SCIENCE ENGINEERING • ANJUMAN-I-ISLAM’S KALSEKAR TECHNICAL CAMPUS",
      "  Learn to build - Build to create",
      "  TEAM EVENT PASS",
      "==================================================",
      "",
      `Team Name       : ${pass.teamName}`,
      `Registration ID : ${pass.id}`,
      `Team Size       : ${pass.size} member(s)`,
      `Total Fee       : ₹${pass.total}`,
      `Kickoff         : ${fmtDate(DAY_DATES[0])}, 9:00 AM`,
      "",
      "TEAM LEADER",
      `  ${pass.leader.name}  •  ${pass.leader.email}  •  ${pass.leader.phone}`,
      `  ${pass.leader.college}  •  ${pass.leader.dept}`,
      "",
      "TEAM MEMBERS",
      ...pass.members.map((m, i) => `  ${i + 2}. ${m.name}  •  ${m.email}  •  ${m.phone}`),
      "",
      "Bring: laptop + charger, college ID card, and this Registration ID.",
      "Zero prerequisites. Snacks provided. See you at the lab!",
      "==================================================",
    ].join("\n");
    downloadText(`team-pass-${pass.id}.txt`, lines);
    showToast("Pass downloaded");
  };

  /* --------------------------- invite actions -------------------------- */

  const generateInvite = async () => {
    if (!pass) return;
    setInvBusy(true);
    const inv = await buildInvite(pass.id, pass.teamName, pass.size);
    setPass((prev) =>
      prev && prev.id === pass.id
        ? {
            ...prev,
            invite: {
              code: inv.code,
              exp: inv.exp,
              ph: inv.ph,
              sz: inv.sz,
              createdAt: new Date().toISOString(),
            },
          }
        : prev
    );
    notifyPassChanged();
    setInvBusy(false);
    showToast("2-hour invite link generated — share it with your friend");
  };

  const ensureInviteLink = async (): Promise<string | null> => {
    if (!pass || pass.size >= MAX_TEAM_SIZE) return null;
    if (pass.invite && !isExpired(pass.invite.exp)) {
      const p = payloadFromInviteState(pass);
      return p ? inviteLink(p) : null;
    }
    const inv = await buildInvite(pass.id, pass.teamName, pass.size);
    setPass((prev) =>
      prev && prev.id === pass.id
        ? {
            ...prev,
            invite: {
              code: inv.code,
              exp: inv.exp,
              ph: inv.ph,
              sz: inv.sz,
              createdAt: new Date().toISOString(),
            },
          }
        : prev
    );
    notifyPassChanged();
    return inviteLink(inv);
  };

  const shareInviteWhatsApp = async () => {
    if (!pass) return;
    const link = await ensureInviteLink();
    if (!link) return;
    const seatsLeft = MAX_TEAM_SIZE - pass.size;
    const msg = [
      `Hey! Join my team for Engineer Mode 2.0 by Elite Club • Electronics & Computer Science Engineering • Anjuman-I-Islam’s Kalsekar Technical Campus.`,
      ``,
      `Team: ${pass.teamName}`,
      `We have ${seatsLeft} seat${seatsLeft > 1 ? "s" : ""} open — claim yours here:`,
      link,
      ``,
      `₹600 per team of 4 • ₹150 per head • We build an RC car and keep it!`,
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  const copyInviteLink = async () => {
    const link = await ensureInviteLink();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      /* clipboard unavailable */
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2000);
    showToast("Invite link copied");
  };

  /* -------------------------- receipt actions -------------------------- */

  const reviewReceipt = () => {
    const r = parseReceiptText(receiptText);
    if (!r) {
      setReceiptError(
        "That doesn't look like a valid join receipt. Ask your friend to send the full receipt link."
      );
      setPendingReceipt(null);
      return;
    }
    setPendingReceipt(r);
    setReceiptError(null);
  };

  const confirmReceipt = async () => {
    if (!pass || !pendingReceipt) return;

    /* An active invite is required to verify the receipt. Regenerating here
     * would mint a new code and invalidate the receipt the friend already
     * sent, so require the leader to generate a fresh link first. */
    if (!pass.invite) {
      setReceiptError(
        "No active invite link. Generate a new invite link, then ask your friend to send a fresh receipt."
      );
      return;
    }
    const passWithInvite = pass;

    const res = applyReceiptToPass(passWithInvite, pendingReceipt, registry);
    if (!res.ok) {
      setReceiptError(res.error);
      return;
    }
    /* persist to the database (Supabase or local) */
    const saved = await addMemberToTeam(passWithInvite.id, {
      name: pendingReceipt.m.name,
      email: pendingReceipt.m.email,
      phone: pendingReceipt.m.phone,
    });
    if (!saved.ok) {
      setReceiptError(saved.error ?? "Could not save the new member.");
      return;
    }
    const fresh = await fetchTeam(passWithInvite.id);
    setPass(
      fresh
        ? { ...fresh, invite: fresh.size >= MAX_TEAM_SIZE ? undefined : passWithInvite.invite }
        : res.pass
    );
    setRegistry((prev) => [...prev, res.entry]);
    notifyPassChanged();
    showToast(`${pendingReceipt.m.name} added to your team`);
    setPendingReceipt(null);
    setReceiptText("");
  };

  const addDirectMember = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!pass || directBusy) return;
    setDirectError(null);
    if (pass.size >= MAX_TEAM_SIZE) {
      setDirectError("Your team is already full (4 members).");
      return;
    }
    const name = directMember.name.trim();
    const email = directMember.email.trim();
    const phone = digits(directMember.phone);
    if (name.length < 3) {
      setDirectError("Enter your teammate's full name (min 3 characters).");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setDirectError("Enter a valid email address.");
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setDirectError("Enter a valid 10-digit phone number.");
      return;
    }
    const em = norm(email);
    if (
      norm(pass.leader.email) === em ||
      digits(pass.leader.phone) === phone ||
      pass.members.some((m) => norm(m.email) === em || digits(m.phone) === phone)
    ) {
      setDirectError("This person is already on your team.");
      return;
    }
    setDirectBusy(true);
    const saved = await addMemberToTeam(pass.id, { name, email, phone });
    setDirectBusy(false);
    if (!saved.ok) {
      setDirectError(saved.error ?? "Could not add this teammate. Please try again.");
      return;
    }
    const fresh = await fetchTeam(pass.id);
    const updatedPass: TeamPass = fresh
      ? { ...fresh, invite: fresh.size >= MAX_TEAM_SIZE ? undefined : pass.invite }
      : {
          ...pass,
          size: pass.size + 1,
          members: [...pass.members, { name, email, phone }],
          invite: pass.size + 1 >= MAX_TEAM_SIZE ? undefined : pass.invite,
        };
    setPass(updatedPass);
    setRegistry((prev) => [
      ...prev,
      { id: pass.id, email: em, phone, teamName: norm(pass.teamName) },
    ]);
    notifyPassChanged();
    setDirectMember({ ...EMPTY });
    showToast(`${name} added to your team`);
  };

  /* ============================ JOINED VIEW ============================ */
  if (joined) {
    const joinedRecord =
      teamRecord && teamRecord.registrationId === joined.tid ? teamRecord : null;
    const joinedTeamName = joinedRecord?.teamName ?? joined.teamName;
    const joinedPassId = joinedRecord?.registrationId ?? joined.tid;
    const joinedMember =
      joinedRecord?.members.find((m) => m.name === joined.member.name) ??
      joinedRecord?.members.find((m) => m.id === joinedRecord.leaderId) ??
      { id: `${joined.tid}-member`, name: joined.member.name };
    const joinedApproved = joinedRecord?.approvalStatus === "approved";
    const joinedWhatsappLink = joinedRecord?.whatsappGroupLink ?? null;
    const sendReceipt = () => {
      const msg = [
        `Hi! I just claimed a seat on team "${joinedTeamName}" for Engineer Mode 2.0 by Elite Club (ECS, AIKTC), Anjuman-I-Islam’s Kalsekar Technical Campus.`,
        ``,
        `Please confirm my seat by opening this join receipt on your device:`,
        joined.receiptLink,
        ``,
        `My Registration ID: ${joined.tid}`,
      ].join("\n");
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    };
    const copyReceipt = async () => {
      try {
        await navigator.clipboard.writeText(joined.receiptLink);
      } catch {
        /* clipboard unavailable */
      }
      setReceiptCopied(true);
      window.setTimeout(() => setReceiptCopied(false), 2000);
      showToast("Receipt link copied");
    };

    return (
      <section id="register" className="relative scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="▼ · You're On A Team"
            title={`Team ${joinedTeamName}`}
            sub="Your seat request is saved on this device. Your team leader confirms it from their device — then you're fully in."
          />

          <Reveal delay={120}>
            <div className="mx-auto mt-14 max-w-2xl animate-pop">
              <WhatsAppUpdates approved={joinedApproved} link={joinedWhatsappLink} />
              <div className="overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#050811]">
                <div className="flex items-center justify-between gap-3 border-b-2 border-b-dashed border-b-ink px-6 py-5 sm:px-8">
                  <div className="flex items-center gap-3">
                    <Ticket className="h-5 w-5 text-leaf" />
                    <div>
                      <p className="font-display text-base font-black text-ink sm:text-lg">
                        TEAM MEMBER PASS
                      </p>
                      <p className="micro-label mt-0.5 text-ink/65">
                        Elite Club (ECS, AIKTC)
                      </p>
                    </div>
                  </div>
                  <span className="hidden -rotate-1 sticker rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase text-ink sm:block">
                    {joinedApproved ? "Approved" : "Pending Confirmation"}
                  </span>
                </div>

                <div className="grid gap-8 px-6 py-7 sm:grid-cols-[1fr_auto] sm:px-8">
                  <div>
                    <p className="micro-label text-ink/65">Team Name</p>
                    <p className="mt-1.5 font-display text-2xl font-black text-ink sm:text-3xl">
                      {joinedTeamName}
                    </p>

                    <p className="micro-label mt-6 text-ink/65">Registration ID</p>
                    <code className="mt-2 inline-block rounded-lg border-2 border-ink bg-cream px-4 py-2.5 font-mono text-lg font-bold tracking-wider text-leaf">
                      {joinedPassId}
                    </code>

                    <div className="mt-7 space-y-2.5">
                      <p className="flex items-center gap-2 text-sm text-ink/60">
                        <User className="h-4 w-4 text-leaf" />
                        <span className="font-extrabold text-ink">{joinedMember.name}</span>
                        <span className="rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink/75">
                          Member
                        </span>
                      </p>
                      <p className="text-sm text-ink/65">
                        {joined.member.college} • {joined.member.dept}
                      </p>
                    </div>

                    <p className="mt-7 flex items-center gap-1.5 text-sm text-ink/60">
                      <CalendarDays className="h-4 w-4 text-leaf" />
                      {fmtDate(DAY_DATES[0])} • 9:00 AM
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <div className="h-32 w-32 rounded-xl bg-cream p-2.5 sm:h-36 sm:w-36 border-2 border-ink shadow-[3px_3px_0_#050811]">
                      <TeamQR value={joinedPassId} />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-leaf/50 bg-leaf/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">
                      Day {getEffectiveWorkshopDay()} QR • Live
                    </span>
                    <p className="micro-label text-center text-[10px] text-ink/60">Changes daily • No screenshots</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 border-t-2 border-t-ink px-6 py-5 sm:flex-row sm:px-8">
                  <button
                    onClick={sendReceipt}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-extrabold text-[#062b16] transition hover:brightness-110"
                  >
                    <MessageCircle className="h-4.5 w-4.5 text-[#062b16]" />
                    Send Receipt to Team Leader
                  </button>
                  <button
                    onClick={copyReceipt}
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-pink hover:text-[#0B1020]"
                  >
                    {receiptCopied ? <Check className="h-4 w-4 text-ink" /> : <Copy className="h-4 w-4 text-ink" />}
                    {receiptCopied ? "Copied!" : "Copy Receipt"}
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-ink/65">
              Your team leader confirms your seat from their device. Show this Registration ID
              at check-in on Day 1.
            </p>
          </Reveal>
          <Toast message={toast} />
        </div>
      </section>
    );
  }

  /* ============================= PASS VIEW ============================= */
  if (pass) {
    const inviteActive = !!pass.invite && !isExpired(pass.invite.exp);
    const currentLink = pass.invite ? payloadFromInviteState(pass) : null;
    const inviteUrl = currentLink ? inviteLink(currentLink) : null;
    const teamFull = pass.size >= MAX_TEAM_SIZE;

    return (
      <section id="register" className="relative scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading
            eyebrow={isApproved ? "Team Approved" : "Registration Received"}
            title={isApproved ? "Your team spot is approved" : "Your registration is awaiting approval"}
            sub="Your team pass is saved on this device. The WhatsApp updates group link will appear here after admin approval."
          />

          <Reveal delay={120}>
            <div className="mx-auto mt-14 max-w-2xl animate-pop space-y-6">
              {viewRecord && (
                <TeamPassStatusBanner
                  record={viewRecord}
                  isChecking={isChecking}
                  error={statusError}
                  notFound={notFound}
                  onRefresh={() => void refreshStatus()}
                  onSwitch={switchTeam}
                />
              )}

              <WhatsAppUpdates
                approved={isApproved}
                link={viewRecord?.whatsappGroupLink ?? pass.whatsappGroupLink ?? null}
              />

              {/* ------------------------- pass card ------------------------- */}
              <div id="team-pass" className="overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#050811]">
                <div className="flex items-center justify-between gap-3 border-b-2 border-b-dashed border-b-ink px-6 py-5 sm:px-8">
                  <div className="flex items-center gap-3">
                    <Ticket className="h-5 w-5 text-leaf" />
                    <div>
                      <p className="font-display text-base font-black text-ink sm:text-lg">
                        TEAM EVENT PASS
                      </p>
                      <p className="micro-label mt-0.5 text-ink/65">
                        Elite Club (ECS, AIKTC)
                      </p>
                    </div>
                  </div>
                  <span className="hidden -rotate-1 sticker rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase text-ink sm:block">
                    {isApproved ? "Approved" : "Pending Approval"}
                  </span>
                </div>

                <div className="grid gap-8 px-6 py-7 sm:grid-cols-[1fr_auto] sm:px-8">
                  <div>
                    <p className="micro-label text-ink/65">Team Name</p>
                    <p className="mt-1.5 font-display text-2xl font-black text-ink sm:text-3xl">
                      {viewRecord?.teamName ?? pass.teamName}
                    </p>

                    <p className="micro-label mt-6 text-ink/65">Registration ID</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <code className="rounded-lg border-2 border-ink bg-cream px-4 py-2.5 font-mono text-lg font-bold tracking-wider text-leaf">
                        {viewRecord?.registrationId ?? pass.id}
                      </code>
                      <button
                        onClick={copyId}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-sm font-extrabold transition shadow-[3px_3px_0_#050811]",
                          copied
                            ? "bg-pink text-white hover:bg-pink-soft"
                            : "border-2 border-ink bg-cream text-ink hover:bg-leaf/10 hover:border-leaf"
                        )}
                      >
                        {copied ? <Check className="h-4 w-4 text-ink" /> : <Copy className="h-4 w-4 text-ink" />}
                        {copied ? "Copied!" : "Copy"}
                      </button>
                    </div>

                    <div className="mt-7 space-y-2.5">
                      {(viewRecord?.members ?? []).map((m) => {
                        const isLeader = m.id === leaderId;
                        return (
                          <p
                            key={m.id}
                            className={cn(
                              "flex items-center gap-2 text-sm",
                              isLeader ? "text-ink/60" : "text-ink/65"
                            )}
                          >
                            <User
                              className={cn(
                                "h-4 w-4",
                                isLeader ? "text-leaf" : "text-ink/55"
                              )}
                            />
                            <span className={isLeader ? "font-extrabold text-ink" : ""}>
                              {m.name}
                            </span>
                            <span
                              className={cn(
                                "rounded-full border border-ink/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                                isLeader ? "border-leaf bg-leaf text-[#0B1020]" : "bg-paper text-ink/70"
                              )}
                            >
                              {isLeader ? "Leader" : "Member"}
                            </span>
                          </p>
                        );
                      })}
                    </div>

                    <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 text-ink/60">
                        <CalendarDays className="h-4 w-4 text-leaf" />
                        {fmtDate(DAY_DATES[0])} • 9:00 AM
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-ink/60">
                        <Users className="h-4 w-4 text-leaf" />
                        {viewRecord?.members.length ?? pass.size} member
                        {viewRecord && viewRecord.members.length > 1 ? "s" : ""}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-pink">
                        Total: ₹{pass.total}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <div className="h-32 w-32 rounded-xl bg-cream p-2.5 sm:h-36 sm:w-36 border-2 border-ink shadow-[3px_3px_0_#050811]">
                      <TeamQR value={viewRecord?.registrationId ?? pass.id} />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-leaf/50 bg-leaf/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">
                      Day {getEffectiveWorkshopDay()} QR • Live
                    </span>
                    <p className="micro-label text-center text-[10px] text-ink/60">Changes daily • No screenshots</p>
                  </div>
                </div>

                <div className="mx-6 mb-5 rounded-2xl border-2 border-ink/20 bg-paper/70 px-4 py-3 sm:mx-8">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-ink/70">
                      3-Day Attendance (2×/Day)
                    </p>
                    <span className="font-mono text-[11px] font-bold text-leaf">
                      {getAttendanceCount(pass.attendanceLog)}/6
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {ATTENDANCE_SLOTS.map((s) => {
                      const done = isSlotPresent(pass.attendanceLog, s.key);
                      return (
                        <div
                          key={s.key}
                          className={cn(
                            "flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-[10px] font-extrabold",
                            done
                              ? "border-ink bg-leaf text-[#0B1020]"
                              : "border-ink/20 bg-cream text-ink/55"
                          )}
                        >
                          <span>D{s.day} {s.shortLabel}</span>
                          <span className="text-[9px] font-bold opacity-80">
                            {done ? "Present" : "—"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* perforation */}
                <div className="relative mx-6 border-t-2 border-t-dashed border-t-ink sm:mx-8">
                  <span className="absolute -left-[34px] -top-[9px] h-[18px] w-[18px] rounded-full border-2 border-ink bg-paper sm:-left-[42px]" />
                  <span className="absolute -right-[34px] -top-[9px] h-[18px] w-[18px] rounded-full border-2 border-ink bg-paper sm:-right-[42px]" />
                </div>

                {/* barcode */}
                <div className="px-6 pb-6 pt-5 sm:px-8">
                  <div className="barcode h-10 w-full opacity-90" />
                  <p className="mt-2 text-center font-mono font-bold text-[11px] tracking-[0.35em] text-ink/65">
                    {viewRecord?.registrationId ?? pass.id}
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 border-t-2 border-t-ink px-6 py-5 sm:flex-row sm:px-8">
                  {!teamFull && (
                    <button
                      onClick={shareInviteWhatsApp}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-extrabold text-[#062b16] transition hover:brightness-110"
                    >
                      <MessageCircle className="h-4.5 w-4.5 text-[#062b16]" />
                      Share Invite on WhatsApp
                    </button>
                  )}
                  <button
                    onClick={downloadPass}
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-pink hover:text-[#0B1020]"
                  >
                    <Download className="h-4 w-4 text-ink" />
                    Download
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-pink hover:text-[#0B1020]"
                  >
                    <Printer className="h-4 w-4 text-ink" />
                    Print
                  </button>
                </div>
              </div>

              {/* ------------------------- invite card ------------------------ */}
              <div className="rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#050811] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-display text-lg font-black text-ink">
                    <Link2 className="h-5 w-5 text-leaf" />
                    Team Invites
                  </h3>
                  <span className="text-xs font-extrabold text-ink/65">
                    {viewRecord?.members.length ?? pass.size} of {MAX_TEAM_SIZE} seats taken
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">
                  Share a secure invite link with a friend. They claim a seat with their own
                  details and send you a join receipt — you confirm it here. Links expire in
                  2 hours and can be revoked anytime. If your team isn&apos;t full after 2 hours,
                  it is shown to the admin so organizers can assign members.
                </p>
                {!teamFull && !needsAdminAssignment(pass) && (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-leaf/40 bg-leaf/10 px-3 py-1 text-[11px] font-extrabold text-[#FFF8E7]">
                    <ShieldCheck className="h-3.5 w-3.5 text-leaf" />
                    Self-form window: {adminWindowTimeLeft(pass.createdAt)} left
                  </p>
                )}
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink/65">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-leaf" />
                  You are in full control of your team — no one can join without your
                  approval, and every team has exactly 4 members.
                </p>

                {teamFull ? (
                  <p className="mt-5 rounded-[1.75rem] border-2 border-ink bg-ink/10 p-4 text-sm text-ink/60 shadow-[3px_3px_0_#050811]">
                    Team full — all {MAX_TEAM_SIZE} seats are taken. Invite links are disabled.
                  </p>
                ) : inviteActive && inviteUrl && pass.invite ? (
                  <>
                    <div className="mt-5 flex items-center gap-2">
                      <code className="min-w-0 flex-1 truncate rounded-xl border-2 border-ink bg-cream px-3.5 py-3 font-mono font-bold text-xs tracking-wider text-leaf shadow-[2px_2px_0_#050811]">
                        {inviteUrl}
                      </code>
                      <button
                        onClick={copyInviteLink}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-3 text-sm font-extrabold transition shadow-[3px_3px_0_#050811]",
                          linkCopied
                            ? "bg-pink text-white hover:bg-pink-soft"
                            : "border-2 border-ink bg-cream text-ink hover:bg-leaf/10 hover:border-leaf"
                        )}
                      >
                        {linkCopied ? <Check className="h-4 w-4 text-ink" /> : <Copy className="h-4 w-4 text-ink" />}
                        {linkCopied ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink/65">
                      <span>
                        Code{" "}
                        <span className="font-mono font-bold tracking-[0.2em] text-leaf">
                          {pass.invite.code}
                        </span>
                      </span>
                      <span>Expires in {timeLeft(pass.invite.exp)} (2h window)</span>
                      <button
                        onClick={generateInvite}
                        disabled={invBusy}
                        className="inline-flex items-center gap-1.5 font-extrabold text-ink/65 transition hover:text-pink disabled:opacity-60"
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-ink" />
                        Revoke &amp; regenerate
                      </button>
                    </div>
                    <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink/65">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-leaf" />
                      Your personal contact details (email, phone, college) stay private — the
                      link carries only the team name, team ID, and a one-time invite code.
                    </p>
                  </>
                ) : (
                  <>
                    {needsAdminAssignment(pass) && (
                      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border-2 border-ink bg-sun/25 p-4 text-xs font-semibold leading-relaxed text-ink/85 shadow-[3px_3px_0_#050811]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                        <div>
                          <p className="font-extrabold text-ink">
                            2-hour invite window expired — visible to Admin
                          </p>
                          <p className="mt-0.5">
                            Your team still has {MAX_TEAM_SIZE - pass.size} open seat
                            {MAX_TEAM_SIZE - pass.size > 1 ? "s" : ""}. Organizers can now
                            assign members to complete your team from the Admin Console. You
                            can also generate a new 2-hour link or add teammates directly below.
                          </p>
                        </div>
                      </div>
                    )}
                    <button
                      onClick={generateInvite}
                      disabled={invBusy}
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-pink border-2 border-ink px-4 py-3.5 text-sm font-extrabold text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811] disabled:cursor-wait disabled:opacity-70"
                    >
                      <Link2 className="h-4 w-4 text-ink" />
                      {invBusy ? "Generating…" : "Generate Invite Link"}
                    </button>
                  </>
                )}
              </div>

              {/* ------------------------ accept / direct-add card ------------------------- */}
              {!teamFull && (
                <div className="rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#050811] p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 font-display text-lg font-black text-ink">
                      <UserPlus className="h-5 w-5 text-leaf" />
                      Add a Teammate
                    </h3>
                    <div className="flex rounded-full border-2 border-ink bg-paper p-0.5 text-xs font-extrabold">
                      <button
                        type="button"
                        onClick={() => {
                          setAddMode("direct");
                          setReceiptError(null);
                        }}
                        className={cn(
                          "rounded-full px-3 py-1 transition",
                          addMode === "direct" ? "bg-leaf text-[#0B1020]" : "text-ink/70 hover:text-ink"
                        )}
                      >
                        Add Directly
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddMode("receipt");
                          setDirectError(null);
                        }}
                        className={cn(
                          "rounded-full px-3 py-1 transition",
                          addMode === "receipt" ? "bg-leaf text-[#0B1020]" : "text-ink/70 hover:text-ink"
                        )}
                      >
                        Paste Receipt
                      </button>
                    </div>
                  </div>

                  {addMode === "direct" ? (
                    <form onSubmit={addDirectMember} noValidate className="mt-4 space-y-3">
                      <p className="text-sm leading-relaxed text-ink/70">
                        Enter your teammate&apos;s details to add them immediately — works on any
                        device without needing a receipt link.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <input
                          value={directMember.name}
                          onChange={(e) => {
                            setDirectMember((p) => ({ ...p, name: e.target.value }));
                            setDirectError(null);
                          }}
                          placeholder="Full name"
                          className="rounded-xl border-2 border-ink/25 bg-paper px-4 py-3 text-base text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                        />
                        <input
                          type="email"
                          value={directMember.email}
                          onChange={(e) => {
                            setDirectMember((p) => ({ ...p, email: e.target.value }));
                            setDirectError(null);
                          }}
                          placeholder="Email"
                          className="rounded-xl border-2 border-ink/25 bg-paper px-4 py-3 text-base text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                        />
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={directMember.phone}
                          onChange={(e) => {
                            setDirectMember((p) => ({
                              ...p,
                              phone: digits(e.target.value).slice(0, 10),
                            }));
                            setDirectError(null);
                          }}
                          placeholder="10-digit phone"
                          className="rounded-xl border-2 border-ink/25 bg-paper px-4 py-3 text-base text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                        />
                      </div>
                      {directError && (
                        <p className="flex items-start gap-2 text-sm font-semibold text-[#FDE047]">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FDE047]" />
                          {directError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={directBusy}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-5 py-3.5 text-sm font-extrabold text-[#0B1020] shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#050811] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
                      >
                        <UserPlus className="h-4 w-4" />
                        {directBusy ? "Adding…" : "Add Teammate"}
                      </button>
                    </form>
                  ) : (
                    <>
                      <p className="mt-2 text-sm leading-relaxed text-ink/60">
                        After your friend claims a seat via your invite link, they send you a join
                        receipt. Paste it here to review and confirm.
                      </p>

                      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                        <input
                          value={receiptText}
                          onChange={(e) => {
                            setReceiptText(e.target.value);
                            setReceiptError(null);
                          }}
                          placeholder="Paste the join receipt link your friend sent"
                          className="min-w-0 flex-1 rounded-xl border-2 border-ink/25 bg-paper px-4 py-3.5 text-base text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                        />
                        <button
                          type="button"
                          onClick={reviewReceipt}
                          className="shrink-0 rounded-xl border-2 border-ink bg-paper px-5 py-3.5 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-leaf/10 hover:border-leaf"
                        >
                          Review
                        </button>
                      </div>

                      {receiptError && (
                        <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-[#FDE047]">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FDE047]" />
                          {receiptError}
                        </p>
                      )}

                      {pendingReceipt && (
                        <div className="mt-5 animate-slide-in rounded-[1.75rem] border-2 border-leaf bg-leaf/10 p-5 shadow-[3px_3px_0_#050811]">
                          <p className="micro-label text-[#FFF8E7]">Join request — review</p>
                          <dl className="mt-3 space-y-2 text-sm">
                            <div className="flex justify-between gap-4">
                              <dt className="text-ink/60">Name</dt>
                              <dd className="font-extrabold text-ink">{pendingReceipt.m.name}</dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt className="text-ink/60">Email</dt>
                              <dd className="break-all text-right font-extrabold text-ink">
                                {pendingReceipt.m.email}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt className="text-ink/60">Phone</dt>
                              <dd className="font-mono font-bold text-ink">{pendingReceipt.m.phone}</dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt className="text-ink/60">College</dt>
                              <dd className="text-right font-extrabold text-ink">{pendingReceipt.m.college}</dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt className="text-ink/60">Dept / Year</dt>
                              <dd className="font-extrabold text-ink">{pendingReceipt.m.dept}</dd>
                            </div>
                          </dl>
                          <div className="mt-5 flex gap-2.5">
                            <button
                              type="button"
                              onClick={confirmReceipt}
                              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-pink border-2 border-ink px-4 py-3 text-sm font-extrabold text-[#0B1020] shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5"
                            >
                              <Check className="h-4 w-4" strokeWidth={3} />
                              Add to Team
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingReceipt(null)}
                              className="rounded-full border-2 border-ink bg-cream px-5 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:bg-leaf/10 hover:border-leaf"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <p className="mt-6 text-center text-xs text-ink/65">
              One registration per team — to avoid duplicate kits, re-registration is disabled
              on this device. Need changes? Contact the organizing team.
            </p>
          </Reveal>
          <Toast message={toast} />
        </div>
        {registrationComplete && (
          <div className="fixed inset-0 z-[65] flex items-center justify-center bg-[#050811]/80 p-5 backdrop-blur-sm">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="registration-success-title"
              className="relative w-full max-w-md rounded-[1.75rem] border-2 border-ink bg-cream p-6 shadow-[8px_8px_0_#050811] sm:p-8"
            >
              <button
                type="button"
                onClick={() => setRegistrationComplete(false)}
                aria-label="Close registration confirmation"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink/40 text-ink/65 transition hover:text-ink hover:bg-ink/10"
              >
                <X className="h-4 w-4 text-ink" />
              </button>
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-pink border-2 border-ink text-[#0B1020] shadow-[3px_3px_0_#050811]">
                <Check className="h-6 w-6 text-ink" strokeWidth={3} />
              </div>
              <p className="micro-label mt-5 text-pink">Registration submitted</p>
              <h2
                id="registration-success-title"
                className="mt-2 font-display text-2xl font-black text-ink"
              >
                Save your Registration ID
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/60">
                Use this ID anytime to find your pass. The WhatsApp updates group link will
                become available here after admin approval.
              </p>
              <code className="mt-5 block break-all rounded-xl border-2 border-leaf bg-cream px-4 py-3 font-mono font-bold text-lg tracking-wider text-leaf shadow-[2px_2px_0_#050811]">
                {pass.id}
              </code>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={copyId}
                  className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-leaf/10 hover:border-leaf"
                >
                  {copied ? <Check className="h-4 w-4 text-ink" /> : <Copy className="h-4 w-4 text-ink" />}
                  {copied ? "Copied!" : "Copy Registration ID"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegistrationComplete(false);
                    window.setTimeout(
                      () => document.getElementById("team-pass")?.scrollIntoView({ behavior: "smooth" }),
                      50
                    );
                  }}
                  className="rounded-full bg-pink border-2 border-ink px-4 py-3 text-sm font-extrabold text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
                >
                  View Team Pass
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  /* ============================= FORM VIEW ============================= */
  return (
    <section id="register" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Registration"
          title="Ready to build?"
          sub="Register a team of exactly 4 members for a fixed fee of ₹600 per team (₹150 per head)."
        />

        <Reveal delay={120}>
          {/* find my pass */}
          <div className="mx-auto mt-12 max-w-2xl rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#050811]">
            <p className="text-sm font-extrabold text-ink">Already registered?</p>
            <p className="mt-1 text-xs text-ink/65">
              Enter your Registration ID to view your team pass on this device.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={findId}
                onChange={(e) => setFindId(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && findPass()}
                placeholder="EYW-2027-XXXXXX"
                className="min-w-0 flex-1 rounded-xl border-2 border-ink/25 bg-paper px-4 py-3 font-mono text-sm uppercase tracking-wider text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
              />
              <button
                onClick={findPass}
                disabled={finding}
                className="shrink-0 rounded-xl border-2 border-ink bg-cream px-5 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-leaf/10 hover:border-leaf disabled:opacity-60"
              >
                {finding ? "Finding…" : "Find Pass"}
              </button>
            </div>
            {findError && <p className="mt-2 text-xs text-[#FDE047]">{findError}</p>}
          </div>

          {/* how it works — 3 steps */}
          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-3 sm:mt-12 sm:grid-cols-3">
            {[
              { n: "1", t: "Fill the form", d: "Takes 2 minutes" },
              { n: "2", t: "Get your pass", d: "Instant Registration ID" },
              { n: "3", t: "Build & take home", d: "RC car + certificate" },
            ].map((s) => (
              <div
                key={s.n}
                className="rounded-[1.75rem] border-2 border-ink bg-cream p-4 text-center shadow-[3px_3px_0_#050811]"
              >
                <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-pink border-2 border-ink font-display text-sm font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811]">
                  {s.n}
                </span>
                <p className="mt-2.5 text-sm font-extrabold text-ink">{s.t}</p>
                <p className="mt-0.5 text-xs text-ink/65">{s.d}</p>
              </div>
            ))}
          </div>

          {/* Highlight: 2-Hour Team Allotment */}
          <div className="mx-auto mt-6 max-w-2xl rounded-2xl border-2 border-[#22D3EE] bg-[#102436]/95 p-4 shadow-[4px_4px_0_#050811] sm:p-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#22D3EE]">
              Solo or Incomplete Team? 2-Hour Guarantee
            </p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-[#FFF8E7]/85 sm:text-sm">
              Can&apos;t find teammates within <span className="font-extrabold text-[#FFF8E7]">2 hours</span>?
              Our admin or working team will connect with you to confirm whether you want to stay solo or join a team.
              Say yes, and your assigned team will appear directly on your <span className="font-extrabold text-[#FFF8E7]">Team Pass</span>.
            </p>
          </div>

          {/* Important WhatsApp highlight */}
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border-2 border-ink bg-sun/25 p-4 shadow-[4px_4px_0_#050811] sm:p-5">
            <div className="flex items-start gap-3">
              <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-leaf" />
              <div className="text-sm leading-relaxed text-ink/85">
                <p className="font-extrabold text-ink">
                  Official Workshop Group unlocks after Admin Approval
                </p>
                <p className="mt-1">
                  Once approved, your official workshop WhatsApp group link appears directly on
                  your Team Pass. Everyone visiting the site can join the open community for
                  general announcements &amp; updates.
                </p>
                {communityLink && (
                  <a
                    href={communityLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-ink bg-[#25D366] px-4 py-2 text-xs font-extrabold text-[#062b16] shadow-[2px_2px_0_#050811] transition hover:brightness-110"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Join WhatsApp Community for Updates
                  </a>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={submit} noValidate className="mx-auto mt-8 max-w-2xl space-y-6">
            {/* form progress */}
            <div className="rounded-2xl border-2 border-ink bg-cream p-4 shadow-[4px_4px_0_#050811]">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.18em]">
                <span className="text-ink/65">Registration form</span>
                <span className={cn(formPct === 100 ? "text-pink" : "text-leaf")}>
                  {formPct}% complete
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full border-2 border-ink bg-paper">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500 ease-out",
                    formPct === 100 ? "bar-stripes bg-pink" : "bg-leaf"
                  )}
                  style={{ width: `${formPct}%` }}
                />
              </div>
            </div>

            {duplicateId && (
              <div
                id="duplicate-banner"
                className="mb-8 flex animate-slide-in items-start gap-3 rounded-[1.75rem] border-2 border-pink bg-pink/10 p-4.5 shadow-[3px_3px_0_#050811]"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-pink" />
                <div className="text-sm leading-relaxed text-ink/60">
                  <p className="font-extrabold text-ink">This team is already registered.</p>
                  <p className="mt-1">
                    Your Registration ID is{" "}
                    <code className="font-mono font-bold text-pink">{duplicateId}</code>. No
                    need to register again — just bring this ID on Day 1. If you believe this
                    is a mistake, contact the organizing team.
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#050811] sm:p-7">
              <div className="mb-5 flex items-center gap-3 border-b-2 border-ink/15 pb-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-pink font-display text-sm font-black text-[#0B1020]">
                  1
                </span>
                <div>
                  <h3 className="font-display text-lg font-black leading-tight text-ink">
                    Team Details
                  </h3>
                  <p className="text-xs font-semibold text-ink/65">
                    Pick a unique team name and starting size
                  </p>
                </div>
              </div>
              <Field
                label="Team Name"
              icon={Users}
              error={errors.teamName}
              valid={isValid("teamName", teamName)}
            >
              <input
                data-field="teamName"
                value={teamName}
                onChange={(e) => {
                  setTeamName(e.target.value);
                  setErrors((er) => ({ ...er, teamName: "" }));
                  setDuplicateId(null);
                }}
                onBlur={() => blurValidate("teamName", "teamName", teamName)}
                placeholder="e.g. Circuit Breakers"
                aria-invalid={!!errors.teamName}
                className={inputCls(errors.teamName)}
              />
            </Field>

            <div className="mt-8">
              <span className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/65">
                <Users className="h-3.5 w-3.5 text-leaf" />
                Team Size
              </span>
              <div className="flex gap-2">
                {[0, 1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMemberCount(n)}
                    className={cn(
                      "h-10 w-12 rounded-xl border-2 border-ink font-display text-sm font-extrabold transition shadow-[2px_2px_0_#050811]",
                      memberCount === n
                        ? "border-ink bg-leaf text-[#0B1020] hover:bg-leaf-deep"
                        : "border-ink/30 text-ink/65 hover:border-ink hover:bg-ink/5"
                    )}
                  >
                    {1 + n}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-xs text-ink/65">
                Register solo (₹600 covers all 4 seats) and add teammates later, or
                register the full team now. ₹150 per head.
              </p>
              <div className="mt-3 flex items-center justify-between border-t-2 border-t-ink pt-3.5 text-sm">
                <span className="text-ink/65">
                  Team fee (up to 4 seats)
                </span>
                <span className="font-display text-lg font-black text-ink">
                  Total: <span className="text-pink">₹{total}</span>
                </span>
              </div>
            </div>

            </div>

            <div className="rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#050811] sm:p-7">
              <div className="mb-5 flex items-center gap-3 border-b-2 border-ink/15 pb-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-pink font-display text-sm font-black text-[#0B1020]">
                  2
                </span>
                <div>
                  <h3 className="font-display text-lg font-black leading-tight text-ink">
                    Team Leader Details
                  </h3>
                  <p className="text-xs font-semibold text-ink/65">
                    Primary contact &amp; pass owner
                  </p>
                </div>
              </div>
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <Field
                  label="Full Name"
                  icon={User}
                  error={errors.leader_name}
                  valid={isValid("name", leader.name)}
                >
                  <input
                    data-field="leader_name"
                    value={leader.name}
                    onChange={(e) => setLeaderField("name", e.target.value)}
                    onBlur={() => blurValidate("leader_name", "name", leader.name)}
                    placeholder="Your full name"
                    autoComplete="name"
                    aria-invalid={!!errors.leader_name}
                    className={inputCls(errors.leader_name)}
                  />
                </Field>
                <Field
                  label="Email"
                  icon={Mail}
                  error={errors.leader_email}
                  valid={isValid("email", leader.email)}
                >
                  <input
                    data-field="leader_email"
                    type="email"
                    value={leader.email}
                    onChange={(e) => setLeaderField("email", e.target.value)}
                    onBlur={() => blurValidate("leader_email", "email", leader.email)}
                    placeholder="you@college.edu"
                    autoComplete="email"
                    aria-invalid={!!errors.leader_email}
                    className={inputCls(errors.leader_email)}
                  />
                </Field>
                <Field
                  label="Phone Number"
                  icon={Phone}
                  error={errors.leader_phone}
                  valid={isValid("phone", leader.phone)}
                >
                  <input
                    data-field="leader_phone"
                    type="tel"
                    inputMode="numeric"
                    value={formatPhone(leader.phone)}
                    onChange={(e) => setLeaderField("phone", e.target.value)}
                    onBlur={() => blurValidate("leader_phone", "phone", leader.phone)}
                    placeholder="98765 43210"
                    autoComplete="tel"
                    aria-invalid={!!errors.leader_phone}
                    className={inputCls(errors.leader_phone)}
                  />
                </Field>
                <Field
                  label="College / Institution"
                  icon={Building2}
                  error={errors.leader_college}
                  valid={isValid("college", leader.college)}
                >
                  <input
                    data-field="leader_college"
                    value={leader.college}
                    onChange={(e) => setLeaderField("college", e.target.value)}
                    onBlur={() => blurValidate("leader_college", "college", leader.college)}
                    placeholder="Your college name"
                    autoComplete="organization"
                    aria-invalid={!!errors.leader_college}
                    className={inputCls(errors.leader_college)}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field
                    label="Department / Year"
                    icon={BookOpen}
                    error={errors.leader_dept}
                    valid={isValid("dept", leader.dept)}
                  >
                    <input
                      data-field="leader_dept"
                      value={leader.dept}
                      onChange={(e) => setLeaderField("dept", e.target.value)}
                      onBlur={() => blurValidate("leader_dept", "dept", leader.dept)}
                      placeholder="e.g. ECE, 2nd Year"
                      aria-invalid={!!errors.leader_dept}
                      className={inputCls(errors.leader_dept)}
                    />
                  </Field>
                </div>
              </div>
            </div>

            {memberCount > 0 && (
              <div className="rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#050811] sm:p-7">
                <div className="mb-5 flex items-center gap-3 border-b-2 border-ink/15 pb-3.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-pink font-display text-sm font-black text-[#0B1020]">
                    3
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-black leading-tight text-ink">
                      Additional Teammates
                    </h3>
                    <p className="text-xs font-semibold text-ink/65">
                      Add now or invite later with your 2-hour link
                    </p>
                  </div>
                </div>
                {members.slice(0, memberCount).map((m, i) => (
                  <div key={i} className="mt-10 animate-slide-in border-t-2 border-t-ink pt-8">
                    <h3 className="flex items-center gap-2 font-display text-lg font-black text-ink">
                      <User className="h-5 w-5 text-pink" />
                      Team Member {i + 2}
                    </h3>
                    <div className="mt-6 grid gap-6 sm:grid-cols-3">
                      <Field
                        label="Full Name"
                        icon={User}
                        error={errors[`member_${i}_name`]}
                        valid={isValid("name", m.name)}
                      >
                        <input
                          data-field={`member_${i}_name`}
                          value={m.name}
                          onChange={(e) => setMemberField(i, "name", e.target.value)}
                          onBlur={() =>
                            blurValidate(`member_${i}_name`, "name", m.name)
                          }
                          placeholder="Member name"
                          autoComplete="name"
                          aria-invalid={!!errors[`member_${i}_name`]}
                          className={inputCls(errors[`member_${i}_name`])}
                        />
                      </Field>
                      <Field
                        label="Email"
                        icon={Mail}
                        error={errors[`member_${i}_email`]}
                        valid={isValid("email", m.email)}
                      >
                        <input
                          data-field={`member_${i}_email`}
                          type="email"
                          value={m.email}
                          onChange={(e) => setMemberField(i, "email", e.target.value)}
                          onBlur={() =>
                            blurValidate(`member_${i}_email`, "email", m.email)
                          }
                          placeholder="member@college.edu"
                          autoComplete="email"
                          aria-invalid={!!errors[`member_${i}_email`]}
                          className={inputCls(errors[`member_${i}_email`])}
                        />
                      </Field>
                      <Field
                        label="Phone Number"
                        icon={Phone}
                        error={errors[`member_${i}_phone`]}
                        valid={isValid("phone", m.phone)}
                      >
                        <input
                          data-field={`member_${i}_phone`}
                          type="tel"
                          inputMode="numeric"
                          value={formatPhone(m.phone)}
                          onChange={(e) => setMemberField(i, "phone", e.target.value)}
                          onBlur={() =>
                            blurValidate(`member_${i}_phone`, "phone", m.phone)
                          }
                          placeholder="98765 43210"
                          autoComplete="tel"
                          aria-invalid={!!errors[`member_${i}_phone`]}
                          className={inputCls(errors[`member_${i}_phone`])}
                        />
                      </Field>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ------------------------- Payment method ------------------------- */}
            <div className="rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#050811] sm:p-7">
              <div className="mb-5 flex items-center gap-3 border-b-2 border-ink/15 pb-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-pink font-display text-sm font-black text-[#0B1020]">
                  {memberCount > 0 ? "4" : "3"}
                </span>
                <div>
                  <h3 className="font-display text-lg font-black leading-tight text-ink">
                    Payment Method
                  </h3>
                  <p className="text-xs font-semibold text-ink/65">
                    Fixed ₹{total} per team (covers up to 4 seats)
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={cn(
                    "flex min-h-[54px] cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm transition",
                    paymentMethod === "upi"
                      ? "border-leaf bg-leaf/10 text-ink shadow-[3px_3px_0_#050811]"
                      : "border-ink/20 bg-paper text-ink/75 hover:border-ink/40"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "upi"}
                    onChange={() => {
                      setPaymentMethod("upi");
                      setErrors((e) => ({ ...e, utr: "" }));
                    }}
                    className="h-4 w-4 shrink-0 accent-leaf"
                  />
                  <span className="min-w-0">
                    <span className="block font-extrabold leading-tight text-ink">
                      UPI (Online)
                    </span>
                    <span className="block text-[11px] font-semibold text-ink/60">
                      Instant QR / UPI App • Enter UTR
                    </span>
                  </span>
                </label>

                <label
                  className={cn(
                    "flex min-h-[54px] cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm transition",
                    paymentMethod === "cash"
                      ? "border-leaf bg-leaf/10 text-ink shadow-[3px_3px_0_#050811]"
                      : "border-ink/20 bg-paper text-ink/75 hover:border-ink/40"
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "cash"}
                    onChange={() => {
                      setPaymentMethod("cash");
                      setErrors((e) => ({ ...e, utr: "" }));
                    }}
                    className="h-4 w-4 shrink-0 accent-leaf"
                  />
                  <span className="min-w-0">
                    <span className="block font-extrabold leading-tight text-ink">
                      Cash (At Venue)
                    </span>
                    <span className="block text-[11px] font-semibold text-ink/60">
                      Pay Technical Head • No UTR needed
                    </span>
                  </span>
                </label>
              </div>

              {paymentMethod === "upi" && (
                <div className="mt-5 rounded-2xl border-2 border-ink bg-paper/70 p-4 shadow-[4px_4px_0_#050811] sm:p-5">
                  <div className="grid items-center gap-5 sm:grid-cols-[auto_1fr]">
                    <div className="mx-auto flex flex-col items-center">
                      <div className="w-40 max-w-full rounded-xl border-2 border-ink bg-white p-2 shadow-[3px_3px_0_#050811] sm:w-44">
                        <img
                          src={UPI_QR_IMAGE}
                          alt={`UPI QR code to pay ₹${UPI_AMOUNT} to ${UPI_ID}`}
                          className="aspect-square h-auto w-full object-contain"
                        />
                      </div>
                      <p className="micro-label mt-2 text-ink/65">Scan to pay ₹{UPI_AMOUNT}</p>
                    </div>

                    <div className="min-w-0 space-y-3.5">
                      <div>
                        <p className="micro-label text-ink/65">UPI ID</p>
                        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-stretch">
                          <code className="flex min-h-[44px] flex-1 items-center break-all rounded-xl border-2 border-ink/20 bg-cream px-3.5 py-2 font-mono text-sm font-bold text-[#FFF8E7]">
                            {UPI_ID}
                          </code>
                          <button
                            type="button"
                            onClick={copyUpiId}
                            className={cn(
                              "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-ink px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0_#050811] transition",
                              upiCopied
                                ? "bg-leaf text-[#0B1020]"
                                : "bg-cream text-ink hover:border-leaf hover:bg-leaf/10"
                            )}
                          >
                            {upiCopied ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {upiCopied ? "Copied" : "Copy UPI"}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-ink/15 bg-cream px-3.5 py-2.5">
                        <span className="micro-label text-ink/65">Team Fee</span>
                        <span className="font-display text-2xl font-black leading-none text-ink">
                          ₹{UPI_AMOUNT}
                        </span>
                      </div>

                      <a
                        href={upiLink}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-leaf px-5 py-2.5 text-sm font-extrabold text-[#0B1020] shadow-[3px_3px_0_#050811] transition hover:bg-leaf-deep"
                      >
                        Pay ₹{UPI_AMOUNT} via UPI App
                      </a>
                    </div>
                  </div>

                  {/* Integrated, properly aligned UTR input */}
                  <div className="mt-5 border-t-2 border-ink/10 pt-5">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="upi-utr-input"
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/80"
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0 text-leaf" />
                        UPI Reference (UTR)
                      </label>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums",
                          /^\d{12}$/.test(digits(upiUtr))
                            ? "border-leaf bg-leaf text-[#0B1020]"
                            : "border-ink/20 bg-cream text-ink/70"
                        )}
                      >
                        {/^\d{12}$/.test(digits(upiUtr)) && (
                          <Check className="h-3 w-3" strokeWidth={3} />
                        )}
                        {digits(upiUtr).length}/12 digits
                      </span>
                    </div>
                    <input
                      id="upi-utr-input"
                      data-field="utr"
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      pattern="[0-9]{12}"
                      value={upiUtr}
                      onChange={(e) => {
                        const clean = digits(e.target.value).slice(0, 12);
                        setUpiUtr(clean);
                        setErrors((er) => ({ ...er, utr: "" }));
                      }}
                      onBlur={() => {
                        if (upiUtr && upiUtr.length !== 12) {
                          setErrors((er) => ({
                            ...er,
                            utr: "UTR must be exactly 12 digits.",
                          }));
                        }
                      }}
                      placeholder="432156789012"
                      aria-invalid={!!errors.utr}
                      className={cn(
                        inputCls(errors.utr),
                        "min-h-[50px] bg-cream text-center font-mono text-base font-bold tracking-[0.18em] tabular-nums placeholder:tracking-[0.12em] sm:text-left sm:text-lg"
                      )}
                    />
                    {errors.utr ? (
                      <span className="mt-1.5 block text-xs font-extrabold text-[#FDE047]">
                        {errors.utr}
                      </span>
                    ) : (
                      <p className="mt-2 text-xs leading-relaxed text-ink/65">
                        Find the 12-digit UTR / Ref ID in your GPay, PhonePe, or Paytm payment
                        receipt to unlock registration.
                      </p>
                    )}

                    {/* Optional Payment Screenshot Upload + Free Auto-UTR Verification */}
                    <div className="mt-4 rounded-xl border-2 border-dashed border-[#22D3EE]/50 bg-[#0B1020]/45 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#22D3EE]">
                          <ScanLine className="h-3.5 w-3.5" />
                          Payment Screenshot (Auto-UTR Check)
                        </span>
                        <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#0B1020] bg-[#22D3EE] px-3.5 py-1.5 text-[11px] font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] transition hover:brightness-110">
                          <Upload className="h-3.5 w-3.5" />
                          {proofDataUrl ? "Replace Screenshot" : "Upload Screenshot"}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePaymentScreenshot}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {!proofDataUrl ? (
                        <p className="mt-2 text-[11px] leading-relaxed text-[#FFF8E7]/65">
                          Upload your GPay / PhonePe / Paytm receipt to auto-detect &amp; verify the
                          12-digit UTR for faster admin approval (100% free in-browser OCR).
                        </p>
                      ) : (
                        <div className="mt-3 flex flex-wrap items-start gap-3">
                          <img
                            src={proofDataUrl}
                            alt="Uploaded payment screenshot preview"
                            className="h-20 w-20 shrink-0 rounded-lg border-2 border-[#FFF8E7]/30 bg-black/30 object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            {proofScanning ? (
                              <p className="text-xs font-bold text-[#22D3EE]">
                                Scanning screenshot for 12-digit UTR…
                              </p>
                            ) : proofDetectedUtr && digits(upiUtr) === proofDetectedUtr ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981] px-2.5 py-1 text-[11px] font-extrabold text-[#0B1020]">
                                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                                UTR Verified Match ({proofDetectedUtr})
                              </span>
                            ) : proofDetectedUtr ? (
                              <div className="space-y-1.5">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5D5D] px-2.5 py-1 text-[11px] font-extrabold text-[#0B1020]">
                                  Detected: {proofDetectedUtr}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUpiUtr(proofDetectedUtr);
                                    setErrors((er) => ({ ...er, utr: "" }));
                                  }}
                                  className="block text-xs font-extrabold text-[#F5C518] underline hover:text-[#FFF8E7]"
                                >
                                  Use detected UTR ({proofDetectedUtr})
                                </button>
                              </div>
                            ) : (
                              <p className="text-xs font-semibold text-[#F5C518]">
                                {proofOcrError || "Screenshot attached for admin verification."}
                              </p>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setProofDataUrl(null);
                                setProofDetectedUtr(null);
                                setProofCandidates([]);
                                setProofOcrError("");
                              }}
                              className="block text-[11px] font-bold text-[#FFF8E7]/60 underline hover:text-[#FF5D5D]"
                            >
                              Remove screenshot
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === "cash" && (
                <div className="mt-5 rounded-[1.75rem] border-2 border-pink bg-pink/10 p-4 shadow-[3px_3px_0_#050811]">
                  <p className="micro-label text-pink">Pay by cash — connect with Technical Head</p>
                  <p className="mt-1 text-sm text-ink/60">
                    No UTR needed. Bring ₹{total} in cash and connect with the Technical
                    Head of Elite Club for payment and approval. Once verified, your team
                    is approved and the WhatsApp group link is shared.
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-[1.75rem] border-2 border-ink bg-cream p-5 shadow-[5px_5px_0_#050811] sm:p-7">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  data-field="agree"
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => {
                    setAgree(e.target.checked);
                    setErrors((er) => ({ ...er, agree: "" }));
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-leaf"
                />
                <span className="text-sm leading-relaxed text-ink/60">
                  We understand zero prerequisites are required and refreshments/kits are
                  included.
                </span>
              </label>
              {errors.agree && (
                <span className="mt-1.5 block text-xs font-extrabold text-[#FDE047]">{errors.agree}</span>
              )}

              {/* ---- is payment complete? ---- */}
              <button
                type="submit"
                disabled={
                  submitting ||
                  (paymentMethod === "upi" && !/^\d{12}$/.test(digits(upiUtr)))
                }
                className="btn-shine mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-pink border-2 border-ink px-6 py-4.5 text-[15px] font-extrabold text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811] disabled:cursor-wait disabled:opacity-70"
              >
                <Lock className="h-5 w-5 text-ink" />
                {submitting ? "Locking in your spot…" : `Lock In Team Spot — ₹${total}`}
              </button>
            <p className="mt-4 text-center text-xs text-ink/65">
              {paymentMethod === "upi" && !/^\d{12}$/.test(digits(upiUtr))
                ? "Enter your 12-digit UPI UTR above to unlock registration."
                : paymentMethod === "cash"
                ? `Bring ₹${total} in cash and connect with the Technical Head of Elite Club for payment and team approval.`
                : `Pay by UPI above and paste the UTR. Your Registration ID is generated instantly; the admin verifies payment and approves your team.`}
            </p>
            </div>
          </form>
        </Reveal>
        <Toast message={toast} />
      </div>
    </section>
  );
}

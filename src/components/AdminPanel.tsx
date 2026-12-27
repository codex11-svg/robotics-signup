import {
  type AllotPref,
  buildOutreachWhatsAppUrl,
  getAllotPrefs,
  getRegistrationWindow,
  saveRegistrationWindowRemote,
  setAllotPref,
  subscribeRegistrationWindow,
  syncRegistrationWindowFromServer,
} from "../lib/registrationWindow";
import {
  compressPaymentScreenshot,
  getPaymentProof,
  savePaymentProofForTeam,
  scanPaymentScreenshotForUtr,
} from "../lib/paymentProof";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Barcode,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Image,
  Lock,
  LogOut,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { MAX_TEAM_SIZE } from "../data/workshop";
import {
  adminWindowTimeLeft,
  isTeamIncomplete,
  needsAdminAssignment,
} from "../lib/teamJoin";
import {
  addMemberToTeam,
  clearAllData,
  createTeam,
  deleteTeam,
  fetchTeamsResult,
  markSessionAttendance,
  removeMember,
  updatePaymentStatus,
  updateTeamApproval,
  type Person,
  type TeamPass,
} from "../lib/db";
import {
  ATTENDANCE_SLOTS,
  getAttendanceCount,
  getAttendancePercent,
  getEffectiveWorkshopDay,
  getQrRotationConfig,
  isSlotPresent,
  isTeamFullyApproved,
  rotateDayQrNonceRemote,
  setActiveDayOverrideRemote,
  subscribeQrRotationConfig,
  syncQrRotationConfigFromServer,
  type AttendanceSlotKey,
  type QrRotationConfig,
  type WorkshopDay,
} from "../lib/attendance";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { cn } from "../utils/cn";
import {
  exportAttendanceCsv,
  exportAttendancePdf,
  exportRegistrationsCsv,
  exportRegistrationsPdf,
  fmtIST,
} from "../utils/exports";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, "");
const EMPTY: Person = { name: "", email: "", phone: "" };

type AdminTab = "teams" | "attendance" | "exports";
type FilterKey =
  | "all"
  | "needs-team"
  | "pending"
  | "scanner-ready"
  | "verified"
  | "cash"
  | "attended";

const inputCls = (err?: string) =>
  cn(
    "w-full rounded-xl border-2 bg-paper px-4 py-3 text-[15px] text-ink placeholder:text-ink/40 transition focus:outline-none focus:ring-2",
    err
      ? "border-red-600 focus:border-red-600 focus:ring-red-600/20"
      : "border-ink/25 focus:border-leaf focus:ring-leaf/20"
  );

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const { user, signOut } = useAuth();

  const [teams, setTeams] = useState<TeamPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastError, setToastError] = useState(false);

  /* navigation & filters */
  const [activeTab, setActiveTab] = useState<AdminTab>("teams");
  const [query, setQuery] = useState("");
  const [attQuery, setAttQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  /* registration window / hype mode & daily QR rotation config */
  const [regWin, setRegWin] = useState(() => getRegistrationWindow());
  const [qrConfig, setQrConfig] = useState<QrRotationConfig>(() => getQrRotationConfig());
  const [allotPrefs, setAllotPrefsState] = useState<Record<string, AllotPref>>(() =>
    getAllotPrefs()
  );

  /* payment proof lightbox + OCR */
  const [proofLightbox, setProofLightbox] = useState<{
    src: string;
    teamName: string;
    utr?: string | null;
  } | null>(null);
  const [rescanningProof, setRescanningProof] = useState<Record<string, boolean>>({});
  const [, setProofTick] = useState(0);

  /* create-team form */
  const [showCreate, setShowCreate] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [leader, setLeader] = useState({
    name: "",
    email: "",
    phone: "",
    college: "",
    dept: "",
  });
  const [members, setMembers] = useState<Person[]>([EMPTY, EMPTY, EMPTY]);
  const [memberCount, setMemberCount] = useState(0);
  const [createPayMethod, setCreatePayMethod] = useState<"upi" | "cash">("cash");
  const [createUtr, setCreateUtr] = useState("");
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  /* per-team state */
  const [addForms, setAddForms] = useState<Record<string, Person>>({});
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [approvalDrafts, setApprovalDrafts] = useState<Record<string, string>>({});
  const [approvalErrors, setApprovalErrors] = useState<Record<string, string>>({});
  const [approvalBusy, setApprovalBusy] = useState<Record<string, boolean>>({});
  const [actionBusy, setActionBusy] = useState<Record<string, boolean>>({});

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    const unsubscribeQr = subscribeQrRotationConfig(setQrConfig);
    const unsubscribeReg = subscribeRegistrationWindow(setRegWin);
    void syncQrRotationConfigFromServer().then(setQrConfig);
    void syncRegistrationWindowFromServer().then(setRegWin);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      unsubscribeQr();
      unsubscribeReg();
    };
  }, []);

  const showToast = (msg: string, isError = false) => {
    setToastError(isError);
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const refresh = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    const [qrCfg, regCfg, { teams: data, error }] = await Promise.all([
      syncQrRotationConfigFromServer(),
      syncRegistrationWindowFromServer(),
      fetchTeamsResult(),
    ]);
    setQrConfig(qrCfg);
    setRegWin(regCfg);
    if (error) {
      setLoadError(error);
    } else {
      setTeams(data);
      setApprovalDrafts(
        Object.fromEntries(data.map((t) => [t.id, t.whatsappGroupLink ?? ""]))
      );
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void refresh(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const approvedTeams = useMemo(
    () => teams.filter(isTeamFullyApproved),
    [teams]
  );

  const stats = useMemo(() => {
    const totalMembers = teams.reduce((acc, t) => acc + t.size, 0);
    const needsTeamCount = teams.filter((t) => needsAdminAssignment(t)).length;
    const approvedCount = teams.filter((t) => t.approved).length;
    const scannerReadyCount = approvedTeams.length;
    const verifiedCount = teams.filter((t) => t.paymentStatus === "verified").length;
    const attendedCount = teams.filter((t) => getAttendanceCount(t.attendanceLog) > 0).length;
    const totalFees = teams.reduce((acc, t) => acc + t.total, 0);
    const verifiedFees = teams
      .filter((t) => t.paymentStatus === "verified")
      .reduce((acc, t) => acc + t.total, 0);
    const avgAttendance =
      scannerReadyCount > 0
        ? Math.round(
            approvedTeams.reduce((acc, t) => acc + getAttendancePercent(t.attendanceLog), 0) /
              scannerReadyCount
          )
        : 0;
    return {
      totalMembers,
      needsTeamCount,
      approvedCount,
      scannerReadyCount,
      verifiedCount,
      attendedCount,
      totalFees,
      verifiedFees,
      avgAttendance,
    };
  }, [teams, approvedTeams]);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      if (filter === "needs-team" && !needsAdminAssignment(t)) return false;
      if (filter === "pending" && isTeamFullyApproved(t)) return false;
      if (filter === "scanner-ready" && !isTeamFullyApproved(t)) return false;
      if (filter === "verified" && t.paymentStatus !== "verified") return false;
      if (filter === "cash" && t.paymentMethod !== "cash") return false;
      if (filter === "attended" && getAttendanceCount(t.attendanceLog) === 0) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.leader.name.toLowerCase().includes(q) ||
        t.leader.email.toLowerCase().includes(q) ||
        t.leader.phone.includes(q) ||
        (t.paymentUTR ?? "").toLowerCase().includes(q) ||
        t.members.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q) ||
            m.phone.includes(q)
        )
      );
    });
  }, [teams, query, filter]);

  const filteredApprovedForMatrix = useMemo(() => {
    const q = attQuery.trim().toLowerCase();
    if (!q) return approvedTeams;
    return approvedTeams.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.leader.name.toLowerCase().includes(q)
    );
  }, [approvedTeams, attQuery]);

  /* -------------------------- handlers -------------------------- */

  const handleAdminAttachProof = async (team: TeamPass, file: File) => {
    setRescanningProof((s) => ({ ...s, [team.id]: true }));
    try {
      const dataUrl = await compressPaymentScreenshot(file);
      const cleanUtr = digits(team.paymentUTR ?? "");
      let detectedUtr: string | null = null;
      let candidates: string[] = [];
      try {
        const res = await scanPaymentScreenshotForUtr(dataUrl);
        detectedUtr = res.best;
        candidates = res.candidates;
      } catch {
        /* OCR optional offline */
      }
      const verified = Boolean(detectedUtr && cleanUtr && detectedUtr === cleanUtr);
      savePaymentProofForTeam(team.id, team.paymentUTR, team.teamName, {
        dataUrl,
        detectedUtr,
        candidates,
        enteredUtr: cleanUtr,
        verified,
        checkedAt: Date.now(),
      });
      setProofTick((n) => n + 1);
      showToast(
        verified
          ? `Screenshot saved • OCR Match ✓ (${detectedUtr})`
          : detectedUtr
            ? `Screenshot saved • Detected ${detectedUtr}`
            : "Screenshot attached — click to view"
      );
    } catch {
      showToast("Could not read image file", true);
    } finally {
      setRescanningProof((s) => ({ ...s, [team.id]: false }));
    }
  };

  const handleRescanProof = async (
    teamId: string,
    utr: string | null | undefined,
    dataUrl: string
  ) => {
    setRescanningProof((s) => ({ ...s, [teamId]: true }));
    try {
      const result = await scanPaymentScreenshotForUtr(dataUrl);
      const cleanUtr = digits(utr ?? "");
      const verified = Boolean(result.best && cleanUtr && result.best === cleanUtr);
      const targetTeam = teams.find((x) => x.id === teamId);
      savePaymentProofForTeam(teamId, utr, targetTeam?.teamName, {
        dataUrl,
        detectedUtr: result.best,
        candidates: result.candidates,
        enteredUtr: cleanUtr,
        verified,
        checkedAt: Date.now(),
      });
      setProofTick((n) => n + 1);
      showToast(
        verified
          ? `OCR Match ✓ (${result.best})`
          : result.best
            ? `Detected ${result.best} — check mismatch`
            : "No 12-digit UTR found — verify visually"
      );
    } catch {
      showToast("OCR unavailable — inspect screenshot manually");
    } finally {
      setRescanningProof((s) => ({ ...s, [teamId]: false }));
    }
  };

  const saveRegWin = async (next = regWin) => {
    const res = await saveRegistrationWindowRemote(next);
    setRegWin(res.config);
    if (!res.ok) {
      showToast(
        `Saved locally, but Supabase sync failed: ${res.error ?? "run SQL migration"}`,
        true
      );
      return;
    }
    showToast(
      res.config.closed
        ? "Registration CLOSED (Hype Mode ON) — live for all visitors"
        : "Registration OPEN — live for all visitors"
    );
  };

  const updateAllotPref = (teamId: string, pref: AllotPref) => {
    const next = setAllotPref(teamId, pref);
    setAllotPrefsState({ ...next });
    showToast(
      pref === "wants_team"
        ? "Marked: Wants Team"
        : pref === "stay_solo"
          ? "Marked: Staying Solo"
          : "Marked: Pending Contact"
    );
  };

  const handleRotateDayQr = async (day: WorkshopDay) => {
    const res = await rotateDayQrNonceRemote(day);
    setQrConfig(res.config);
    if (!res.ok) {
      showToast(
        `Rotated locally to v${res.config.dayNonces[day]}, but Supabase sync failed: ${res.error ?? "run SQL migration"}`,
        true
      );
      return;
    }
    showToast(
      `Day ${day} QR rotated to v${res.config.dayNonces[day]} — synced across all devices`
    );
  };

  const handleActiveDayOverride = async (day: WorkshopDay | null) => {
    const res = await setActiveDayOverrideRemote(day);
    setQrConfig(res.config);
    if (!res.ok) {
      showToast(
        `Updated locally, but Supabase sync failed: ${res.error ?? "run SQL migration"}`,
        true
      );
      return;
    }
    showToast(
      day === null
        ? `Active QR day set to Auto (Day ${getEffectiveWorkshopDay(res.config)}) — synced`
        : `Active QR day overridden to Day ${day} — synced`
    );
  };

  const handleToggleSlot = async (team: TeamPass, slot: AttendanceSlotKey) => {
    const currentlyPresent = isSlotPresent(team.attendanceLog, slot);
    const key = `slot-${team.id}-${slot}`;
    setActionBusy((b) => ({ ...b, [key]: true }));
    const res = await markSessionAttendance(team.id, slot, !currentlyPresent);
    setActionBusy((b) => ({ ...b, [key]: false }));
    if (!res.ok) {
      showToast(res.error ?? "Could not update attendance.", true);
      return;
    }
    await refresh(true);
    showToast(
      !currentlyPresent
        ? `Marked ${team.teamName} present`
        : `Removed attendance for ${team.teamName}`
    );
  };

  const handleCreate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const errs: Record<string, string> = {};
    if (teamName.trim().length < 3) errs.teamName = "Team name (min 3 characters).";
    if (leader.name.trim().length < 3) errs.lname = "Leader name is required.";
    if (!EMAIL_RE.test(leader.email.trim())) errs.lemail = "Enter a valid email address.";
    if (!/^\d{10}$/.test(digits(leader.phone)))
      errs.lphone = "Enter a 10-digit phone number.";
    if (leader.college.trim().length < 2) errs.lcollege = "College is required.";
    if (leader.dept.trim().length < 2) errs.ldept = "Department / year is required.";

    if (
      createPayMethod === "upi" &&
      createUtr.trim() &&
      !/^\d{12}$/.test(digits(createUtr))
    ) {
      errs.createUtr = "UTR must be exactly 12 digits.";
    }

    const active = members.slice(0, memberCount);
    active.forEach((m, i) => {
      if (m.name.trim().length < 3) errs[`m${i}n`] = "Member name is required.";
      if (!EMAIL_RE.test(m.email.trim())) errs[`m${i}e`] = "Enter a valid email address.";
      if (!/^\d{10}$/.test(digits(m.phone)))
        errs[`m${i}p`] = "Enter a 10-digit phone number.";
    });

    const allEmails = [leader.email, ...active.map((m) => m.email)].map((e) =>
      e.trim().toLowerCase()
    );
    const allPhones = [leader.phone, ...active.map((m) => m.phone)].map(digits);
    if (new Set(allEmails).size !== allEmails.length)
      errs.dup = "Duplicate email within this team.";
    if (new Set(allPhones).size !== allPhones.length)
      errs.dup = "Duplicate phone number within this team.";

    if (Object.keys(errs).length) {
      setCreateErrors(errs);
      return;
    }

    const createdName = teamName.trim();
    setCreating(true);
    const res = await createTeam({
      teamName: createdName,
      leader: {
        name: leader.name.trim(),
        email: leader.email.trim(),
        phone: digits(leader.phone),
        college: leader.college.trim(),
        dept: leader.dept.trim(),
      },
      members: active.map((m) => ({
        name: m.name.trim(),
        email: m.email.trim(),
        phone: digits(m.phone),
      })),
      paymentMethod: createPayMethod,
      paymentUTR: createPayMethod === "upi" ? createUtr.trim() || null : null,
    });
    setCreating(false);

    if (!res.ok || !res.id) {
      setCreateErrors({ dup: res.error ?? "Could not create the team." });
      return;
    }

    setTeamName("");
    setLeader({ name: "", email: "", phone: "", college: "", dept: "" });
    setMembers([EMPTY, EMPTY, EMPTY]);
    setMemberCount(0);
    setCreateUtr("");
    setCreateErrors({});
    setShowCreate(false);
    await refresh(true);
    showToast(`Team "${createdName}" created — ${res.id}`);
  };

  const handleAddMember = async (teamId: string) => {
    const team = teams.find((t) => t.id === teamId);
    const form = addForms[teamId] ?? EMPTY;
    if (!team) return;
    if (team.size >= MAX_TEAM_SIZE) {
      setAddErrors((e) => ({ ...e, [teamId]: "Team is full (4 members)." }));
      return;
    }
    if (form.name.trim().length < 3) {
      setAddErrors((e) => ({ ...e, [teamId]: "Member name is required." }));
      return;
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      setAddErrors((e) => ({ ...e, [teamId]: "Enter a valid email address." }));
      return;
    }
    if (!/^\d{10}$/.test(digits(form.phone))) {
      setAddErrors((e) => ({ ...e, [teamId]: "Enter a 10-digit phone number." }));
      return;
    }

    const em = form.email.trim().toLowerCase();
    const ph = digits(form.phone);
    if (
      team.leader.email.toLowerCase() === em ||
      digits(team.leader.phone) === ph ||
      team.members.some((m) => m.email.toLowerCase() === em || digits(m.phone) === ph)
    ) {
      setAddErrors((e) => ({ ...e, [teamId]: "This person is already on this team." }));
      return;
    }

    setActionBusy((b) => ({ ...b, [`add-${teamId}`]: true }));
    const res = await addMemberToTeam(teamId, {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: ph,
    });
    setActionBusy((b) => ({ ...b, [`add-${teamId}`]: false }));

    if (!res.ok) {
      setAddErrors((e) => ({ ...e, [teamId]: res.error ?? "Could not add member." }));
      return;
    }
    setAddForms((f) => ({ ...f, [teamId]: EMPTY }));
    setAddErrors((e) => ({ ...e, [teamId]: "" }));
    await refresh(true);
    showToast(`${form.name.trim()} added to ${team.teamName}`);
  };

  const handleMoveMember = async (
    targetTeam: TeamPass,
    sourceTeam: TeamPass,
    member: Person,
    isLeader: boolean
  ) => {
    if (targetTeam.size >= MAX_TEAM_SIZE) {
      setAddErrors((e) => ({
        ...e,
        [targetTeam.id]: "Target team is already full (4 members).",
      }));
      return;
    }
    const label = isLeader
      ? `Move solo/leader "${member.name}" from "${sourceTeam.teamName}" to "${targetTeam.teamName}"?`
      : `Move "${member.name}" from "${sourceTeam.teamName}" to "${targetTeam.teamName}"?`;
    if (!window.confirm(label)) return;

    setActionBusy((b) => ({ ...b, [`move-${targetTeam.id}-${member.email}`]: true }));
    setAddErrors((e) => ({ ...e, [targetTeam.id]: "" }));

    if (isLeader) {
      if (sourceTeam.members.length > 0) {
        setActionBusy((b) => ({
          ...b,
          [`move-${targetTeam.id}-${member.email}`]: false,
        }));
        setAddErrors((e) => ({
          ...e,
          [targetTeam.id]: `Cannot move leader "${member.name}" while "${sourceTeam.teamName}" still has other members.`,
        }));
        return;
      }
      const delRes = await deleteTeam(sourceTeam.id);
      if (!delRes.ok) {
        setActionBusy((b) => ({
          ...b,
          [`move-${targetTeam.id}-${member.email}`]: false,
        }));
        setAddErrors((e) => ({
          ...e,
          [targetTeam.id]: delRes.error ?? "Could not release member from source team.",
        }));
        return;
      }
    } else {
      const rmRes = await removeMember(sourceTeam.id, member.email);
      if (!rmRes.ok) {
        setActionBusy((b) => ({
          ...b,
          [`move-${targetTeam.id}-${member.email}`]: false,
        }));
        setAddErrors((e) => ({
          ...e,
          [targetTeam.id]: rmRes.error ?? "Could not remove member from source team.",
        }));
        return;
      }
    }

    const addRes = await addMemberToTeam(targetTeam.id, member);
    setActionBusy((b) => ({ ...b, [`move-${targetTeam.id}-${member.email}`]: false }));
    if (!addRes.ok) {
      setAddErrors((e) => ({
        ...e,
        [targetTeam.id]:
          addRes.error ??
          `Removed from "${sourceTeam.teamName}", but could not add to "${targetTeam.teamName}". Please add manually.`,
      }));
      await refresh(true);
      return;
    }

    await refresh(true);
    showToast(`Assigned ${member.name} to "${targetTeam.teamName}"`);
  };

  const handleRemoveMember = async (teamId: string, email: string, name: string) => {
    if (!window.confirm(`Remove ${name} from this team?`)) return;
    setActionBusy((b) => ({ ...b, [`rm-${teamId}-${email}`]: true }));
    const res = await removeMember(teamId, email);
    setActionBusy((b) => ({ ...b, [`rm-${teamId}-${email}`]: false }));
    if (!res.ok) {
      showToast(res.error ?? "Could not remove member.", true);
      return;
    }
    await refresh(true);
    showToast(`${name} removed`);
  };

  const handlePaymentToggle = async (team: TeamPass) => {
    const next = team.paymentStatus === "verified" ? "pending" : "verified";
    setActionBusy((b) => ({ ...b, [`pay-${team.id}`]: true }));
    const res = await updatePaymentStatus(team.id, next);
    setActionBusy((b) => ({ ...b, [`pay-${team.id}`]: false }));
    if (!res.ok) {
      showToast(res.error ?? "Could not update payment status.", true);
      return;
    }
    await refresh(true);
    showToast(
      next === "verified"
        ? `Payment verified for "${team.teamName}"`
        : "Payment set to pending (hidden from Scanner)"
    );
  };

  const handleApproveTeam = async (team: TeamPass) => {
    const link = (approvalDrafts[team.id] ?? "").trim();
    let parsedLink: URL;
    try {
      parsedLink = new URL(link);
    } catch {
      setApprovalErrors((errors) => ({
        ...errors,
        [team.id]: "Enter a valid WhatsApp group invite link.",
      }));
      return;
    }
    if (parsedLink.protocol !== "https:" || parsedLink.hostname !== "chat.whatsapp.com") {
      setApprovalErrors((errors) => ({
        ...errors,
        [team.id]: "Use an https://chat.whatsapp.com/ invite link.",
      }));
      return;
    }
    if (team.paymentMethod === "upi" && !/^\d{12}$/.test(digits(team.paymentUTR ?? ""))) {
      setApprovalErrors((errors) => ({
        ...errors,
        [team.id]: "Collect a valid 12-digit UPI UTR before approving this team.",
      }));
      return;
    }

    setApprovalBusy((busy) => ({ ...busy, [team.id]: true }));
    setApprovalErrors((errors) => ({ ...errors, [team.id]: "" }));
    const result = await updateTeamApproval(team.id, true, parsedLink.href);
    setApprovalBusy((busy) => ({ ...busy, [team.id]: false }));
    if (!result.ok) {
      setApprovalErrors((errors) => ({
        ...errors,
        [team.id]: result.error ?? "Could not approve this team.",
      }));
      return;
    }
    await refresh(true);
    showToast(`Team "${team.teamName}" approved — now LIVE at Scanner!`);
  };

  const handleRevokeApproval = async (team: TeamPass) => {
    if (
      !window.confirm(
        `Revoke approval and hide "${team.teamName}" from Scanner login?`
      )
    )
      return;
    setApprovalBusy((busy) => ({ ...busy, [team.id]: true }));
    const result = await updateTeamApproval(team.id, false, null);
    setApprovalBusy((busy) => ({ ...busy, [team.id]: false }));
    if (!result.ok) {
      setApprovalErrors((errors) => ({
        ...errors,
        [team.id]: result.error ?? "Could not revoke approval.",
      }));
      return;
    }
    await refresh(true);
    showToast(`Approval revoked — "${team.teamName}" hidden from Scanner`);
  };

  const handleDeleteTeam = async (teamId: string, name: string) => {
    if (!window.confirm(`Delete team "${name}" and all its member records?`)) return;
    const res = await deleteTeam(teamId);
    if (!res.ok) {
      showToast(res.error ?? "Could not delete team.", true);
      return;
    }
    await refresh(true);
    showToast(`Team "${name}" deleted`);
  };

  const handleClearAll = async () => {
    if (!window.confirm("Delete ALL teams and registrations? This cannot be undone."))
      return;
    const res = await clearAllData();
    if (!res.ok) {
      showToast(res.error ?? "Could not clear data.", true);
      return;
    }
    await refresh(true);
    showToast("All data cleared");
  };

  const runPdfExport = (ok: boolean) =>
    showToast(
      ok
        ? "Print dialog opened — choose Save as PDF"
        : "Popup blocked — allow popups to export PDF",
      !ok
    );

  const errText = (k: string) =>
    createErrors[k] ? (
      <p className="mt-1 text-xs font-extrabold text-[#FCA5A5]">{createErrors[k]}</p>
    ) : null;

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: teams.length },
    { key: "needs-team", label: "Needs Team", count: stats.needsTeamCount },
    {
      key: "pending",
      label: "Pending",
      count: teams.length - stats.scannerReadyCount,
    },
    {
      key: "scanner-ready",
      label: "Scanner Ready",
      count: stats.scannerReadyCount,
    },
    { key: "verified", label: "Paid", count: stats.verifiedCount },
    {
      key: "cash",
      label: "Cash",
      count: teams.filter((t) => t.paymentMethod === "cash").length,
    },
    { key: "attended", label: "Attended", count: stats.attendedCount },
  ];

  const tabCls = (active: boolean) =>
    cn(
      "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-xs font-extrabold transition",
      active
        ? "border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]"
        : "border-transparent bg-transparent text-ink/70 hover:border-ink/30 hover:bg-paper hover:text-ink"
    );

  const filterBtnCls = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition",
      active
        ? "border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]"
        : "border-ink/25 bg-paper text-ink/75 hover:border-ink hover:text-ink"
    );

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
    >
      <div className="absolute inset-0 bg-[#050811]/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[1.75rem] border-2 border-ink bg-cream text-ink shadow-[8px_8px_0_#050811] sm:rounded-[1.75rem]">
        {/* sticky header */}
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b-2 border-ink bg-cream px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-leaf/15 text-leaf">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2
              id="admin-panel-title"
              className="font-display text-lg font-black text-ink sm:text-xl"
            >
              Admin Console
            </h2>
            <span className="hidden -rotate-1 sticker px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0B1020] sm:inline-flex">
              Organizer
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={refreshing}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-leaf/10 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.hash = "#scanner";
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-leaf/10"
            >
              <Barcode className="h-4 w-4" />
              <span className="hidden sm:inline">Scanner</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
            >
              <span className="hidden sm:inline">Close</span>
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 border-b-2 border-ink/20 bg-paper/60 px-4 py-2.5 sm:px-7">
          <div className="flex gap-1.5 rounded-2xl border-2 border-ink/20 bg-cream/60 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("teams")}
              className={tabCls(activeTab === "teams")}
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Teams &amp; Approvals</span>
              <span className="sm:hidden">Teams</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("attendance")}
              className={tabCls(activeTab === "attendance")}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Attendance (3 Days)</span>
              <span className="sm:hidden">Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("exports")}
              className={tabCls(activeTab === "exports")}
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exports &amp; Settings</span>
              <span className="sm:hidden">Exports</span>
            </button>
          </div>
        </div>

        {/* scrollable body */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain safe-bottom px-4 py-5 sm:px-7 sm:py-6"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <p className="text-xs font-semibold text-ink/65">
            {isSupabaseConfigured
              ? `Signed in as ${user?.email ?? "admin"} • Synced with Supabase`
              : "Local demo mode • Data stored on this device only"}
          </p>

          {loadError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border-2 border-[#FCA5A5] bg-[#7F1D1D]/45 p-4 text-sm font-semibold text-[#FFF8E7] shadow-[3px_3px_0_#050811]">
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#FCA5A5]" />
              <span>{loadError}</span>
            </div>
          )}

          {loading ? (
            <div className="mt-12 flex flex-col items-center justify-center gap-3 pb-10 text-sm font-semibold text-ink/65">
              <RefreshCw className="h-5 w-5 animate-spin text-leaf" />
              Loading registrations…
            </div>
          ) : (
            <>
              {/* Shared KPI stats */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#050811]">
                  <p className="micro-label text-ink/60">Teams</p>
                  <p className="mt-1 font-display text-2xl font-black text-ink">
                    {teams.length}
                  </p>
                  <p className="text-xs font-medium text-ink/60">
                    {stats.totalMembers} members
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#050811]">
                  <p className="micro-label text-ink/60">Scanner Ready</p>
                  <p className="mt-1 font-display text-2xl font-black text-leaf">
                    {stats.scannerReadyCount}
                  </p>
                  <p className="text-xs font-medium text-ink/60">
                    {teams.length - stats.scannerReadyCount} hidden until approved
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#050811]">
                  <p className="micro-label text-ink/60">Verified Fees</p>
                  <p className="mt-1 font-display text-2xl font-black text-ink">
                    ₹{stats.verifiedFees}
                  </p>
                  <p className="text-xs font-medium text-ink/60">of ₹{stats.totalFees}</p>
                </div>
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#050811]">
                  <p className="micro-label text-ink/60">Avg Attendance</p>
                  <p className="mt-1 font-display text-2xl font-black text-ink">
                    {stats.avgAttendance}%
                  </p>
                  <p className="text-xs font-medium text-ink/60">
                    6 sessions • 2×/day
                  </p>
                </div>
              </div>

              {/* ================== TAB 1: TEAMS & APPROVALS ================== */}
              {activeTab === "teams" && (
                <>
                  {stats.needsTeamCount > 0 && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-sun/30 px-4 py-3.5 shadow-[3px_3px_0_#050811]">
                      <div className="flex items-start gap-2.5 text-sm text-ink">
                        <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-ink" />
                        <p className="font-semibold leading-snug">
                          <span className="font-extrabold">
                            {stats.needsTeamCount} incomplete team
                            {stats.needsTeamCount > 1 ? "s" : ""}
                          </span>{" "}
                          passed the 2-hour invite window and need members assigned.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFilter(filter === "needs-team" ? "all" : "needs-team")
                        }
                        className="shrink-0 rounded-full border-2 border-ink bg-cream px-3.5 py-1.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
                      >
                        {filter === "needs-team" ? "Show All Teams" : "View Needs Team"}
                      </button>
                    </div>
                  )}

                  {/* toolbar */}
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/45" />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search team, ID, name, phone, email or UTR…"
                        aria-label="Search teams"
                        className={cn(inputCls(), "pl-10")}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreate((v) => !v)}
                      className={cn(
                        "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-ink px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#050811] transition",
                        showCreate
                          ? "bg-leaf text-[#0B1020] hover:bg-leaf-deep"
                          : "bg-paper text-ink hover:bg-pink hover:text-[#0B1020]"
                      )}
                    >
                      <UserPlus className="h-4 w-4" />
                      {showCreate ? "Hide Form" : "New Team"}
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {filters.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setFilter(f.key)}
                        className={filterBtnCls(filter === f.key)}
                      >
                        {f.label}
                        <span className="opacity-75">{f.count}</span>
                      </button>
                    ))}
                  </div>

                  {showCreate && (
                    <form
                      onSubmit={handleCreate}
                      noValidate
                      className="mt-5 rounded-2xl border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_#050811]"
                    >
                      <h3 className="flex items-center gap-2 font-display text-base font-black text-ink">
                        <UserPlus className="h-4.5 w-4.5 text-leaf" />
                        Create a Walk-In Team
                      </h3>

                      <div className="mt-4 space-y-3">
                        <div>
                          <input
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            placeholder="Team name"
                            className={inputCls(createErrors.teamName)}
                          />
                          {errText("teamName")}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <input
                              value={leader.name}
                              onChange={(e) =>
                                setLeader({ ...leader, name: e.target.value })
                              }
                              placeholder="Leader full name"
                              className={inputCls(createErrors.lname)}
                            />
                            {errText("lname")}
                          </div>
                          <div>
                            <input
                              value={leader.email}
                              onChange={(e) =>
                                setLeader({ ...leader, email: e.target.value })
                              }
                              placeholder="Leader email"
                              className={inputCls(createErrors.lemail)}
                            />
                            {errText("lemail")}
                          </div>
                          <div>
                            <input
                              value={leader.phone}
                              onChange={(e) =>
                                setLeader({
                                  ...leader,
                                  phone: digits(e.target.value).slice(0, 10),
                                })
                              }
                              placeholder="Leader phone (10-digit)"
                              inputMode="numeric"
                              className={inputCls(createErrors.lphone)}
                            />
                            {errText("lphone")}
                          </div>
                          <div>
                            <input
                              value={leader.college}
                              onChange={(e) =>
                                setLeader({ ...leader, college: e.target.value })
                              }
                              placeholder="College / institution"
                              className={inputCls(createErrors.lcollege)}
                            />
                            {errText("lcollege")}
                          </div>
                          <div className="sm:col-span-2">
                            <input
                              value={leader.dept}
                              onChange={(e) =>
                                setLeader({ ...leader, dept: e.target.value })
                              }
                              placeholder="Department / year"
                              className={inputCls(createErrors.ldept)}
                            />
                            {errText("ldept")}
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <p className="mb-1.5 micro-label text-ink/60">
                              Payment Method
                            </p>
                            <div className="flex gap-2">
                              {(["cash", "upi"] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setCreatePayMethod(m)}
                                  className={cn(
                                    "flex-1 rounded-xl border-2 py-2 text-[11px] font-extrabold uppercase tracking-wider shadow-[2px_2px_0_#050811] transition",
                                    createPayMethod === m
                                      ? "border-ink bg-leaf text-[#0B1020]"
                                      : "border-ink/25 bg-cream text-ink/75 hover:border-ink hover:text-ink"
                                  )}
                                >
                                  {m}
                                </button>
                              ))}
                            </div>
                          </div>
                          {createPayMethod === "upi" && (
                            <div>
                              <p className="mb-1.5 micro-label text-ink/60">
                                UTR — 12 Digits (optional, {digits(createUtr).length}/12)
                              </p>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={12}
                                pattern="[0-9]{12}"
                                value={createUtr}
                                onChange={(e) =>
                                  setCreateUtr(digits(e.target.value).slice(0, 12))
                                }
                                placeholder="12-digit UTR number"
                                className={cn(
                                  inputCls(createErrors.createUtr),
                                  "font-mono tracking-wider"
                                )}
                              />
                              {errText("createUtr")}
                            </div>
                          )}
                        </div>

                        <div>
                          <p className="mb-1.5 micro-label text-ink/60">Extra members</p>
                          <div className="flex gap-2">
                            {[0, 1, 2, 3].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setMemberCount(n)}
                                className={cn(
                                  "h-9 w-11 rounded-xl border-2 font-display text-sm font-extrabold shadow-[2px_2px_0_#050811] transition",
                                  memberCount === n
                                    ? "border-ink bg-leaf text-[#0B1020]"
                                    : "border-ink/25 bg-cream text-ink/75 hover:border-ink hover:text-ink"
                                )}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>

                        {members.slice(0, memberCount).map((m, i) => (
                          <div key={i} className="grid gap-2.5 sm:grid-cols-3">
                            <div>
                              <input
                                value={m.name}
                                onChange={(e) =>
                                  setMembers(
                                    members.map((x, xi) =>
                                      xi === i ? { ...x, name: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder={`Member ${i + 2} name`}
                                className={inputCls(createErrors[`m${i}n`])}
                              />
                              {errText(`m${i}n`)}
                            </div>
                            <div>
                              <input
                                value={m.email}
                                onChange={(e) =>
                                  setMembers(
                                    members.map((x, xi) =>
                                      xi === i ? { ...x, email: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder={`Member ${i + 2} email`}
                                className={inputCls(createErrors[`m${i}e`])}
                              />
                              {errText(`m${i}e`)}
                            </div>
                            <div>
                              <input
                                value={m.phone}
                                onChange={(e) =>
                                  setMembers(
                                    members.map((x, xi) =>
                                      xi === i
                                        ? {
                                            ...x,
                                            phone: digits(e.target.value).slice(0, 10),
                                          }
                                        : x
                                    )
                                  )
                                }
                                placeholder={`Member ${i + 2} phone`}
                                inputMode="numeric"
                                className={inputCls(createErrors[`m${i}p`])}
                              />
                              {errText(`m${i}p`)}
                            </div>
                          </div>
                        ))}

                        {createErrors.dup && (
                          <p className="flex items-start gap-2 text-sm font-extrabold text-[#FCA5A5]">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                            {createErrors.dup}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={creating}
                          className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-6 py-3.5 text-sm font-extrabold text-[#0B1020] shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#050811] disabled:cursor-wait disabled:opacity-70"
                        >
                          <Check className="h-4 w-4" strokeWidth={3} />
                          {creating ? "Creating…" : "Create Team"}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Team list */}
                  <div className="mt-6">
                    <h3 className="flex items-center gap-2 font-display text-base font-black text-ink">
                      <Users className="h-4.5 w-4.5 text-leaf" />
                      Teams ({filteredTeams.length}
                      {filteredTeams.length !== teams.length ? ` of ${teams.length}` : ""})
                    </h3>

                    {filteredTeams.length === 0 ? (
                      <p className="mt-4 rounded-2xl border-2 border-dashed border-ink/30 bg-paper p-8 text-center text-sm font-medium text-ink/65">
                        {teams.length === 0
                          ? "No teams yet. Registrations will appear here automatically."
                          : "No teams match your search or filter."}
                      </p>
                    ) : (
                      <div className="mt-4 space-y-4">
                        {filteredTeams.map((t) => {
                          const form = addForms[t.id] ?? EMPTY;
                          const full = t.size >= MAX_TEAM_SIZE;
                          const readyForScanner = isTeamFullyApproved(t);
                          const attCount = getAttendanceCount(t.attendanceLog);
                          return (
                            <div
                              key={t.id}
                              className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[4px_4px_0_#050811] sm:p-5"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-display text-base font-black text-ink">
                                      {t.teamName}
                                    </p>
                                    <span
                                      className={cn(
                                        "rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                                        readyForScanner
                                          ? "border-leaf bg-leaf text-[#0B1020]"
                                          : "border-ink/25 bg-cream text-ink/70"
                                      )}
                                    >
                                      {readyForScanner
                                        ? "Live at Scanner"
                                        : "Hidden at Scanner"}
                                    </span>
                                    {needsAdminAssignment(t) ? (
                                      <span className="rounded-full border border-ink bg-sun px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">
                                        Needs Assignment • {MAX_TEAM_SIZE - t.size} open
                                      </span>
                                    ) : isTeamIncomplete(t.size) ? (
                                      <span className="rounded-full border border-leaf/40 bg-leaf/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                                        Forming ({adminWindowTimeLeft(t.createdAt)} left)
                                      </span>
                                    ) : null}
                                    {attCount > 0 && (
                                      <span className="rounded-full border border-ink bg-sun px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">
                                        {attCount}/6 Sessions
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 font-mono text-xs font-bold text-[#F5C518]">
                                    {t.id}
                                    <span className="ml-2 font-sans font-semibold text-ink/60">
                                      {t.size}/{MAX_TEAM_SIZE} seats • ₹{t.total} •{" "}
                                      {(t.paymentMethod ?? "upi").toUpperCase()}
                                    </span>
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteTeam(t.id, t.teamName)}
                                    aria-label={`Delete team ${t.teamName}`}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink/25 text-ink/65 transition hover:border-red-600 hover:bg-red-50 hover:text-[#FCA5A5]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              <ul className="mt-4 space-y-1.5 text-sm">
                                <li className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full border border-ink/30 bg-leaf/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                                    Leader
                                  </span>
                                  <span className="min-w-0 flex-1 break-all font-medium text-ink">
                                    {t.leader.name} • {t.leader.email} • {t.leader.phone}
                                  </span>
                                </li>
                                <li className="pl-16 text-xs font-medium text-ink/60">
                                  {t.leader.college} • {t.leader.dept}
                                </li>
                                {t.members.map((m, i) => (
                                  <li
                                    key={`${m.email}-${i}`}
                                    className="flex items-center gap-2"
                                  >
                                    <span className="rounded-full border border-ink/25 bg-cream px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink/70">
                                      M{i + 2}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-medium text-ink/85">
                                      {m.name} • {m.email} • {m.phone}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleRemoveMember(t.id, m.email, m.name)
                                      }
                                      disabled={actionBusy[`rm-${t.id}-${m.email}`]}
                                      aria-label={`Remove ${m.name}`}
                                      className="shrink-0 rounded-full p-1 text-ink/50 transition hover:bg-red-50 hover:text-[#FCA5A5] disabled:opacity-50"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </li>
                                ))}
                              </ul>

                              {/* payment + approval */}
                              <div className="mt-4 border-t border-ink/20 pt-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-xs font-medium text-ink/75">
                                    <span className="font-extrabold text-ink">Payment: </span>
                                    {t.paymentMethod === "cash"
                                      ? "Cash at venue"
                                      : t.paymentUTR
                                        ? `UTR ${t.paymentUTR}`
                                        : "No UTR submitted"}
                                    {t.paymentMethod !== "cash" &&
                                      (() => {
                                        const proof = getPaymentProof(
                                          t.id,
                                          t.paymentUTR,
                                          t.teamName
                                        );
                                        if (!proof) {
                                          return (
                                            <span className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#FFF8E7]/25 bg-[#0B1020]/40 px-2.5 py-2 text-[11px] text-[#FFF8E7]/65">
                                              <span className="inline-flex items-center gap-1.5">
                                                <Image className="h-3.5 w-3.5 text-[#F5C518]" />
                                                No screenshot on this device
                                              </span>
                                              <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#22D3EE]/50 bg-[#102436] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#22D3EE] transition hover:bg-[#22D3EE] hover:text-[#0B1020]">
                                                <Upload className="h-3 w-3" />
                                                Attach Proof
                                                <input
                                                  type="file"
                                                  accept="image/*"
                                                  className="sr-only"
                                                  onChange={(e) => {
                                                    const f = e.target.files?.[0];
                                                    if (f) void handleAdminAttachProof(t, f);
                                                    e.target.value = "";
                                                  }}
                                                />
                                              </label>
                                            </span>
                                          );
                                        }
                                        const cleanEntered = digits(t.paymentUTR ?? "");
                                        const isMatch = Boolean(
                                          proof.detectedUtr &&
                                            cleanEntered &&
                                            proof.detectedUtr === cleanEntered
                                        );
                                        return (
                                          <span className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[#FFF8E7]/20 bg-[#0B1020]/60 p-2">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setProofLightbox({
                                                  src: proof.dataUrl,
                                                  teamName: t.teamName,
                                                  utr: t.paymentUTR,
                                                })
                                              }
                                              className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#FFF8E7]/30"
                                              title="View payment screenshot"
                                            >
                                              <img
                                                src={proof.dataUrl}
                                                alt={`Payment proof for ${t.teamName}`}
                                                className="h-full w-full object-cover transition group-hover:scale-105"
                                              />
                                            </button>
                                            <span className="min-w-0 flex-1 text-[11px] leading-snug">
                                              {isMatch ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B1020]">
                                                  <CheckCircle2 className="h-3 w-3" />
                                                  OCR UTR Match
                                                </span>
                                              ) : proof.detectedUtr ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5D5D] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B1020]">
                                                  <AlertCircle className="h-3 w-3" />
                                                  Mismatch: {proof.detectedUtr}
                                                </span>
                                              ) : (
                                                <span className="inline-flex items-center gap-1 rounded-full border border-[#F5C518]/60 bg-[#F5C518]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                                                  <Image className="h-3 w-3" />
                                                  Verify Manually
                                                </span>
                                              )}
                                              <span className="mt-1 block">
                                                <button
                                                  type="button"
                                                  disabled={rescanningProof[t.id]}
                                                  onClick={() =>
                                                    void handleRescanProof(
                                                      t.id,
                                                      t.paymentUTR,
                                                      proof.dataUrl
                                                    )
                                                  }
                                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#22D3EE] underline decoration-[#22D3EE]/50 hover:text-[#FFF8E7] disabled:opacity-50"
                                                >
                                                  <ScanLine className="h-3 w-3" />
                                                  {rescanningProof[t.id]
                                                    ? "Scanning…"
                                                    : "Re-scan UTR (OCR)"}
                                                </button>
                                              </span>
                                            </span>
                                          </span>
                                        );
                                      })()}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void handlePaymentToggle(t)}
                                    disabled={actionBusy[`pay-${t.id}`]}
                                    className={cn(
                                      "rounded-full border-2 px-3 py-1 text-[11px] font-extrabold transition disabled:opacity-60",
                                      t.paymentStatus === "verified"
                                        ? "border-leaf bg-leaf/15 text-[#F5C518] hover:bg-leaf/25"
                                        : "border-ink/30 bg-cream text-ink/80 hover:border-leaf hover:text-[#F5C518]"
                                    )}
                                  >
                                    {t.paymentStatus === "verified"
                                      ? "Payment Verified"
                                      : "Mark Verified"}
                                  </button>
                                </div>

                                <input
                                  type="url"
                                  value={approvalDrafts[t.id] ?? ""}
                                  onChange={(event) =>
                                    setApprovalDrafts((drafts) => ({
                                      ...drafts,
                                      [t.id]: event.target.value,
                                    }))
                                  }
                                  placeholder="https://chat.whatsapp.com/..."
                                  aria-label={`WhatsApp group invite for ${t.teamName}`}
                                  className={`${inputCls()} mt-3`}
                                />
                                {approvalErrors[t.id] && (
                                  <p className="mt-1.5 text-xs font-extrabold text-[#FCA5A5]">
                                    {approvalErrors[t.id]}
                                  </p>
                                )}
                                <div className="mt-3 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void handleApproveTeam(t)}
                                    disabled={approvalBusy[t.id]}
                                    className="rounded-full border-2 border-ink bg-pink px-4 py-2 text-[11px] font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70"
                                  >
                                    {approvalBusy[t.id]
                                      ? "Saving…"
                                      : t.approved
                                        ? "Save Group Link"
                                        : "Approve & Enable Scanner"}
                                  </button>
                                  {t.approved && (
                                    <button
                                      type="button"
                                      onClick={() => void handleRevokeApproval(t)}
                                      disabled={approvalBusy[t.id]}
                                      className="rounded-full border-2 border-ink bg-cream px-4 py-2 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-red-50 hover:text-[#FCA5A5] disabled:opacity-70"
                                    >
                                      Revoke Approval
                                    </button>
                                  )}
                                </div>
                              </div>

                              {!full && (
                                <div className="mt-4 border-t border-ink/20 pt-4">
                                  <div className="grid gap-2 sm:grid-cols-3">
                                    <input
                                      value={form.name}
                                      onChange={(e) =>
                                        setAddForms({
                                          ...addForms,
                                          [t.id]: { ...form, name: e.target.value },
                                        })
                                      }
                                      placeholder="New member name"
                                      className={inputCls()}
                                    />
                                    <input
                                      value={form.email}
                                      onChange={(e) =>
                                        setAddForms({
                                          ...addForms,
                                          [t.id]: { ...form, email: e.target.value },
                                        })
                                      }
                                      placeholder="Email"
                                      className={inputCls()}
                                    />
                                    <input
                                      value={form.phone}
                                      onChange={(e) =>
                                        setAddForms({
                                          ...addForms,
                                          [t.id]: {
                                            ...form,
                                            phone: digits(e.target.value).slice(0, 10),
                                          },
                                        })
                                      }
                                      placeholder="Phone (10-digit)"
                                      inputMode="numeric"
                                      className={inputCls()}
                                    />
                                  </div>
                                  {addErrors[t.id] && (
                                    <p className="mt-1.5 text-xs font-extrabold text-[#FCA5A5]">
                                      {addErrors[t.id]}
                                    </p>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void handleAddMember(t.id)}
                                    disabled={actionBusy[`add-${t.id}`]}
                                    className="mt-2.5 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-2 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-leaf/15 disabled:opacity-70"
                                  >
                                    <UserPlus className="h-3.5 w-3.5" />
                                    Add Member
                                  </button>
                                  {(() => {
                                    const assignable = teams.flatMap((srcTeam) => {
                                      if (
                                        srcTeam.id === t.id ||
                                        !isTeamIncomplete(srcTeam.size)
                                      )
                                        return [];
                                      const items: {
                                        source: TeamPass;
                                        person: Person;
                                        isLeader: boolean;
                                      }[] = [];
                                      if (srcTeam.members.length === 0) {
                                        items.push({
                                          source: srcTeam,
                                          person: {
                                            name: srcTeam.leader.name,
                                            email: srcTeam.leader.email,
                                            phone: srcTeam.leader.phone,
                                          },
                                          isLeader: true,
                                        });
                                      } else {
                                        srcTeam.members.forEach((mem) =>
                                          items.push({
                                            source: srcTeam,
                                            person: mem,
                                            isLeader: false,
                                          })
                                        );
                                      }
                                      return items;
                                    });
                                    if (assignable.length === 0) return null;
                                    return (
                                      <>
                                        <div className="mt-3 rounded-xl border border-[#22D3EE]/50 bg-[#102436]/90 p-3">
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#22D3EE]">
                                              2-Hour Follow-up Status
                                            </p>
                                            <a
                                              href={buildOutreachWhatsAppUrl(
                                                t.leader.phone,
                                                t.leader.name,
                                                t.teamName
                                              )}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex items-center gap-1.5 rounded-full border border-[#0B1020] bg-[#25D366] px-3 py-1 text-[11px] font-extrabold text-[#0B1020] transition hover:brightness-110"
                                            >
                                              <MessageCircle className="h-3 w-3" />
                                              WhatsApp Leader
                                            </a>
                                          </div>
                                          <div className="mt-2 flex flex-wrap gap-1.5">
                                            {(
                                              [
                                                ["pending", "Pending Contact"],
                                                ["wants_team", "Wants Team"],
                                                ["stay_solo", "Staying Solo"],
                                              ] as [AllotPref, string][]
                                            ).map(([val, lbl]) => {
                                              const active =
                                                (allotPrefs[t.id] ?? "pending") === val;
                                              return (
                                                <button
                                                  key={val}
                                                  type="button"
                                                  onClick={() => updateAllotPref(t.id, val)}
                                                  className={cn(
                                                    "rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider transition",
                                                    active
                                                      ? val === "wants_team"
                                                        ? "border-[#22D3EE] bg-[#22D3EE] text-[#0B1020]"
                                                        : val === "stay_solo"
                                                          ? "border-[#F5C518] bg-[#F5C518] text-[#0B1020]"
                                                          : "border-[#FFF8E7] bg-[#FFF8E7] text-[#0B1020]"
                                                      : "border-[#FFF8E7]/25 bg-[#0B1020]/50 text-[#FFF8E7]/75 hover:border-[#FFF8E7]/60"
                                                  )}
                                                >
                                                  {lbl}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                        <div className="mt-3 rounded-xl border border-ink/20 bg-cream/80 p-3">
                                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink/65">
                                            Quick-assign from other incomplete teams
                                          </p>
                                          <div className="mt-2 flex flex-wrap gap-1.5">
                                            {assignable.map(({ source, person, isLeader }) => (
                                              <button
                                                key={`${source.id}-${person.email}`}
                                                type="button"
                                                disabled={
                                                  actionBusy[`move-${t.id}-${person.email}`]
                                                }
                                                onClick={() =>
                                                  void handleMoveMember(
                                                    t,
                                                    source,
                                                    person,
                                                    isLeader
                                                  )
                                                }
                                                className="inline-flex items-center gap-1 rounded-full border border-ink/30 bg-paper px-2.5 py-1 text-[11px] font-bold text-ink transition hover:border-leaf hover:bg-leaf/15 disabled:opacity-50"
                                              >
                                                <UserPlus className="h-3 w-3 text-leaf" />
                                                {person.name}
                                                <span className="text-ink/55">
                                                  ({source.teamName}
                                                  {isLeader ? " • solo" : ""})
                                                </span>
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </>
                                    );
                                  })()}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* =============== TAB 2: ATTENDANCE (3 DAYS × 2/DAY) =============== */}
              {activeTab === "attendance" && (
                <div className="mt-5 space-y-5">
                  {/* Daily QR Anti-Cheat Rotation Control */}
                  <div className="rounded-2xl border-2 border-[#F5C518]/60 bg-[#10172B] p-4 shadow-[4px_4px_0_#050811] sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#0B1020] bg-[#F5C518] text-[#0B1020]">
                          <Lock className="h-4.5 w-4.5" />
                        </span>
                        <div>
                          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#FFF8E7]">
                            Daily QR Anti-Cheat Control
                          </p>
                          <p className="text-[11px] font-semibold text-[#FFF8E7]/70">
                            Active QR Day:{" "}
                            <strong className="text-[#F5C518]">
                              Day {getEffectiveWorkshopDay(qrConfig)}
                            </strong>{" "}
                            ({qrConfig.activeDayOverride ? "Admin Override" : "Auto by IST Date"})
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {([null, 1, 2, 3] as (WorkshopDay | null)[]).map((d) => {
                          const active = qrConfig.activeDayOverride === d;
                          return (
                            <button
                              key={d === null ? "auto" : d}
                              type="button"
                              onClick={() => handleActiveDayOverride(d)}
                              className={cn(
                                "rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider transition",
                                active
                                  ? "border-[#0B1020] bg-[#22D3EE] text-[#0B1020]"
                                  : "border-[#FFF8E7]/25 bg-[#0B1020]/60 text-[#FFF8E7]/80 hover:border-[#22D3EE]"
                              )}
                            >
                              {d === null ? "Auto" : `Day ${d}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      {([1, 2, 3] as WorkshopDay[]).map((d) => (
                        <div
                          key={d}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#FFF8E7]/15 bg-[#0B1020]/60 px-3 py-2.5"
                        >
                          <div>
                            <p className="text-xs font-extrabold text-[#FFF8E7]">
                              Day {d} Key
                            </p>
                            <p className="font-mono text-[10px] font-bold text-[#22D3EE]">
                              v{qrConfig.dayNonces[d]}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRotateDayQr(d)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#F5C518]/60 bg-[#F5C518]/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518] transition hover:bg-[#F5C518] hover:text-[#0B1020]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Rotate
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Per-Session Summary KPIs */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    {ATTENDANCE_SLOTS.map((s) => {
                      const count = approvedTeams.filter((t) =>
                        isSlotPresent(t.attendanceLog, s.key)
                      ).length;
                      return (
                        <div
                          key={s.key}
                          className="rounded-xl border-2 border-ink bg-paper p-3 text-center shadow-[2px_2px_0_#050811]"
                        >
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink/60">
                            {s.label}
                          </p>
                          <p className="mt-1 font-display text-lg font-black text-ink">
                            {count}
                            <span className="text-xs font-semibold text-ink/50">
                              /{approvedTeams.length}
                            </span>
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Search + quick exports */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
                      <input
                        value={attQuery}
                        onChange={(e) => setAttQuery(e.target.value)}
                        placeholder="Search approved team in matrix…"
                        className={cn(inputCls(), "py-2.5 pl-9 text-xs")}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        exportAttendanceCsv(
                          approvedTeams,
                          "engineer-mode-3day-attendance.csv"
                        )
                      }
                      disabled={approvedTeams.length === 0}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-pink px-4 py-2 text-xs font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runPdfExport(
                          exportAttendancePdf(
                            approvedTeams,
                            "Engineer Mode 2.0 — 3-Day Attendance Matrix"
                          )
                        )
                      }
                      disabled={approvedTeams.length === 0}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-[#22D3EE] px-4 py-2 text-xs font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] disabled:opacity-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  </div>

                  {/* Interactive Matrix */}
                  {filteredApprovedForMatrix.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-ink/30 bg-paper p-8 text-center text-sm font-semibold text-ink/70">
                      {approvedTeams.length === 0
                        ? "No fully approved teams yet. Approve teams & verify payments in the Teams tab to unlock Scanner visibility and attendance tracking."
                        : "No approved teams match your search."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border-2 border-ink bg-paper shadow-[4px_4px_0_#050811]">
                      <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b-2 border-ink bg-cream text-[10px] font-extrabold uppercase tracking-wider text-ink/75">
                            <th className="px-4 py-3">Approved Team</th>
                            {ATTENDANCE_SLOTS.map((s) => (
                              <th key={s.key} className="px-2 py-3 text-center">
                                D{s.day} • {s.shortLabel}
                                <span className="block font-normal normal-case opacity-70">
                                  {s.dateLabel}
                                </span>
                              </th>
                            ))}
                            <th className="px-3 py-3 text-center">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredApprovedForMatrix.map((t) => {
                            const count = getAttendanceCount(t.attendanceLog);
                            return (
                              <tr
                                key={t.id}
                                className="border-b border-ink/15 last:border-b-0"
                              >
                                <td className="px-4 py-3">
                                  <p className="font-black text-ink">{t.teamName}</p>
                                  <p className="font-mono text-[10px] text-[#F5C518]">
                                    {t.id}
                                    <span className="ml-1.5 font-sans text-ink/60">
                                      • {t.leader.name}
                                    </span>
                                  </p>
                                </td>
                                {ATTENDANCE_SLOTS.map((s) => {
                                  const present = isSlotPresent(t.attendanceLog, s.key);
                                  const busy = actionBusy[`slot-${t.id}-${s.key}`];
                                  return (
                                    <td key={s.key} className="px-2 py-3 text-center">
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleToggleSlot(t, s.key)}
                                        title={
                                          present && t.attendanceLog?.[s.key]
                                            ? `Present (${fmtIST(t.attendanceLog[s.key])}) — click to undo`
                                            : `Click to mark ${t.teamName} present for ${s.label}`
                                        }
                                        className={cn(
                                          "inline-flex h-8 w-8 items-center justify-center rounded-lg border-2 text-xs font-black transition disabled:opacity-50",
                                          present
                                            ? "border-ink bg-leaf text-[#0B1020] hover:bg-leaf/80"
                                            : "border-ink/25 bg-cream text-ink/40 hover:border-leaf hover:text-ink"
                                        )}
                                      >
                                        {present ? "✓" : "·"}
                                      </button>
                                    </td>
                                  );
                                })}
                                <td className="px-3 py-3 text-center font-mono font-bold text-[#F5C518]">
                                  {count}/6
                                  <span className="block text-[9px] font-normal text-ink/60">
                                    {getAttendancePercent(t.attendanceLog)}%
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* =============== TAB 3: EXPORTS & SETTINGS =============== */}
              {activeTab === "exports" && (
                <div className="mt-5 space-y-5">
                  {/* Export Cards */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="flex flex-col justify-between rounded-2xl border-2 border-ink bg-paper p-4 shadow-[4px_4px_0_#050811]">
                      <div>
                        <p className="font-display text-sm font-black text-ink">
                          Full Registrations
                        </p>
                        <p className="mt-1 text-xs text-ink/65">
                          All {teams.length} teams, participant details, payment UTR/OCR,
                          approval &amp; 6-session attendance.
                        </p>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            exportRegistrationsCsv(teams, allotPrefs);
                            showToast("Registrations exported as CSV");
                          }}
                          disabled={teams.length === 0}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border-2 border-ink bg-pink px-3 py-2 text-[11px] font-extrabold text-[#0B1020] disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runPdfExport(exportRegistrationsPdf(teams, allotPrefs))
                          }
                          disabled={teams.length === 0}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border-2 border-ink bg-[#22D3EE] px-3 py-2 text-[11px] font-extrabold text-[#0B1020] disabled:opacity-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border-2 border-ink bg-paper p-4 shadow-[4px_4px_0_#050811]">
                      <div>
                        <p className="font-display text-sm font-black text-ink">
                          3-Day Attendance Matrix
                        </p>
                        <p className="mt-1 text-xs text-ink/65">
                          Day 1–3 AM/PM check-ins, timestamps, total sessions (/6) &amp;
                          attendance % for approved teams.
                        </p>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            exportAttendanceCsv(approvedTeams);
                            showToast("Attendance exported as CSV");
                          }}
                          disabled={approvedTeams.length === 0}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border-2 border-ink bg-pink px-3 py-2 text-[11px] font-extrabold text-[#0B1020] disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runPdfExport(exportAttendancePdf(approvedTeams))
                          }
                          disabled={approvedTeams.length === 0}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border-2 border-ink bg-[#22D3EE] px-3 py-2 text-[11px] font-extrabold text-[#0B1020] disabled:opacity-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border-2 border-ink bg-paper p-4 shadow-[4px_4px_0_#050811]">
                      <div>
                        <p className="font-display text-sm font-black text-ink">
                          Scanner-Ready Roster
                        </p>
                        <p className="mt-1 text-xs text-ink/65">
                          Only {approvedTeams.length} fully approved &amp; payment-verified
                          teams visible at Scanner login.
                        </p>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            exportRegistrationsCsv(
                              approvedTeams,
                              allotPrefs,
                              "engineer-mode-approved-roster.csv"
                            );
                            showToast("Approved roster exported as CSV");
                          }}
                          disabled={approvedTeams.length === 0}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border-2 border-ink bg-pink px-3 py-2 text-[11px] font-extrabold text-[#0B1020] disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          CSV
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runPdfExport(
                              exportRegistrationsPdf(
                                approvedTeams,
                                allotPrefs,
                                "Engineer Mode 2.0 — Approved Roster (Scanner Ready)"
                              )
                            )
                          }
                          disabled={approvedTeams.length === 0}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border-2 border-ink bg-[#22D3EE] px-3 py-2 text-[11px] font-extrabold text-[#0B1020] disabled:opacity-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          PDF
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Registration Window / Hype Mode Control */}
                  <div className="rounded-2xl border-2 border-[#F5C518]/60 bg-[#10172B] p-4 shadow-[4px_4px_0_#050811] sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#0B1020]",
                            regWin.closed
                              ? "bg-[#FF5D5D] text-[#0B1020]"
                              : "bg-[#10B981] text-[#0B1020]"
                          )}
                        >
                          {regWin.closed ? (
                            <Lock className="h-4.5 w-4.5" />
                          ) : (
                            <Sparkles className="h-4.5 w-4.5" />
                          )}
                        </span>
                        <div>
                          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#FFF8E7]">
                            Registration Window
                          </p>
                          <p className="text-[11px] font-semibold text-[#FFF8E7]/70">
                            {regWin.closed
                              ? "CLOSED • Visitors see Hype / Opening Soon screen"
                              : "OPEN • Visitors can register teams normally"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => saveRegWin({ ...regWin, closed: !regWin.closed })}
                        className={cn(
                          "min-h-[40px] rounded-full border-2 border-[#0B1020] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-[2px_2px_0_#050811] transition",
                          regWin.closed
                            ? "bg-[#10B981] text-[#0B1020] hover:brightness-110"
                            : "bg-[#FF5D5D] text-[#0B1020] hover:brightness-110"
                        )}
                      >
                        {regWin.closed ? "Re-open Registration" : "Close for Hype"}
                      </button>
                    </div>

                    {/* Always-visible WhatsApp Community Link (works when OPEN or CLOSED) */}
                    <div className="mt-4 border-t border-[#FFF8E7]/15 pt-4">
                      <label className="block">
                        <span className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#25D366]">
                          <MessageCircle className="h-3.5 w-3.5" />
                          Open WhatsApp Community Link (for Updates Button)
                        </span>
                        <input
                          type="url"
                          value={regWin.communityUrl}
                          onChange={(e) =>
                            setRegWin((p) => ({ ...p, communityUrl: e.target.value }))
                          }
                          placeholder="https://chat.whatsapp.com/..."
                          className={inputCls()}
                        />
                      </label>
                      <p className="mt-1 text-[11px] text-[#FFF8E7]/60">
                        Shown on the Hero, Registration card, and Hype Mode countdown screen so
                        visitors can join for drop alerts and updates.
                      </p>
                      {!regWin.closed && (
                        <button
                          type="button"
                          onClick={() => void saveRegWin(regWin)}
                          className="mt-3 min-h-[42px] w-full rounded-xl border-2 border-[#0B1020] bg-[#25D366] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#062b16] shadow-[3px_3px_0_#050811] transition hover:brightness-110 sm:w-auto sm:px-6"
                        >
                          Save Community Link
                        </button>
                      )}
                    </div>

                    {regWin.closed && (
                      <div className="mt-4 grid gap-3 border-t border-[#FFF8E7]/15 pt-4 sm:grid-cols-2">
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5C518]">
                            Hype Headline
                          </span>
                          <input
                            value={regWin.headline}
                            onChange={(e) =>
                              setRegWin((p) => ({ ...p, headline: e.target.value }))
                            }
                            placeholder="Registrations Opening Soon"
                            className={inputCls()}
                          />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F5C518]">
                            Hype Message
                          </span>
                          <input
                            value={regWin.subtext}
                            onChange={(e) =>
                              setRegWin((p) => ({ ...p, subtext: e.target.value }))
                            }
                            placeholder="Limited seats drop shortly..."
                            className={inputCls()}
                          />
                        </label>
                        <div className="sm:col-span-2">
                          <span className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#22D3EE]">
                            Countdown Target — When Registration Opens (Optional)
                          </span>
                          {(() => {
                            const [datePart = "", timePart = ""] = (regWin.opensAt || "").split("T");
                            const pad2 = (n: number) => String(n).padStart(2, "0");
                            const toLocalVal = (d: Date) =>
                              `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
                            const updateDate = (nextDate: string) => {
                              if (!nextDate) {
                                setRegWin((p) => ({ ...p, opensAt: "" }));
                                return;
                              }
                              setRegWin((p) => ({
                                ...p,
                                opensAt: `${nextDate}T${timePart || "10:00"}`,
                              }));
                            };
                            const updateTime = (nextTime: string) => {
                              const baseDate =
                                datePart ||
                                (() => {
                                  const d = new Date();
                                  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
                                })();
                              if (!nextTime) return;
                              setRegWin((p) => ({ ...p, opensAt: `${baseDate}T${nextTime}` }));
                            };
                            const setPresetHours = (hours: number) => {
                              const d = new Date(Date.now() + hours * 3600000);
                              d.setSeconds(0, 0);
                              setRegWin((p) => ({ ...p, opensAt: toLocalVal(d) }));
                            };
                            const setTomorrow10 = () => {
                              const d = new Date();
                              d.setDate(d.getDate() + 1);
                              d.setHours(10, 0, 0, 0);
                              setRegWin((p) => ({ ...p, opensAt: toLocalVal(d) }));
                            };
                            return (
                              <div className="space-y-2.5">
                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                  <input
                                    type="date"
                                    aria-label="Countdown opening date"
                                    value={datePart}
                                    onChange={(e) => updateDate(e.target.value)}
                                    style={{ colorScheme: "dark" }}
                                    className={cn(inputCls(), "min-h-[44px]")}
                                  />
                                  <input
                                    type="time"
                                    aria-label="Countdown opening time"
                                    value={timePart.slice(0, 5)}
                                    onChange={(e) => updateTime(e.target.value)}
                                    style={{ colorScheme: "dark" }}
                                    className={cn(inputCls(), "min-h-[44px]")}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[
                                    ["+2 hrs", () => setPresetHours(2)],
                                    ["+6 hrs", () => setPresetHours(6)],
                                    ["Tomorrow 10 AM", setTomorrow10],
                                  ].map(([label, fn]) => (
                                    <button
                                      key={label as string}
                                      type="button"
                                      onClick={fn as () => void}
                                      className="rounded-full border border-[#22D3EE]/50 bg-[#102436] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#22D3EE] transition hover:bg-[#22D3EE] hover:text-[#0B1020]"
                                    >
                                      {label as string}
                                    </button>
                                  ))}
                                  {regWin.opensAt && (
                                    <button
                                      type="button"
                                      onClick={() => setRegWin((p) => ({ ...p, opensAt: "" }))}
                                      className="rounded-full border border-[#FFF8E7]/25 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FFF8E7]/70 hover:border-[#FF5D5D] hover:text-[#FF5D5D]"
                                    >
                                      Clear
                                    </button>
                                  )}
                                </div>
                                {regWin.opensAt && !Number.isNaN(new Date(regWin.opensAt).getTime()) && (
                                  <p className="text-[11px] font-semibold text-[#10B981]">
                                    Opening at:{" "}
                                    {new Date(regWin.opensAt).toLocaleString("en-IN", {
                                      dateStyle: "medium",
                                      timeStyle: "short",
                                    })}
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        <div className="sm:col-span-2">
                          <button
                            type="button"
                            onClick={() => void saveRegWin(regWin)}
                            className="min-h-[44px] w-full rounded-xl border-2 border-[#0B1020] bg-[#F5C518] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#0B1020] shadow-[3px_3px_0_#050811] transition hover:bg-[#F9D448]"
                          >
                            Save Hype &amp; Community Settings
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Danger zone & sign out */}
                  <div className="flex flex-col gap-2.5 border-t-2 border-ink/20 pt-5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => void handleClearAll()}
                      disabled={teams.length === 0}
                      className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#FCA5A5] bg-[#7F1D1D]/50 px-5 py-3 text-sm font-extrabold text-[#FFF8E7] shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-[#991B1B] disabled:opacity-45"
                    >
                      <Trash2 className="h-4 w-4" />
                      Clear All Data
                    </button>
                    {isSupabaseConfigured && (
                      <button
                        type="button"
                        onClick={async () => {
                          await signOut();
                          onClose();
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-paper px-5 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-leaf/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[110] -translate-x-1/2">
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-extrabold shadow-[4px_4px_0_#050811]",
                toastError
                  ? "border-red-700 bg-red-50 text-red-800"
                  : "border-ink bg-leaf text-[#0B1020]"
              )}
            >
              {toastError ? (
                <AlertCircle className="h-4 w-4" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(
    <>
      {modal}
      {proofLightbox && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#050811]/90 p-4 backdrop-blur-sm"
          onClick={() => setProofLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-lg overflow-hidden rounded-2xl border-2 border-[#F5C518] bg-[#141B34] p-4 shadow-[8px_8px_0_#050811]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-black text-[#FFF8E7]">
                  {proofLightbox.teamName}
                </p>
                {proofLightbox.utr && (
                  <p className="font-mono text-xs font-bold text-[#22D3EE]">
                    Entered UTR: {proofLightbox.utr}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setProofLightbox(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#FFF8E7]/30 bg-[#0B1020] text-[#FFF8E7] hover:border-[#F5C518]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={proofLightbox.src}
              alt={`Payment screenshot for ${proofLightbox.teamName}`}
              className="max-h-[70dvh] w-full rounded-xl bg-black/40 object-contain"
            />
          </div>
        </div>
      )}
    </>,
    document.body
  );
}

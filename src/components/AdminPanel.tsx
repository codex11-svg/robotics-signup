import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Barcode,
  Check,
  Download,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { MAX_TEAM_SIZE } from "../data/workshop";
import {
  addMemberToTeam,
  clearAllData,
  createTeam,
  deleteTeam,
  fetchTeamsResult,
  markAttendance,
  removeMember,
  updatePaymentStatus,
  updateTeamApproval,
  type Person,
  type TeamPass,
} from "../lib/db";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { downloadText } from "../hooks";
import { cn } from "../utils/cn";
import { buildCsv, excelText, fmtCsvDateIST, type CsvCell } from "../utils/csv";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, "");
const EMPTY: Person = { name: "", email: "", phone: "" };

type FilterKey = "all" | "pending" | "approved" | "verified" | "cash" | "attended";

const inputCls = (err?: string) =>
  cn(
    "w-full rounded-xl border-2 bg-paper px-4 py-3 text-[15px] text-ink placeholder:text-ink/40 transition focus:outline-none focus:ring-2",
    err
      ? "border-red-600 focus:border-red-600 focus:ring-red-600/20"
      : "border-ink/25 focus:border-leaf focus:ring-leaf/20"
  );

const fmtIST = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "";

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const { user, signOut } = useAuth();

  const [teams, setTeams] = useState<TeamPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastError, setToastError] = useState(false);

  /* search / filter */
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [showCreate, setShowCreate] = useState(false);

  /* create-team form */
  const [teamName, setTeamName] = useState("");
  const [leader, setLeader] = useState({ name: "", email: "", phone: "", college: "", dept: "" });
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

  const showToast = (msg: string, isError = false) => {
    setToastError(isError);
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const refresh = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    const { teams: data, error } = await fetchTeamsResult();
    if (error) {
      setLoadError(error);
    } else {
      setTeams(data);
      setApprovalDrafts(Object.fromEntries(data.map((t) => [t.id, t.whatsappGroupLink ?? ""])));
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void refresh(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const totalMembers = teams.reduce((acc, t) => acc + t.size, 0);
    const approvedCount = teams.filter((t) => t.approved).length;
    const verifiedCount = teams.filter((t) => t.paymentStatus === "verified").length;
    const attendedCount = teams.filter((t) => t.attended).length;
    const totalFees = teams.reduce((acc, t) => acc + t.total, 0);
    const verifiedFees = teams
      .filter((t) => t.paymentStatus === "verified")
      .reduce((acc, t) => acc + t.total, 0);
    return {
      totalMembers,
      approvedCount,
      verifiedCount,
      attendedCount,
      totalFees,
      verifiedFees,
    };
  }, [teams]);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      if (filter === "pending" && t.approved) return false;
      if (filter === "approved" && !t.approved) return false;
      if (filter === "verified" && t.paymentStatus !== "verified") return false;
      if (filter === "cash" && t.paymentMethod !== "cash") return false;
      if (filter === "attended" && !t.attended) return false;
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

  /* --------------------------- create team --------------------------- */

  const handleCreate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const errs: Record<string, string> = {};
    if (teamName.trim().length < 3) errs.teamName = "Team name (min 3 characters).";
    if (leader.name.trim().length < 3) errs.lname = "Leader name is required.";
    if (!EMAIL_RE.test(leader.email.trim())) errs.lemail = "Enter a valid email address.";
    if (!/^\d{10}$/.test(digits(leader.phone))) errs.lphone = "Enter a 10-digit phone number.";
    if (leader.college.trim().length < 2) errs.lcollege = "College is required.";
    if (leader.dept.trim().length < 2) errs.ldept = "Department / year is required.";

    if (createPayMethod === "upi" && createUtr.trim() && !/^\d{12}$/.test(digits(createUtr))) {
      errs.createUtr = "UTR must be exactly 12 digits.";
    }

    const active = members.slice(0, memberCount);
    active.forEach((m, i) => {
      if (m.name.trim().length < 3) errs[`m${i}n`] = "Member name is required.";
      if (!EMAIL_RE.test(m.email.trim())) errs[`m${i}e`] = "Enter a valid email address.";
      if (!/^\d{10}$/.test(digits(m.phone))) errs[`m${i}p`] = "Enter a 10-digit phone number.";
    });

    const allEmails = [leader.email, ...active.map((m) => m.email)].map((e) => e.trim().toLowerCase());
    const allPhones = [leader.phone, ...active.map((m) => m.phone)].map(digits);
    if (new Set(allEmails).size !== allEmails.length) errs.dup = "Duplicate email within this team.";
    if (new Set(allPhones).size !== allPhones.length) errs.dup = "Duplicate phone number within this team.";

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

  /* --------------------------- add member ---------------------------- */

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

  /* -------------------------- remove member -------------------------- */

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

  /* ------------------------- payment toggle -------------------------- */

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
    showToast(next === "verified" ? `Payment verified for "${team.teamName}"` : "Payment set to pending");
  };

  /* --------------------------- check in ------------------------------ */

  const handleMarkAttendance = async (team: TeamPass) => {
    setActionBusy((b) => ({ ...b, [`att-${team.id}`]: true }));
    const res = await markAttendance(team.id);
    setActionBusy((b) => ({ ...b, [`att-${team.id}`]: false }));
    if (!res.ok) {
      showToast(res.error ?? "Could not mark attendance.", true);
      return;
    }
    await refresh(true);
    showToast(`Checked in "${team.teamName}"`);
  };

  /* ---------------------- approve / revoke --------------------------- */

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
    showToast(`Team "${team.teamName}" approved & WhatsApp link shared`);
  };

  const handleRevokeApproval = async (team: TeamPass) => {
    if (!window.confirm(`Revoke approval and WhatsApp access for "${team.teamName}"?`)) return;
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
    showToast(`Approval revoked for "${team.teamName}"`);
  };

  /* ---------------------------- delete team --------------------------- */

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

  /* ------------------------------ export ------------------------------ */

  const exportCSV = () => {
    const headers = [
      "Team ID",
      "Team Name",
      "Registered At (IST)",
      "Role",
      "Participant Name",
      "Email",
      "Phone",
      "College",
      "Department / Year",
      "Team Size",
      "Total Fee (INR)",
      "Payment Method",
      "Payment UTR (12-digit)",
      "Payment Status",
      "Approved",
      "WhatsApp Group Link",
      "Attended",
      "Checked In At (IST)",
    ];
    const rows: CsvCell[][] = [];
    teams.forEach((t) => {
      const common: CsvCell[] = [
        t.size,
        t.total,
        (t.paymentMethod ?? "upi").toUpperCase(),
        excelText(t.paymentUTR),
        t.paymentStatus.toUpperCase(),
        t.approved ? "Yes" : "No",
        t.whatsappGroupLink ?? "",
        t.attended ? "Yes" : "No",
        fmtCsvDateIST(t.attendedAt),
      ];
      rows.push([
        t.id,
        t.teamName,
        fmtCsvDateIST(t.createdAt),
        "Leader",
        t.leader.name,
        t.leader.email,
        excelText(t.leader.phone),
        t.leader.college,
        t.leader.dept,
        ...common,
      ]);
      t.members.forEach((m, i) =>
        rows.push([
          t.id,
          t.teamName,
          fmtCsvDateIST(t.createdAt),
          `Member ${i + 2}`,
          m.name,
          m.email,
          excelText(m.phone),
          t.leader.college,
          "",
          ...common,
        ])
      );
    });
    const csv = buildCsv(headers, rows);
    downloadText("engineer-mode-registrations.csv", csv, "text/csv;charset=utf-8");
    showToast("Registrations exported as CSV");
  };

  const handleClearAll = async () => {
    if (!window.confirm("Delete ALL teams and registrations? This cannot be undone.")) return;
    const res = await clearAllData();
    if (!res.ok) {
      showToast(res.error ?? "Could not clear data.", true);
      return;
    }
    await refresh(true);
    showToast("All data cleared");
  };

  const errText = (k: string) =>
    createErrors[k] ? (
      <p className="mt-1 text-xs font-extrabold text-red-700">{createErrors[k]}</p>
    ) : null;

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: teams.length },
    { key: "pending", label: "Pending", count: teams.length - stats.approvedCount },
    { key: "approved", label: "Approved", count: stats.approvedCount },
    { key: "verified", label: "Paid", count: stats.verifiedCount },
    { key: "cash", label: "Cash", count: teams.filter((t) => t.paymentMethod === "cash").length },
    { key: "attended", label: "Attended", count: stats.attendedCount },
  ];

  const filterBtnCls = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition",
      active
        ? "border-ink bg-leaf text-cream shadow-[2px_2px_0_#0c2b1b]"
        : "border-ink/25 bg-paper text-ink/75 hover:border-ink hover:text-ink"
    );

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
    >
      <div className="absolute inset-0 bg-ink/80" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[1.75rem] border-2 border-ink bg-cream text-ink shadow-[8px_8px_0_#0c2b1b] sm:rounded-[1.75rem]">
        {/* sticky header */}
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b-2 border-ink bg-cream px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-leaf/15 text-leaf">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2 id="admin-panel-title" className="font-display text-lg font-black text-ink sm:text-xl">
              Admin Console
            </h2>
            <span className="hidden -rotate-1 sticker px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink sm:inline-flex">
              Organizer
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={refreshing}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:bg-leaf/10 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                window.location.hash = "#scanner";
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:bg-leaf/10"
            >
              <Barcode className="h-4 w-4" />
              <span className="hidden sm:inline">Scanner</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:bg-pink"
            >
              <span className="hidden sm:inline">Close</span>
              <X className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <p className="text-xs font-semibold text-ink/65">
            {isSupabaseConfigured
              ? `Signed in as ${user?.email ?? "admin"} • Synced with Supabase`
              : "Local demo mode • Data stored on this device only"}
          </p>

          {loadError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border-2 border-red-600 bg-red-50 p-4 text-sm font-semibold text-red-800 shadow-[3px_3px_0_#0c2b1b]">
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-600" />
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
              {/* KPI stats */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#0c2b1b]">
                  <p className="micro-label text-ink/60">Teams</p>
                  <p className="mt-1 font-display text-2xl font-black text-ink">{teams.length}</p>
                  <p className="text-xs font-medium text-ink/60">{stats.totalMembers} members</p>
                </div>
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#0c2b1b]">
                  <p className="micro-label text-ink/60">Approved</p>
                  <p className="mt-1 font-display text-2xl font-black text-leaf">
                    {stats.approvedCount}
                  </p>
                  <p className="text-xs font-medium text-ink/60">
                    {teams.length - stats.approvedCount} pending
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#0c2b1b]">
                  <p className="micro-label text-ink/60">Verified</p>
                  <p className="mt-1 font-display text-2xl font-black text-ink">
                    ₹{stats.verifiedFees}
                  </p>
                  <p className="text-xs font-medium text-ink/60">of ₹{stats.totalFees}</p>
                </div>
                <div className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[3px_3px_0_#0c2b1b]">
                  <p className="micro-label text-ink/60">Checked In</p>
                  <p className="mt-1 font-display text-2xl font-black text-ink">
                    {stats.attendedCount}
                  </p>
                  <p className="text-xs font-medium text-ink/60">of {teams.length} teams</p>
                </div>
              </div>

              {/* toolbar: search + create toggle */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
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
                    "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-ink px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#0c2b1b] transition",
                    showCreate
                      ? "bg-leaf text-cream hover:bg-leaf-deep"
                      : "bg-paper text-ink hover:bg-pink"
                  )}
                >
                  <UserPlus className="h-4 w-4" />
                  {showCreate ? "Hide Form" : "New Team"}
                </button>
              </div>

              {/* filter pills */}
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

              {/* ------------------------- create team ------------------------- */}
              {showCreate && (
                <form
                  onSubmit={handleCreate}
                  noValidate
                  className="mt-5 rounded-2xl border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_#0c2b1b]"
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
                          onChange={(e) => setLeader({ ...leader, name: e.target.value })}
                          placeholder="Leader full name"
                          className={inputCls(createErrors.lname)}
                        />
                        {errText("lname")}
                      </div>
                      <div>
                        <input
                          value={leader.email}
                          onChange={(e) => setLeader({ ...leader, email: e.target.value })}
                          placeholder="Leader email"
                          className={inputCls(createErrors.lemail)}
                        />
                        {errText("lemail")}
                      </div>
                      <div>
                        <input
                          value={leader.phone}
                          onChange={(e) =>
                            setLeader({ ...leader, phone: digits(e.target.value).slice(0, 10) })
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
                          onChange={(e) => setLeader({ ...leader, college: e.target.value })}
                          placeholder="College / institution"
                          className={inputCls(createErrors.lcollege)}
                        />
                        {errText("lcollege")}
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          value={leader.dept}
                          onChange={(e) => setLeader({ ...leader, dept: e.target.value })}
                          placeholder="Department / year"
                          className={inputCls(createErrors.ldept)}
                        />
                        {errText("ldept")}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1.5 micro-label text-ink/60">Payment Method</p>
                        <div className="flex gap-2">
                          {(["cash", "upi"] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setCreatePayMethod(m)}
                              className={cn(
                                "flex-1 rounded-xl border-2 py-2 text-[11px] font-extrabold uppercase tracking-wider shadow-[2px_2px_0_#0c2b1b] transition",
                                createPayMethod === m
                                  ? "border-ink bg-leaf text-cream"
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
                            className={cn(inputCls(createErrors.createUtr), "font-mono tracking-wider")}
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
                              "h-9 w-11 rounded-xl border-2 font-display text-sm font-extrabold shadow-[2px_2px_0_#0c2b1b] transition",
                              memberCount === n
                                ? "border-ink bg-leaf text-cream"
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
                                    ? { ...x, phone: digits(e.target.value).slice(0, 10) }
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
                      <p className="flex items-start gap-2 text-sm font-extrabold text-red-700">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        {createErrors.dup}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={creating}
                      className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-6 py-3.5 text-sm font-extrabold text-ink shadow-[4px_4px_0_#0c2b1b] transition hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#0c2b1b] disabled:cursor-wait disabled:opacity-70"
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                      {creating ? "Creating…" : "Create Team"}
                    </button>
                  </div>
                </form>
              )}

              {/* --------------------------- team list -------------------------- */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-display text-base font-black text-ink">
                    <Users className="h-4.5 w-4.5 text-leaf" />
                    Teams ({filteredTeams.length}
                    {filteredTeams.length !== teams.length ? ` of ${teams.length}` : ""})
                  </h3>
                </div>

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
                      return (
                        <div
                          key={t.id}
                          className="rounded-2xl border-2 border-ink bg-paper p-4 shadow-[4px_4px_0_#0c2b1b] sm:p-5"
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
                                    t.approved
                                      ? "border-leaf bg-leaf/15 text-leaf-deep"
                                      : "border-ink/25 bg-cream text-ink/65"
                                  )}
                                >
                                  {t.approved ? "Approved" : "Pending"}
                                </span>
                                {t.attended && (
                                  <span className="rounded-full border border-ink bg-sun px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">
                                    Checked In
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 font-mono text-xs font-bold text-leaf-deep">
                                {t.id}
                                <span className="ml-2 font-sans font-semibold text-ink/60">
                                  {t.size}/{MAX_TEAM_SIZE} seats • ₹{t.total} •{" "}
                                  {(t.paymentMethod ?? "upi").toUpperCase()}
                                </span>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {!t.attended && (
                                <button
                                  type="button"
                                  onClick={() => void handleMarkAttendance(t)}
                                  disabled={actionBusy[`att-${t.id}`]}
                                  className="rounded-full border-2 border-ink bg-cream px-3 py-1 text-[11px] font-extrabold text-ink transition hover:bg-leaf hover:text-cream disabled:opacity-60"
                                >
                                  Check In
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteTeam(t.id, t.teamName)}
                                aria-label={`Delete team ${t.teamName}`}
                                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink/25 text-ink/65 transition hover:border-red-600 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <ul className="mt-4 space-y-1.5 text-sm">
                            <li className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-ink/30 bg-leaf/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-leaf-deep">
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
                              <li key={`${m.email}-${i}`} className="flex items-center gap-2">
                                <span className="rounded-full border border-ink/25 bg-cream px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink/70">
                                  M{i + 2}
                                </span>
                                <span className="min-w-0 flex-1 truncate font-medium text-ink/85">
                                  {m.name} • {m.email} • {m.phone}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveMember(t.id, m.email, m.name)}
                                  disabled={actionBusy[`rm-${t.id}-${m.email}`]}
                                  aria-label={`Remove ${m.name}`}
                                  className="shrink-0 rounded-full p-1 text-ink/50 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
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
                                {t.attended && t.attendedAt && (
                                  <span className="ml-2 text-ink/60">
                                    • Checked in {fmtIST(t.attendedAt)}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void handlePaymentToggle(t)}
                                disabled={actionBusy[`pay-${t.id}`]}
                                className={cn(
                                  "rounded-full border-2 px-3 py-1 text-[11px] font-extrabold transition disabled:opacity-60",
                                  t.paymentStatus === "verified"
                                    ? "border-leaf bg-leaf/15 text-leaf-deep hover:bg-leaf/25"
                                    : "border-ink/30 bg-cream text-ink/80 hover:border-leaf hover:text-leaf-deep"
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
                              <p className="mt-1.5 text-xs font-extrabold text-red-700">
                                {approvalErrors[t.id]}
                              </p>
                            )}
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => void handleApproveTeam(t)}
                                disabled={approvalBusy[t.id]}
                                className="rounded-full border-2 border-ink bg-pink px-4 py-2 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-70"
                              >
                                {approvalBusy[t.id]
                                  ? "Saving…"
                                  : t.approved
                                    ? "Save Group Link"
                                    : "Approve & Share Link"}
                              </button>
                              {t.approved && (
                                <button
                                  type="button"
                                  onClick={() => void handleRevokeApproval(t)}
                                  disabled={approvalBusy[t.id]}
                                  className="rounded-full border-2 border-ink bg-cream px-4 py-2 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:bg-red-50 hover:text-red-700 disabled:opacity-70"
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
                                <p className="mt-1.5 text-xs font-extrabold text-red-700">
                                  {addErrors[t.id]}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleAddMember(t.id)}
                                disabled={actionBusy[`add-${t.id}`]}
                                className="mt-2.5 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-2 text-xs font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:bg-leaf/15 disabled:opacity-70"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                Add Member
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ----------------------------- footer actions ----------------------------- */}
              <div className="mt-8 flex flex-col gap-2.5 border-t-2 border-ink/20 pt-5 sm:flex-row">
                <button
                  type="button"
                  onClick={exportCSV}
                  disabled={teams.length === 0}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border-2 border-ink bg-pink px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Export Full CSV
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearAll()}
                  disabled={teams.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-red-600 bg-red-50 px-4 py-3 text-sm font-extrabold text-red-700 shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-0.5 hover:bg-red-100 disabled:opacity-45"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear All
                </button>
                {isSupabaseConfigured && (
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      onClose();
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-paper px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-0.5 hover:bg-leaf/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[110] -translate-x-1/2">
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-extrabold shadow-[4px_4px_0_#0c2b1b]",
                toastError
                  ? "border-red-700 bg-red-50 text-red-800"
                  : "border-ink bg-leaf text-cream"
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

  return createPortal(modal, document.body);
}

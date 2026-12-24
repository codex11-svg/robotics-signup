import { useEffect, useMemo, useState } from "react";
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, "");
const EMPTY: Person = { name: "", email: "", phone: "" };

type FilterKey = "all" | "pending" | "approved" | "verified" | "cash" | "attended";

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15";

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
    if (team.paymentMethod === "upi" && !team.paymentUTR) {
      setApprovalErrors((errors) => ({
        ...errors,
        [team.id]: "Collect the UPI payment UTR before approving this team.",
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
    const rows: string[][] = [
      [
        "Team ID",
        "Team Name",
        "Role",
        "Name",
        "Email",
        "Phone",
        "College",
        "Dept",
        "Team Size",
        "Total Fee (INR)",
        "Payment Method",
        "Payment UTR",
        "Payment Status",
        "Approved",
        "WhatsApp Link",
        "Attended",
        "Attended At",
      ],
    ];
    teams.forEach((t) => {
      const common = [
        String(t.size),
        String(t.total),
        t.paymentMethod ?? "upi",
        t.paymentUTR ?? "",
        t.paymentStatus,
        t.approved ? "Yes" : "No",
        t.whatsappGroupLink ?? "",
        t.attended ? "Yes" : "No",
        t.attendedAt ?? "",
      ];
      rows.push([
        t.id,
        t.teamName,
        "Leader",
        t.leader.name,
        t.leader.email,
        t.leader.phone,
        t.leader.college,
        t.leader.dept,
        ...common,
      ]);
      t.members.forEach((m, i) =>
        rows.push([t.id, t.teamName, `Member ${i + 2}`, m.name, m.email, m.phone, "", "", ...common])
      );
    });
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    downloadText("engineer-mode-registrations.csv", csv, "text/csv");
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
    createErrors[k] ? <p className="mt-1 text-xs text-red-300">{createErrors[k]}</p> : null;

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: teams.length },
    { key: "pending", label: "Pending", count: teams.length - stats.approvedCount },
    { key: "approved", label: "Approved", count: stats.approvedCount },
    { key: "verified", label: "Paid", count: stats.verifiedCount },
    { key: "cash", label: "Cash", count: teams.filter((t) => t.paymentMethod === "cash").length },
    { key: "attended", label: "Attended", count: stats.attendedCount },
  ];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
    >
      <div className="absolute inset-0 bg-obsidian/85 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-3xl animate-pop overflow-y-auto rounded-t-3xl border border-white/12 bg-ink p-5 sm:rounded-3xl sm:p-7">
        <button
          onClick={onClose}
          aria-label="Close admin panel"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-400 transition hover:border-white/25 hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* header */}
        <div className="flex flex-wrap items-center gap-2.5 pr-10">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <h2 id="admin-panel-title" className="font-display text-xl font-bold text-white">
            Admin Console
          </h2>
          <span className="rounded-full border border-brand/40 bg-brand/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-brand">
            Organizer
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-accent/50 hover:text-accent disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => (window.location.hash = "#scanner")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-accent/50 hover:text-accent"
            >
              <Barcode className="h-3.5 w-3.5" />
              Scanner
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          {isSupabaseConfigured
            ? `Signed in as ${user?.email ?? "admin"} • Synced with Supabase`
            : "Local demo mode • Data stored on this device only"}
        </p>

        {loadError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-400/40 bg-red-400/10 p-4 text-sm text-red-200">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {loading ? (
          <div className="mt-12 flex flex-col items-center justify-center gap-3 pb-8 text-sm text-slate-400">
            <RefreshCw className="h-5 w-5 animate-spin text-accent" />
            Loading registrations…
          </div>
        ) : (
          <>
            {/* KPI stats */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="micro-label text-slate-500">Teams</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">{teams.length}</p>
                <p className="text-[11px] text-slate-400">{stats.totalMembers} members</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="micro-label text-slate-500">Approved</p>
                <p className="mt-1 font-display text-2xl font-bold text-accent">
                  {stats.approvedCount}
                </p>
                <p className="text-[11px] text-slate-400">
                  {teams.length - stats.approvedCount} pending
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="micro-label text-slate-500">Verified</p>
                <p className="mt-1 font-display text-2xl font-bold text-brand">
                  ₹{stats.verifiedFees}
                </p>
                <p className="text-[11px] text-slate-400">of ₹{stats.totalFees}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="micro-label text-slate-500">Checked In</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">
                  {stats.attendedCount}
                </p>
                <p className="text-[11px] text-slate-400">of {teams.length} teams</p>
              </div>
            </div>

            {/* toolbar: search + create toggle */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search team, ID, name, phone, email or UTR…"
                  aria-label="Search teams"
                  className={cn(inputCls, "pl-10")}
                />
              </div>
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className={cn(
                  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition",
                  showCreate
                    ? "border-accent/60 bg-accent/10 text-accent"
                    : "border-white/12 text-white hover:border-accent/50 hover:text-accent"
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
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition",
                    filter === f.key
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-white/10 text-slate-400 hover:border-white/25 hover:text-white"
                  )}
                >
                  {f.label}
                  <span className="opacity-70">{f.count}</span>
                </button>
              ))}
            </div>

            {/* ------------------------- create team ------------------------- */}
            {showCreate && (
              <form
                onSubmit={handleCreate}
                noValidate
                className="mt-5 rounded-2xl border border-accent/25 bg-accent/[0.03] p-5"
              >
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                  <UserPlus className="h-4.5 w-4.5 text-accent" />
                  Create a Walk-In Team
                </h3>

                <div className="mt-4 space-y-3">
                  <div>
                    <input
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Team name"
                      className={inputCls}
                    />
                    {errText("teamName")}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <input
                        value={leader.name}
                        onChange={(e) => setLeader({ ...leader, name: e.target.value })}
                        placeholder="Leader full name"
                        className={inputCls}
                      />
                      {errText("lname")}
                    </div>
                    <div>
                      <input
                        value={leader.email}
                        onChange={(e) => setLeader({ ...leader, email: e.target.value })}
                        placeholder="Leader email"
                        className={inputCls}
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
                        className={inputCls}
                      />
                      {errText("lphone")}
                    </div>
                    <div>
                      <input
                        value={leader.college}
                        onChange={(e) => setLeader({ ...leader, college: e.target.value })}
                        placeholder="College / institution"
                        className={inputCls}
                      />
                      {errText("lcollege")}
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        value={leader.dept}
                        onChange={(e) => setLeader({ ...leader, dept: e.target.value })}
                        placeholder="Department / year"
                        className={inputCls}
                      />
                      {errText("ldept")}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                        Payment Method
                      </p>
                      <div className="flex gap-2">
                        {(["cash", "upi"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setCreatePayMethod(m)}
                            className={cn(
                              "flex-1 rounded-xl border py-2 text-xs font-bold uppercase tracking-wider transition",
                              createPayMethod === m
                                ? "border-brand bg-brand/15 text-brand"
                                : "border-white/10 text-slate-400 hover:border-white/25"
                            )}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                    {createPayMethod === "upi" && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                          UTR (optional)
                        </p>
                        <input
                          value={createUtr}
                          onChange={(e) => setCreateUtr(e.target.value)}
                          placeholder="UPI Transaction Ref"
                          className={inputCls}
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                      Extra members
                    </p>
                    <div className="flex gap-2">
                      {[0, 1, 2, 3].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setMemberCount(n)}
                          className={cn(
                            "h-9 w-11 rounded-xl border font-display text-sm font-bold transition",
                            memberCount === n
                              ? "border-brand bg-brand text-obsidian"
                              : "border-white/10 text-slate-300 hover:border-white/25"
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
                              members.map((x, xi) => (xi === i ? { ...x, name: e.target.value } : x))
                            )
                          }
                          placeholder={`Member ${i + 2} name`}
                          className={inputCls}
                        />
                        {errText(`m${i}n`)}
                      </div>
                      <div>
                        <input
                          value={m.email}
                          onChange={(e) =>
                            setMembers(
                              members.map((x, xi) => (xi === i ? { ...x, email: e.target.value } : x))
                            )
                          }
                          placeholder={`Member ${i + 2} email`}
                          className={inputCls}
                        />
                        {errText(`m${i}e`)}
                      </div>
                      <div>
                        <input
                          value={m.phone}
                          onChange={(e) =>
                            setMembers(
                              members.map((x, xi) =>
                                xi === i ? { ...x, phone: digits(e.target.value).slice(0, 10) } : x
                              )
                            )
                          }
                          placeholder={`Member ${i + 2} phone`}
                          inputMode="numeric"
                          className={inputCls}
                        />
                        {errText(`m${i}p`)}
                      </div>
                    </div>
                  ))}

                  {createErrors.dup && (
                    <p className="flex items-start gap-2 text-sm text-red-300">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {createErrors.dup}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={creating}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-4 py-3 text-sm font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-70"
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
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                  <Users className="h-4.5 w-4.5 text-accent" />
                  Teams ({filteredTeams.length}
                  {filteredTeams.length !== teams.length ? ` of ${teams.length}` : ""})
                </h3>
              </div>

              {filteredTeams.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-white/10 bg-white/[0.02] p-6 text-center text-sm text-slate-400">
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
                        className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 transition hover:border-white/20 sm:p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-base font-bold text-white">
                                {t.teamName}
                              </p>
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                                  t.approved
                                    ? "bg-emerald-400/15 text-emerald-300"
                                    : "bg-white/5 text-slate-400"
                                )}
                              >
                                {t.approved ? "Approved" : "Pending"}
                              </span>
                              {t.attended && (
                                <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent">
                                  Checked In
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-[11px] text-accent">
                              {t.id}
                              <span className="ml-2 font-sans text-slate-500">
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
                                className="rounded-full border border-white/12 px-2.5 py-1 text-[11px] font-bold text-slate-200 transition hover:border-accent/50 hover:text-accent disabled:opacity-60"
                              >
                                Check In
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDeleteTeam(t.id, t.teamName)}
                              aria-label={`Delete team ${t.teamName}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-slate-500 transition hover:border-red-400/50 hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <ul className="mt-4 space-y-1.5 text-sm">
                          <li className="flex flex-wrap items-center gap-2 text-slate-200">
                            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent">
                              Leader
                            </span>
                            <span className="min-w-0 flex-1 break-all">
                              {t.leader.name} • {t.leader.email} • {t.leader.phone}
                            </span>
                          </li>
                          <li className="pl-14 text-xs text-slate-500">
                            {t.leader.college} • {t.leader.dept}
                          </li>
                          {t.members.map((m, i) => (
                            <li key={`${m.email}-${i}`} className="flex items-center gap-2 text-slate-400">
                              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                M{i + 2}
                              </span>
                              <span className="min-w-0 flex-1 truncate">
                                {m.name} • {m.email} • {m.phone}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleRemoveMember(t.id, m.email, m.name)}
                                disabled={actionBusy[`rm-${t.id}-${m.email}`]}
                                aria-label={`Remove ${m.name}`}
                                className="shrink-0 text-slate-600 transition hover:text-red-300 disabled:opacity-50"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </li>
                          ))}
                        </ul>

                        {/* payment + approval */}
                        <div className="mt-4 border-t border-white/8 pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-slate-300">
                              <span className="font-bold text-white">Payment: </span>
                              {t.paymentMethod === "cash"
                                ? "Cash at venue"
                                : t.paymentUTR
                                ? `UTR ${t.paymentUTR}`
                                : "No UTR submitted"}
                              {t.attended && t.attendedAt && (
                                <span className="ml-2 text-slate-500">
                                  • Checked in {fmtIST(t.attendedAt)}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void handlePaymentToggle(t)}
                              disabled={actionBusy[`pay-${t.id}`]}
                              className={cn(
                                "rounded-full border px-3 py-1 text-[11px] font-bold transition disabled:opacity-60",
                                t.paymentStatus === "verified"
                                  ? "border-brand/40 bg-brand/15 text-brand hover:border-white/25 hover:text-slate-200"
                                  : "border-white/15 text-slate-300 hover:border-brand/50 hover:text-brand"
                              )}
                            >
                              {t.paymentStatus === "verified" ? "Payment Verified" : "Mark Verified"}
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
                            className={`${inputCls} mt-3`}
                          />
                          {approvalErrors[t.id] && (
                            <p className="mt-1.5 text-xs text-red-300">{approvalErrors[t.id]}</p>
                          )}
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => void handleApproveTeam(t)}
                              disabled={approvalBusy[t.id]}
                              className="rounded-full bg-brand px-4 py-2 text-xs font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-60"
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
                                className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-slate-300 transition hover:border-red-400/50 hover:text-red-300 disabled:opacity-60"
                              >
                                Revoke Approval
                              </button>
                            )}
                          </div>
                        </div>

                        {!full && (
                          <div className="mt-4 border-t border-white/8 pt-4">
                            <div className="grid gap-2 sm:grid-cols-3">
                              <input
                                value={form.name}
                                onChange={(e) =>
                                  setAddForms({ ...addForms, [t.id]: { ...form, name: e.target.value } })
                                }
                                placeholder="New member name"
                                className={inputCls}
                              />
                              <input
                                value={form.email}
                                onChange={(e) =>
                                  setAddForms({ ...addForms, [t.id]: { ...form, email: e.target.value } })
                                }
                                placeholder="Email"
                                className={inputCls}
                              />
                              <input
                                value={form.phone}
                                onChange={(e) =>
                                  setAddForms({
                                    ...addForms,
                                    [t.id]: { ...form, phone: digits(e.target.value).slice(0, 10) },
                                  })
                                }
                                placeholder="Phone (10-digit)"
                                inputMode="numeric"
                                className={inputCls}
                              />
                            </div>
                            {addErrors[t.id] && (
                              <p className="mt-1.5 text-xs text-red-300">{addErrors[t.id]}</p>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleAddMember(t.id)}
                              disabled={actionBusy[`add-${t.id}`]}
                              className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white transition hover:border-accent/50 hover:text-accent disabled:opacity-60"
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
            <div className="mt-8 flex flex-col gap-2.5 border-t border-white/10 pt-5 sm:flex-row">
              <button
                type="button"
                onClick={exportCSV}
                disabled={teams.length === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 py-3 text-sm font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Export Full CSV
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                disabled={teams.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-red-400/30 px-4 py-3 text-sm font-bold text-red-300 transition hover:bg-red-400/10 disabled:opacity-40"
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
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-3 text-sm font-bold text-white transition hover:border-white/30"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              )}
            </div>
          </>
        )}

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[80] -translate-x-1/2">
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border bg-obsidian/95 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_30px_rgba(0,0,0,0.5)] backdrop-blur",
                toastError ? "border-red-400/50" : "border-accent/40"
              )}
            >
              {toastError ? (
                <AlertCircle className="h-4 w-4 text-red-300" />
              ) : (
                <Check className="h-4 w-4 text-accent" />
              )}
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

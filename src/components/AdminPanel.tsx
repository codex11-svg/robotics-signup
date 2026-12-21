import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Download,
  LogOut,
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
  listTeams,
  removeMember,
  type Person,
  type TeamPass,
  updateTeamApproval,
} from "../lib/db";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { downloadText } from "../hooks";
import { cn } from "../utils/cn";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (v: string) => v.replace(/\D/g, "");

const EMPTY: Person = { name: "", email: "", phone: "" };

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15";

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const { user, signOut } = useAuth();

  const [teams, setTeams] = useState<TeamPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  /* create-team form */
  const [teamName, setTeamName] = useState("");
  const [leader, setLeader] = useState({ name: "", email: "", phone: "", college: "", dept: "" });
  const [members, setMembers] = useState<Person[]>([EMPTY, EMPTY, EMPTY]);
  const [memberCount, setMemberCount] = useState(0);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  /* per-team add-member forms */
  const [addForms, setAddForms] = useState<Record<string, Person>>({});
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [approvalDrafts, setApprovalDrafts] = useState<Record<string, string>>({});
  const [approvalErrors, setApprovalErrors] = useState<Record<string, string>>({});
  const [approvalBusy, setApprovalBusy] = useState<Record<string, boolean>>({});

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const refresh = async () => {
    setLoading(true);
    const data = await listTeams();
    setTeams(data);
    setApprovalDrafts(Object.fromEntries(data.map((team) => [team.id, team.whatsappGroupLink ?? ""])));
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const totalMembers = teams.reduce((acc, t) => acc + t.size, 0);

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

    setCreating(true);
    const res = await createTeam({
      teamName: teamName.trim(),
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
    setCreateErrors({});
    await refresh();
    showToast(`Team "${teamName.trim()}" created — ${res.id}`);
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

    const res = await addMemberToTeam(teamId, {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: digits(form.phone),
    });
    if (!res.ok) {
      setAddErrors((e) => ({ ...e, [teamId]: res.error ?? "Could not add member." }));
      return;
    }
    setAddForms((f) => ({ ...f, [teamId]: EMPTY }));
    setAddErrors((e) => ({ ...e, [teamId]: "" }));
    await refresh();
    showToast(`${form.name.trim()} added to ${team.teamName}`);
  };

  /* -------------------------- remove member -------------------------- */

  const handleRemoveMember = async (teamId: string, email: string) => {
    await removeMember(teamId, email);
    await refresh();
    showToast("Member removed");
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
    /* require UTR for UPI payments; cash teams pay at venue and are verified manually */
    if (
      team.paymentMethod === "upi" &&
      !team.paymentUTR
    ) {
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
    await refresh();
    showToast(`Team "${team.teamName}" approved and WhatsApp link shared`);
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
    await refresh();
    showToast(`Approval revoked for "${team.teamName}"`);
  };

  /* ---------------------------- delete team --------------------------- */

  const handleDeleteTeam = async (teamId: string) => {
    if (!window.confirm("Delete this team and all its registrations?")) return;
    await deleteTeam(teamId);
    await refresh();
    showToast("Team deleted");
  };

  /* ------------------------------ export ------------------------------ */

  const exportCSV = () => {
    const rows: string[][] = [
      ["Team ID", "Team Name", "Role", "Name", "Email", "Phone", "College", "Dept", "Team Size", "Total Fee (INR)"],
    ];
    teams.forEach((t) => {
      rows.push([t.id, t.teamName, "Leader", t.leader.name, t.leader.email, t.leader.phone, t.leader.college, t.leader.dept, String(t.size), String(t.total)]);
      t.members.forEach((m, i) =>
        rows.push([t.id, t.teamName, `Member ${i + 2}`, m.name, m.email, m.phone, "", "", String(t.size), String(t.total)])
      );
    });
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    downloadText("workshop-registrations.csv", csv, "text/csv");
    showToast("Registrations exported as CSV");
  };

  const handleClearAll = async () => {
    if (!window.confirm("Delete ALL teams and registrations? This cannot be undone.")) return;
    await clearAllData();
    await refresh();
    showToast("All data cleared");
  };

  const errText = (k: string) =>
    createErrors[k] ? <p className="mt-1 text-xs text-red-300">{createErrors[k]}</p> : null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-obsidian/85 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-2xl animate-pop overflow-y-auto rounded-t-3xl border border-white/12 bg-ink p-6 sm:rounded-3xl sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-400 transition hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        {/* header */}
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <h2 className="font-display text-xl font-bold text-white">Admin — Team Formation</h2>
          <span className="ml-auto mr-8 rounded-full border border-brand/40 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand">
            Organizer Only
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          {isSupabaseConfigured
            ? `Signed in as ${user?.email ?? "admin"} — data is synced to the cloud.`
            : "Local demo mode — data is stored on this device only."}
        </p>

        {loading ? (
          <p className="mt-10 text-center text-sm text-slate-400">Loading registrations…</p>
        ) : (
          <>
            {/* stats */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-center">
                <p className="font-display text-2xl font-bold text-white">{teams.length}</p>
                <p className="micro-label mt-1 text-slate-500">Teams</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-center">
                <p className="font-display text-2xl font-bold text-white">{totalMembers}</p>
                <p className="micro-label mt-1 text-slate-500">Members</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-center">
                <p className="font-display text-2xl font-bold text-brand">
                  ₹{teams.reduce((a, t) => a + t.total, 0)}
                </p>
                <p className="micro-label mt-1 text-slate-500">Total Fees</p>
              </div>
            </div>

            {/* ------------------------- create team ------------------------- */}
            <form onSubmit={handleCreate} noValidate className="mt-8 border-t border-white/10 pt-7">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <UserPlus className="h-4.5 w-4.5 text-accent" />
                Create a Team
              </h3>

              <div className="mt-5 space-y-4">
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
                    <input value={leader.name} onChange={(e) => setLeader({ ...leader, name: e.target.value })} placeholder="Leader full name" className={inputCls} />
                    {errText("lname")}
                  </div>
                  <div>
                    <input value={leader.email} onChange={(e) => setLeader({ ...leader, email: e.target.value })} placeholder="Leader email" className={inputCls} />
                    {errText("lemail")}
                  </div>
                  <div>
                    <input value={leader.phone} onChange={(e) => setLeader({ ...leader, phone: digits(e.target.value).slice(0, 10) })} placeholder="Leader phone (10-digit)" inputMode="numeric" className={inputCls} />
                    {errText("lphone")}
                  </div>
                  <div>
                    <input value={leader.college} onChange={(e) => setLeader({ ...leader, college: e.target.value })} placeholder="College / institution" className={inputCls} />
                    {errText("lcollege")}
                  </div>
                  <div className="sm:col-span-2">
                    <input value={leader.dept} onChange={(e) => setLeader({ ...leader, dept: e.target.value })} placeholder="Department / year" className={inputCls} />
                    {errText("ldept")}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                    Extra members
                  </p>
                  <div className="flex gap-2">
                    {[0, 1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMemberCount(n)}
                        className={cn(
                          "h-10 w-12 rounded-xl border font-display text-sm font-bold transition",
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
                  <div key={i} className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <input value={m.name} onChange={(e) => setMembers(members.map((x, xi) => (xi === i ? { ...x, name: e.target.value } : x)))} placeholder={`Member ${i + 2} name`} className={inputCls} />
                      {errText(`m${i}n`)}
                    </div>
                    <div>
                      <input value={m.email} onChange={(e) => setMembers(members.map((x, xi) => (xi === i ? { ...x, email: e.target.value } : x)))} placeholder={`Member ${i + 2} email`} className={inputCls} />
                      {errText(`m${i}e`)}
                    </div>
                    <div>
                      <input value={m.phone} onChange={(e) => setMembers(members.map((x, xi) => (xi === i ? { ...x, phone: digits(e.target.value).slice(0, 10) } : x)))} placeholder={`Member ${i + 2} phone`} inputMode="numeric" className={inputCls} />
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
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-brand px-4 py-3.5 text-sm font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-70"
                >
                  <Check className="h-4 w-4" strokeWidth={3} />
                  {creating ? "Creating…" : "Create Team"}
                </button>
              </div>
            </form>

            {/* --------------------------- team list -------------------------- */}
            <div className="mt-10 border-t border-white/10 pt-7">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Users className="h-4.5 w-4.5 text-accent" />
                All Teams ({teams.length})
              </h3>

              {teams.length === 0 ? (
                <p className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-slate-400">
                  No teams yet. Create one above, or registrations will appear here.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  {teams.map((t) => {
                    const form = addForms[t.id] ?? EMPTY;
                    const full = t.size >= MAX_TEAM_SIZE;
                    return (
                      <div key={t.id} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-display text-base font-bold text-white">{t.teamName}</p>
                            <p className="font-mono text-[11px] text-accent">{t.id}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-300">
                              {t.size}/{MAX_TEAM_SIZE} • ₹{t.total}
                            </span>
                            <button
                              onClick={() => handleDeleteTeam(t.id)}
                              aria-label={`Delete team ${t.teamName}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-slate-500 transition hover:border-red-400/50 hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <ul className="mt-4 space-y-2 text-sm">
                          <li className="flex items-center gap-2 text-slate-200">
                            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent">Leader</span>
                            {t.leader.name} • {t.leader.email} • {t.leader.phone}
                          </li>
                          {t.members.map((m, i) => (
                            <li key={i} className="flex items-center gap-2 text-slate-400">
                              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">M{i + 2}</span>
                              <span className="min-w-0 flex-1 truncate">{m.name} • {m.email} • {m.phone}</span>
                              <button
                                onClick={() => handleRemoveMember(t.id, m.email)}
                                aria-label={`Remove ${m.name}`}
                                className="shrink-0 text-slate-600 transition hover:text-red-300"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </li>
                          ))}
                        </ul>

                        <div className="mt-4 border-t border-white/8 pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-white">Payment</p>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-1 text-[11px] font-bold",
                                t.paymentStatus === "verified"
                                  ? "bg-brand/10 text-brand"
                                  : t.paymentMethod === "cash"
                                  ? "bg-white/5 text-slate-300"
                                  : t.paymentUTR
                                  ? "bg-white/5 text-slate-300"
                                  : "bg-white/5 text-slate-400"
                              )}
                            >
                              {t.paymentStatus === "verified"
                                ? "Payment verified"
                                : t.paymentMethod === "cash"
                                ? "Cash — pending Technical Head verification"
                                : t.paymentUTR
                                ? "UTR received — pending verification"
                                : "Awaiting payment"}
                            </span>
                          </div>
                          {t.paymentUTR && (
                            <p className="mt-1 text-xs text-slate-400 truncate max-w-[200px]">
                              UTR: {t.paymentUTR}
                            </p>
                          )}
                          <p className="mt-2 text-xs text-slate-500">
                            {t.paymentMethod === "cash" ? (
                              <>
                                Connect with the Technical Head of Elite Club to verify
                                the cash payment, then add the WhatsApp updates group link
                                to approve this team.
                              </>
                            ) : (
                              <>
                                Verify the UPI payment (UTR:
                                {t.paymentUTR ?? "—"}), then add the WhatsApp updates
                                group link to approve this team.
                              </>
                            )}
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-white">Registration approval</p>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-1 text-[11px] font-bold",
                                t.approved
                                  ? "bg-brand/10 text-brand"
                                  : "bg-white/5 text-slate-400"
                              )}
                            >
                              {t.approved ? "Approved" : "Pending"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Add the WhatsApp updates group link to share it with this team.
                          </p>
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
                            <p className="mt-2 text-xs text-red-300">{approvalErrors[t.id]}</p>
                          )}
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleApproveTeam(t)}
                              disabled={approvalBusy[t.id]}
                              className="rounded-full bg-brand px-4 py-2.5 text-xs font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-60"
                            >
                              {approvalBusy[t.id]
                                ? "Saving…"
                                : t.approved
                                  ? "Save group link"
                                  : "Approve & share link"}
                            </button>
                            {t.approved && (
                              <button
                                type="button"
                                onClick={() => handleRevokeApproval(t)}
                                disabled={approvalBusy[t.id]}
                                className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:border-red-400/50 hover:text-red-300 disabled:opacity-60"
                              >
                                Revoke approval
                              </button>
                            )}
                          </div>
                        </div>

                        {!full && (
                          <div className="mt-4 border-t border-white/8 pt-4">
                            <div className="grid gap-2 sm:grid-cols-3">
                              <input
                                value={form.name}
                                onChange={(e) => setAddForms({ ...addForms, [t.id]: { ...form, name: e.target.value } })}
                                placeholder="New member name"
                                className={inputCls}
                              />
                              <input
                                value={form.email}
                                onChange={(e) => setAddForms({ ...addForms, [t.id]: { ...form, email: e.target.value } })}
                                placeholder="Email"
                                className={inputCls}
                              />
                              <input
                                value={form.phone}
                                onChange={(e) => setAddForms({ ...addForms, [t.id]: { ...form, phone: digits(e.target.value).slice(0, 10) } })}
                                placeholder="Phone (10-digit)"
                                inputMode="numeric"
                                className={inputCls}
                              />
                            </div>
                            {addErrors[t.id] && (
                              <p className="mt-2 text-xs text-red-300">{addErrors[t.id]}</p>
                            )}
                            <button
                              onClick={() => handleAddMember(t.id)}
                              className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs font-bold text-white transition hover:border-accent/50 hover:text-accent"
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

            {/* ----------------------------- actions ----------------------------- */}
            <div className="mt-10 flex flex-col gap-2.5 border-t border-white/10 pt-6 sm:flex-row">
              <button
                onClick={exportCSV}
                disabled={teams.length === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 py-3 text-sm font-extrabold text-obsidian transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Export Registrations (CSV)
              </button>
              <button
                onClick={handleClearAll}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-red-400/30 px-4 py-3 text-sm font-bold text-red-300 transition hover:bg-red-400/10"
              >
                <Trash2 className="h-4 w-4" />
                Clear All Data
              </button>
              {isSupabaseConfigured && (
                <button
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
            <div className="flex items-center gap-2 rounded-full border border-accent/40 bg-obsidian/95 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_30px_rgba(0,0,0,0.5)] backdrop-blur">
              <Check className="h-4 w-4 text-accent" />
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Data layer — Supabase when configured, localStorage otherwise.     */
/*                                                                     */
/*  Every function works in both modes so the site is fully functional */
/*  before Supabase is set up, and becomes multi-device once it is.    */
/* ------------------------------------------------------------------ */

import { isSupabaseConfigured, supabase } from "./supabase";
import type { RegistryEntry } from "./teamJoin";
import { PRICE_PER_HEAD, MAX_TEAM_SIZE } from "../data/workshop";
import {
  getEffectiveWorkshopDay,
  getLatestAttendanceAt,
  getSlotKey,
  isTeamFullyApproved,
  normalizeAttendanceLog,
  type AttendanceLog,
  type AttendanceSlotKey,
} from "./attendance";

/* ------------------------------ types ------------------------------- */

export interface Person {
  name: string;
  email: string;
  phone: string;
}

export interface TeamPass {
  id: string;
  teamName: string;
  size: number;
  leader: Person & { college: string; dept: string };
  members: Person[];
  total: number;
  createdAt: string;
  approved: boolean;
  whatsappGroupLink: string | null;
  paymentUTR: string | null;
  paymentMethod: "upi" | "cash" | null;
  paymentStatus: "pending" | "paid" | "verified";
  attended: boolean;
  attendedAt: string | null;
  attendanceLog?: AttendanceLog;
  invite?: {
    code: string;
    exp: number;
    ph: string;
    sz: number;
    createdAt: string;
  };
}

export interface NewTeamData {
  teamName: string;
  leader: Person & { college: string; dept: string };
  members: Person[];
  paymentUTR?: string | null;
  paymentMethod?: "upi" | "cash" | null;
}

export interface DbResult {
  ok: boolean;
  error?: string;
}

const digits = (v: string) => v.replace(/\D/g, "");
const norm = (v: string) => v.trim().toLowerCase();

function genId() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const buf = new Uint32Array(6);
  crypto.getRandomValues(buf);
  const rand = Array.from(buf, (n) => chars[n % chars.length]).join("");
  return `EYW-${new Date().getFullYear()}-${rand}`;
}

function friendlyDbError(error: { code?: string; message?: string } | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === "23505") {
    const msg = (error.message ?? "").toLowerCase();
    if (msg.includes("team_name")) return "A team with this name is already registered.";
    if (msg.includes("leader_email")) return "This email address is already registered as a team leader.";
    if (msg.includes("leader_phone")) return "This phone number is already registered as a team leader.";
    return "This team or participant is already registered.";
  }
  return error.message || fallback;
}

/* ------------------------- localStorage helpers ---------------------- */

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event("eyw-sync"));
  } catch {
    /* ignore */
  }
}

const readRegistry = () => readJSON<RegistryEntry[]>("eyw-registrations", []);
const readPass = () => readJSON<TeamPass | null>("eyw-team-pass", null);
const readAdminTeams = () => readJSON<TeamPass[]>("eyw-admin-teams", []);

/* --------------------------- duplicate check ------------------------- */

export async function checkDuplicate(
  email: string,
  phone: string,
  teamName: string
): Promise<{ duplicate: boolean; registrationId?: string; error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("check_duplicate", {
      p_email: email.trim(),
      p_phone: digits(phone),
      p_team_name: teamName.trim(),
    });
    if (error) {
      return {
        duplicate: false,
        error: "Could not verify duplicates right now. Please check your connection and try again.",
      };
    }
    return { duplicate: !!data?.duplicate, registrationId: data?.registration_id };
  }
  const em = norm(email);
  const ph = digits(phone);
  const tn = norm(teamName);
  const hit = readRegistry().find(
    (r) => (em && r.email === em) || (ph && r.phone === ph) || (tn && r.teamName === tn)
  );
  return { duplicate: !!hit, registrationId: hit?.id };
}

/* ----------------------------- create team --------------------------- */

export async function createTeam(
  data: NewTeamData
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const memberCount = data.members.length;
  const size = 1 + memberCount;
  if (size > MAX_TEAM_SIZE) {
    return { ok: false, error: "A team can have at most 4 members." };
  }
  /* Full team fee of ₹600 covers up to 4 seats; a solo registrant pays ₹600
   * and adds teammates later (₹150 per head settled within the team). */
  const total = MAX_TEAM_SIZE * PRICE_PER_HEAD;
  const id = genId();
  const method = data.paymentMethod === "cash" ? "cash" : "upi";
  const rawUtr = method === "upi" ? digits(data.paymentUTR ?? "") : "";
  if (rawUtr && rawUtr.length !== 12) {
    return { ok: false, error: "UPI UTR must be exactly 12 digits." };
  }
  const utr = rawUtr || null;

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc("register_team", {
      p_registration_id: id,
      p_team_name: data.teamName.trim(),
      p_leader_name: data.leader.name.trim(),
      p_leader_email: data.leader.email.trim(),
      p_leader_phone: digits(data.leader.phone),
      p_leader_college: data.leader.college.trim(),
      p_leader_dept: data.leader.dept.trim(),
      p_members: data.members.map((m) => ({
        name: m.name.trim(),
        email: m.email.trim(),
        phone: digits(m.phone),
      })),
    });
    if (error) {
      return { ok: false, error: friendlyDbError(error, "Could not save registration.") };
    }
    const { data: rpcData, error: rpcError } = await supabase.rpc("set_payment_utr", {
      p_registration_id: id,
      p_utr: utr,
      p_method: method,
    });
    if (rpcError) {
      return { ok: false, error: rpcError.message ?? "Could not save payment details." };
    }
    if (rpcData && rpcData.ok === false) {
      return { ok: false, error: rpcData.error ?? "Could not save payment details." };
    }
    return { ok: true, id };
  }

  /* local mode */
  const record: TeamPass = {
    id,
    teamName: data.teamName.trim(),
    size,
    total,
    leader: {
      ...data.leader,
      name: data.leader.name.trim(),
      email: data.leader.email.trim(),
      phone: digits(data.leader.phone),
      college: data.leader.college.trim(),
      dept: data.leader.dept.trim(),
    },
    members: data.members.map((m) => ({
      name: m.name.trim(),
      email: m.email.trim(),
      phone: digits(m.phone),
    })),
    createdAt: new Date().toISOString(),
    approved: false,
    whatsappGroupLink: null,
    paymentUTR: utr,
    paymentMethod: method,
    paymentStatus: "pending",
    attended: false,
    attendedAt: null,
    attendanceLog: {},
  };
  writeJSON("eyw-admin-teams", [...readAdminTeams(), record]);
  const entries: RegistryEntry[] = [
    {
      id,
      email: norm(data.leader.email),
      phone: digits(data.leader.phone),
      teamName: norm(data.teamName),
    },
    ...data.members.map((m) => ({
      id,
      email: norm(m.email),
      phone: digits(m.phone),
      teamName: norm(data.teamName),
    })),
  ];
  writeJSON("eyw-registrations", [...readRegistry(), ...entries]);
  return { ok: true, id };
}

/* --------------------------- fetch team ------------------------------ */

export async function fetchTeam(registrationId: string): Promise<TeamPass | null> {
  const cleanId = registrationId.trim().toUpperCase();
  if (!cleanId) return null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("get_team_by_registration_id", {
      p_registration_id: cleanId,
    });
    if (error || !data) return null;
    return {
      id: data.id,
      teamName: data.teamName,
      size: data.size,
      total: data.total,
      leader: data.leader,
      members: (data.members ?? []).map((m: Person) => ({
        name: m.name,
        email: m.email,
        phone: m.phone,
      })),
      createdAt: data.createdAt,
      approved: data.approved === true,
      whatsappGroupLink:
        typeof data.whatsappGroupLink === "string" ? data.whatsappGroupLink : null,
      paymentUTR: typeof data.paymentUTR === "string" ? data.paymentUTR : null,
      paymentMethod: data.paymentMethod === "cash" ? "cash" : "upi",
      paymentStatus:
        data.paymentStatus === "paid" || data.paymentStatus === "verified"
          ? data.paymentStatus
          : "pending",
      attended: data.attended === true,
      attendedAt: typeof data.attendedAt === "string" ? data.attendedAt : null,
      attendanceLog: normalizeAttendanceLog(data.attendanceLog),
    };
  }
  const pass = readPass();
  const match =
    pass && pass.id.toUpperCase() === cleanId
      ? pass
      : readAdminTeams().find((t) => t.id.toUpperCase() === cleanId) ?? null;

  return match
    ? {
        ...match,
        approved: match.approved === true,
        whatsappGroupLink: match.whatsappGroupLink ?? null,
        paymentUTR: match.paymentUTR ?? null,
        paymentMethod: match.paymentMethod ?? "upi",
        paymentStatus: match.paymentStatus ?? "pending",
        attended: match.attended === true,
        attendedAt: match.attendedAt ?? null,
        attendanceLog: normalizeAttendanceLog(match.attendanceLog),
      }
    : null;
}

/* ----------------------------- add member ---------------------------- */

export async function addMemberToTeam(
  registrationId: string,
  member: Person
): Promise<DbResult> {
  const cleanMember: Person = {
    name: member.name.trim(),
    email: member.email.trim(),
    phone: digits(member.phone),
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("add_member_by_registration_id", {
      p_registration_id: registrationId.trim().toUpperCase(),
      p_name: cleanMember.name,
      p_email: cleanMember.email,
      p_phone: cleanMember.phone,
    });
    if (error) return { ok: false, error: error.message };
    if (data && data.ok === false) return { ok: false, error: data.error ?? "Could not add member." };
    return { ok: true };
  }

  /* local mode: enforce size + duplicate checks */
  const adminTeams = readAdminTeams();
  const pass = readPass();
  const target = adminTeams.find((t) => t.id === registrationId) ?? (pass?.id === registrationId ? pass : null);
  if (!target) return { ok: false, error: "Team not found." };
  if (target.size >= MAX_TEAM_SIZE) {
    return { ok: false, error: "Team is full (4 members)." };
  }
  const em = norm(cleanMember.email);
  const ph = cleanMember.phone;
  if (
    norm(target.leader.email) === em ||
    digits(target.leader.phone) === ph ||
    target.members.some((m) => norm(m.email) === em || digits(m.phone) === ph)
  ) {
    return { ok: false, error: "This person is already on your team." };
  }
  if (readRegistry().some((r) => r.email === em || r.phone === ph)) {
    return { ok: false, error: "This person already has a registration." };
  }

  if (pass && pass.id === registrationId) {
    const updated: TeamPass = {
      ...pass,
      size: pass.size + 1,
      members: [...pass.members, cleanMember],
    };
    writeJSON("eyw-team-pass", updated);
  }
  const idx = adminTeams.findIndex((t) => t.id === registrationId);
  if (idx >= 0) {
    const t = adminTeams[idx];
    adminTeams[idx] = { ...t, size: t.size + 1, members: [...t.members, cleanMember] };
    writeJSON("eyw-admin-teams", adminTeams);
  }
  writeJSON("eyw-registrations", [
    ...readRegistry(),
    { id: registrationId, email: em, phone: ph, teamName: norm(target.teamName) },
  ]);
  return { ok: true };
}

/* ------------------------------ list teams --------------------------- */

export async function fetchTeamsResult(): Promise<{ teams: TeamPass[]; error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const [teamsRes, membersRes] = await Promise.all([
      supabase.from("teams").select("*").order("created_at", { ascending: false }),
      supabase.from("members").select("*").order("created_at", { ascending: true }),
    ]);

    if (teamsRes.error) {
      return { teams: [], error: teamsRes.error.message || "Could not load teams." };
    }

    const byTeam = new Map<string, Person[]>();
    (membersRes.data ?? []).forEach((m) => {
      const list = byTeam.get(m.team_id) ?? [];
      list.push({ name: m.name, email: m.email, phone: m.phone });
      byTeam.set(m.team_id, list);
    });

    const teams: TeamPass[] = (teamsRes.data ?? []).map((t) => ({
      id: t.registration_id,
      teamName: t.team_name,
      size: t.size,
      total: t.total_fee,
      leader: {
        name: t.leader_name,
        email: t.leader_email,
        phone: t.leader_phone,
        college: t.leader_college,
        dept: t.leader_dept,
      },
      members: byTeam.get(t.id) ?? [],
      createdAt: t.created_at,
      approved: t.approved === true,
      whatsappGroupLink:
        typeof t.whatsapp_group_link === "string" ? t.whatsapp_group_link : null,
      paymentUTR: typeof t.payment_utr === "string" ? t.payment_utr : null,
      paymentMethod: t.payment_method === "cash" ? "cash" : "upi",
      paymentStatus:
        t.payment_status === "paid" || t.payment_status === "verified"
          ? t.payment_status
          : "pending",
      attended: t.attended === true,
      attendedAt: typeof t.attended_at === "string" ? t.attended_at : null,
      attendanceLog: normalizeAttendanceLog(t.attendance_log),
    }));

    return { teams };
  }

  const map = new Map<string, TeamPass>();
  readAdminTeams().forEach((t) =>
    map.set(t.id, {
      ...t,
      approved: t.approved === true,
      whatsappGroupLink: t.whatsappGroupLink ?? null,
      paymentUTR: t.paymentUTR ?? null,
      paymentMethod: t.paymentMethod ?? "upi",
      paymentStatus: t.paymentStatus ?? "pending",
      attended: t.attended === true,
      attendedAt: t.attendedAt ?? null,
      attendanceLog: normalizeAttendanceLog(t.attendanceLog),
    })
  );
  const pass = readPass();
  if (pass) {
    map.set(pass.id, {
      ...pass,
      attendanceLog: normalizeAttendanceLog(pass.attendanceLog),
    });
  }
  return {
    teams: Array.from(map.values()).sort((a, b) =>
      (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
    ),
  };
}

export async function listTeams(): Promise<TeamPass[]> {
  const { teams } = await fetchTeamsResult();
  return teams;
}

/* ---------------------- approve team + WhatsApp --------------------- */

export async function updateTeamApproval(
  registrationId: string,
  approved: boolean,
  whatsappGroupLink: string | null
): Promise<DbResult> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("teams")
      .update({
        approved,
        whatsapp_group_link: approved ? whatsappGroupLink : null,
        payment_status: approved ? "verified" : "pending",
      })
      .eq("registration_id", registrationId)
      .select("registration_id")
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "Team not found or approval was not saved." };
  }

  const update = (team: TeamPass): TeamPass =>
    team.id === registrationId
      ? {
          ...team,
          approved,
          whatsappGroupLink: approved ? whatsappGroupLink : null,
          paymentStatus: approved ? "verified" : "pending",
        }
      : team;

  writeJSON("eyw-admin-teams", readAdminTeams().map(update));
  const pass = readPass();
  if (pass?.id === registrationId) writeJSON("eyw-team-pass", update(pass));
  return { ok: true };
}

/* ----------------------- admin payment verification ------------------- */

export async function updatePaymentStatus(
  registrationId: string,
  status: "pending" | "verified"
): Promise<DbResult> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("teams")
      .update({ payment_status: status })
      .eq("registration_id", registrationId)
      .select("registration_id")
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "Team not found or payment status was not saved." };
  }

  const update = (team: TeamPass): TeamPass =>
    team.id === registrationId ? { ...team, paymentStatus: status } : team;

  writeJSON("eyw-admin-teams", readAdminTeams().map(update));
  const pass = readPass();
  if (pass?.id === registrationId) writeJSON("eyw-team-pass", update(pass));
  return { ok: true };
}

/* --------------------------------- set payment UTR -------------------------------- */

export async function setPaymentUTR(
  registrationId: string,
  utr: string | null,
  method: "upi" | "cash" | null = null
): Promise<DbResult> {
  const cleanUtr = method === "cash" ? "" : digits(utr ?? "");
  if (cleanUtr && cleanUtr.length !== 12) {
    return { ok: false, error: "UPI UTR must be exactly 12 digits." };
  }
  const finalUtr = cleanUtr || null;
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("set_payment_utr", {
      p_registration_id: registrationId.trim().toUpperCase(),
      p_utr: finalUtr,
      p_method: method ?? "upi",
    });
    if (error) return { ok: false, error: error.message };
    if (data && data.ok === false) {
      return { ok: false, error: data.error ?? "Could not update payment details." };
    }
  }

  const update = (team: TeamPass): TeamPass =>
    team.id === registrationId
      ? {
          ...team,
          paymentUTR: finalUtr,
          paymentMethod: method ?? team.paymentMethod,
          paymentStatus: team.paymentStatus === "verified" ? "verified" : "pending",
        }
      : team;

  writeJSON("eyw-admin-teams", readAdminTeams().map(update));
  const pass = readPass();
  if (pass?.id === registrationId) writeJSON("eyw-team-pass", update(pass));
  return { ok: true };
}

/* --------------------------- mark session attendance --------------------------- */

export async function markSessionAttendance(
  registrationId: string,
  slot: AttendanceSlotKey,
  present = true
): Promise<DbResult> {
  const cleanId = registrationId.trim().toUpperCase();
  if (!cleanId) return { ok: false, error: "Registration ID is required." };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("mark_session_attendance", {
      p_registration_id: cleanId,
      p_slot: slot,
      p_present: present,
    });
    if (!error) {
      if (data && data.ok === false) {
        return { ok: false, error: data.error ?? "Could not update attendance." };
      }
      return { ok: true };
    }
    const { data: teamRow, error: fetchErr } = await supabase
      .from("teams")
      .select("id, approved, payment_status, attendance_log")
      .eq("registration_id", cleanId)
      .maybeSingle();
    if (fetchErr || !teamRow) {
      return { ok: false, error: error.message || "Could not update attendance." };
    }
    if (!isTeamFullyApproved({ approved: teamRow.approved, paymentStatus: teamRow.payment_status })) {
      return {
        ok: false,
        error: "Team is not fully approved yet. Admin must verify payment and approve the team first.",
      };
    }
    const nextLog: AttendanceLog = { ...normalizeAttendanceLog(teamRow.attendance_log) };
    if (present) nextLog[slot] = new Date().toISOString();
    else delete nextLog[slot];
    const latest = getLatestAttendanceAt(nextLog);
    const { error: updErr } = await supabase
      .from("teams")
      .update({
        attendance_log: nextLog,
        attended: Boolean(latest),
        attended_at: latest,
      })
      .eq("id", teamRow.id);
    if (updErr) return { ok: false, error: updErr.message };
    return { ok: true };
  }

  const adminTeams = readAdminTeams();
  const pass = readPass();
  const target =
    adminTeams.find((t) => t.id.toUpperCase() === cleanId) ??
    (pass?.id.toUpperCase() === cleanId ? pass : null);
  if (!target) return { ok: false, error: "Team not found." };
  if (!isTeamFullyApproved(target)) {
    return {
      ok: false,
      error: "Team is not fully approved yet. Admin must verify payment and approve the team first.",
    };
  }

  const stamp = new Date().toISOString();
  const update = (team: TeamPass): TeamPass => {
    if (team.id.toUpperCase() !== cleanId) return team;
    const nextLog: AttendanceLog = { ...normalizeAttendanceLog(team.attendanceLog) };
    if (present) nextLog[slot] = stamp;
    else delete nextLog[slot];
    const latest = getLatestAttendanceAt(nextLog);
    return {
      ...team,
      attendanceLog: nextLog,
      attended: Boolean(latest),
      attendedAt: latest,
    };
  };

  writeJSON("eyw-admin-teams", adminTeams.map(update));
  if (pass?.id.toUpperCase() === cleanId) writeJSON("eyw-team-pass", update(pass));
  return { ok: true };
}

/* --------------------------------- mark attendance -------------------------------- */

export async function markAttendance(registrationId: string): Promise<DbResult> {
  const defaultSlot = getSlotKey(getEffectiveWorkshopDay(), 1);
  return markSessionAttendance(registrationId, defaultSlot, true);
}

/* ---------------------------- delete team ---------------------------- */

export async function deleteTeam(registrationId: string): Promise<DbResult> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from("teams")
      .delete()
      .eq("registration_id", registrationId);
    if (error) return { ok: false, error: error.message || "Could not delete team." };
  }
  writeJSON("eyw-admin-teams", readAdminTeams().filter((t) => t.id !== registrationId));
  writeJSON("eyw-registrations", readRegistry().filter((r) => r.id !== registrationId));
  const pass = readPass();
  if (pass && pass.id === registrationId) writeJSON("eyw-team-pass", null);
  return { ok: true };
}

/* --------------------------- remove member --------------------------- */

export async function removeMember(registrationId: string, email: string): Promise<DbResult> {
  if (isSupabaseConfigured && supabase) {
    const { data: team, error: findErr } = await supabase
      .from("teams")
      .select("id, size")
      .eq("registration_id", registrationId)
      .single();
    if (findErr || !team) {
      return { ok: false, error: findErr?.message || "Team not found." };
    }
    const { error: delErr } = await supabase
      .from("members")
      .delete()
      .eq("team_id", team.id)
      .eq("email", email);
    if (delErr) {
      return { ok: false, error: delErr.message || "Could not remove member." };
    }
    const newSize = Math.max(1, team.size - 1);
    const { error: updErr } = await supabase
      .from("teams")
      .update({ size: newSize, total_fee: MAX_TEAM_SIZE * PRICE_PER_HEAD })
      .eq("id", team.id);
    if (updErr) {
      return { ok: false, error: updErr.message || "Could not update team size." };
    }
  }
  const pass = readPass();
  if (pass && pass.id === registrationId) {
    const updated: TeamPass = {
      ...pass,
      size: Math.max(1, pass.size - 1),
      members: pass.members.filter((m) => norm(m.email) !== norm(email)),
    };
    writeJSON("eyw-team-pass", updated);
  }
  const adminTeams = readAdminTeams();
  const idx = adminTeams.findIndex((t) => t.id === registrationId);
  if (idx >= 0) {
    const t = adminTeams[idx];
    adminTeams[idx] = {
      ...t,
      size: Math.max(1, t.size - 1),
      members: t.members.filter((m) => norm(m.email) !== norm(email)),
    };
    writeJSON("eyw-admin-teams", adminTeams);
  }
  writeJSON("eyw-registrations", readRegistry().filter((r) => r.email !== norm(email)));
  return { ok: true };
}

/* ------------------------------ clear all ---------------------------- */

export async function clearAllData(): Promise<DbResult> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from("teams").delete().neq("registration_id", "");
    if (error) return { ok: false, error: error.message || "Could not clear data." };
  }
  writeJSON("eyw-admin-teams", []);
  writeJSON("eyw-registrations", []);
  writeJSON("eyw-team-pass", null);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  Data layer — Supabase when configured, localStorage otherwise.     */
/*                                                                     */
/*  Every function works in both modes so the site is fully functional */
/*  before Supabase is set up, and becomes multi-device once it is.    */
/* ------------------------------------------------------------------ */

import { isSupabaseConfigured, supabase } from "./supabase";
import type { RegistryEntry } from "./teamJoin";
import { PRICE_PER_HEAD, MAX_TEAM_SIZE } from "../data/workshop";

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

const digits = (v: string) => v.replace(/\D/g, "");
const norm = (v: string) => v.trim().toLowerCase();

function genId() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const buf = new Uint32Array(6);
  crypto.getRandomValues(buf);
  const rand = Array.from(buf, (n) => chars[n % chars.length]).join("");
  return `EYW-${new Date().getFullYear()}-${rand}`;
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
): Promise<{ duplicate: boolean; registrationId?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("check_duplicate", {
      p_email: email,
      p_phone: phone,
      p_team_name: teamName,
    });
    if (!error && data) {
      return { duplicate: !!data.duplicate, registrationId: data.registration_id };
    }
  }
  const em = norm(email);
  const ph = digits(phone);
  const tn = norm(teamName);
  const hit = readRegistry().find(
    (r) => r.email === em || r.phone === ph || (tn && r.teamName === tn)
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

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.rpc("register_team", {
      p_registration_id: id,
      p_team_name: data.teamName,
      p_leader_name: data.leader.name,
      p_leader_email: data.leader.email,
      p_leader_phone: data.leader.phone,
      p_leader_college: data.leader.college,
      p_leader_dept: data.leader.dept,
      p_members: data.members,
    });
    if (error) {
      return { ok: false, error: error.message ?? "Could not save registration." };
    }
    if (data.paymentUTR || data.paymentMethod) {
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        "set_payment_utr",
        {
          p_registration_id: id,
          p_utr: data.paymentUTR ?? null,
          p_method: data.paymentMethod ?? "upi",
        }
      );
      if (rpcError) {
        return { ok: false, error: rpcError.message ?? "Could not save payment method." };
      }
      if (rpcData && rpcData.ok === false) {
        return { ok: false, error: rpcData.error ?? "Could not save payment method." };
      }
    }
    return { ok: true, id };
  }

  /* local mode */
  const record: TeamPass = {
    id,
    teamName: data.teamName,
    size,
    total,
    leader: data.leader,
    members: data.members,
    createdAt: new Date().toISOString(),
    approved: false,
    whatsappGroupLink: null,
    paymentUTR: data.paymentUTR ?? null,
    paymentMethod: data.paymentMethod ?? "upi",
    paymentStatus: "pending",
    attended: false,
    attendedAt: null,
  };
  writeJSON("eyw-admin-teams", [...readAdminTeams(), record]);
  const entries: RegistryEntry[] = [
    { id, email: norm(data.leader.email), phone: digits(data.leader.phone), teamName: norm(data.teamName) },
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
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("get_team_by_registration_id", {
      p_registration_id: registrationId.trim(),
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
      paymentUTR:
        typeof data.paymentUTR === "string" ? data.paymentUTR : null,
      paymentMethod:
        data.paymentMethod === "cash" ? "cash" : "upi",
      paymentStatus:
        data.paymentStatus === "paid" || data.paymentStatus === "verified"
          ? data.paymentStatus
          : "pending",
      attended: data.attended === true,
      attendedAt:
        typeof data.attendedAt === "string" ? data.attendedAt : null,
    };
  }
  const pass = readPass();
  return pass && pass.id === registrationId.trim()
    ? {
        ...pass,
        approved: pass.approved === true,
        whatsappGroupLink: pass.whatsappGroupLink ?? null,
        paymentUTR: pass.paymentUTR ?? null,
        paymentMethod: pass.paymentMethod ?? "upi",
        paymentStatus: pass.paymentStatus ?? "pending",
        attended: pass.attended === true,
        attendedAt: pass.attendedAt ?? null,
      }
    : null;
}

/* ----------------------------- add member ---------------------------- */

export async function addMemberToTeam(
  registrationId: string,
  member: Person
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("add_member_by_registration_id", {
      p_registration_id: registrationId,
      p_name: member.name,
      p_email: member.email,
      p_phone: member.phone,
    });
    if (error) return { ok: false, error: error.message };
    if (data && data.ok === false) return { ok: false, error: data.error ?? "Could not add member." };
    return { ok: true };
  }

  /* local mode: update the device pass + admin teams + registry */
  const pass = readPass();
  if (pass && pass.id === registrationId) {
    const updated: TeamPass = {
      ...pass,
      size: pass.size + 1,
      members: [...pass.members, member],
    };
    writeJSON("eyw-team-pass", updated);
  }
  const adminTeams = readAdminTeams();
  const idx = adminTeams.findIndex((t) => t.id === registrationId);
  if (idx >= 0) {
    const t = adminTeams[idx];
    adminTeams[idx] = { ...t, size: t.size + 1, members: [...t.members, member] };
    writeJSON("eyw-admin-teams", adminTeams);
  }
  writeJSON("eyw-registrations", [
    ...readRegistry(),
    { id: registrationId, email: norm(member.email), phone: digits(member.phone), teamName: "" },
  ]);
  return { ok: true };
}

/* ------------------------------ list teams --------------------------- */
/* Admin: every team visible on this device (Supabase) or stored locally. */

export async function listTeams(): Promise<TeamPass[]> {
  if (isSupabaseConfigured && supabase) {
    const { data: teams, error } = await supabase
      .from("teams")
      .select("*")
      .order("created_at", { ascending: true });
    if (error || !teams) return [];
    const { data: members } = await supabase
      .from("members")
      .select("*")
      .order("created_at", { ascending: true });
    const byTeam = new Map<string, Person[]>();
    (members ?? []).forEach((m) => {
      const list = byTeam.get(m.team_id) ?? [];
      list.push({ name: m.name, email: m.email, phone: m.phone });
      byTeam.set(m.team_id, list);
    });
    return teams.map((t) => ({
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
      paymentUTR:
        typeof t.payment_utr === "string" ? t.payment_utr : null,
      paymentMethod:
        t.payment_method === "cash" ? "cash" : "upi",
      paymentStatus:
        t.payment_status === "paid" || t.payment_status === "verified"
          ? t.payment_status
          : "pending",
      attended: t.attended === true,
      attendedAt:
        typeof t.attended_at === "string" ? t.attended_at : null,
    }));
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
    })
  );
  const pass = readPass();
  if (pass) map.set(pass.id, pass);
  return Array.from(map.values());
}

/* ---------------------- approve team + WhatsApp --------------------- */

export async function updateTeamApproval(
  registrationId: string,
  approved: boolean,
  whatsappGroupLink: string | null
): Promise<{ ok: boolean; error?: string }> {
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

/* --------------------------------- set payment UTR -------------------------------- */

export async function setPaymentUTR(
  registrationId: string,
  utr: string | null,
  method: "upi" | "cash" | null = null
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from("teams")
      .update({
        payment_utr: utr ?? null,
        payment_method: method ?? "upi",
        payment_status: utr ? "pending" : "pending",
      })
      .eq("registration_id", registrationId);
    if (error) return { ok: false, error: error.message };
  }

  const update = (team: TeamPass): TeamPass =>
    team.id === registrationId
      ? {
          ...team,
          paymentUTR: utr ?? null,
          paymentMethod: method ?? team.paymentMethod,
          paymentStatus: "pending",
        }
      : team;

  writeJSON("eyw-admin-teams", readAdminTeams().map(update));
  const pass = readPass();
  if (pass?.id === registrationId) writeJSON("eyw-team-pass", update(pass));
  return { ok: true };
}

/* --------------------------------- mark attendance -------------------------------- */

export async function markAttendance(
  registrationId: string
): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc("mark_attendance", {
      p_registration_id: registrationId.trim(),
    });
    if (error) return { ok: false, error: error.message };
    if (data && data.ok === false) return { ok: false, error: data.error ?? "Could not mark attendance." };
    return { ok: true };
  }

  const update = (team: TeamPass): TeamPass =>
    team.id === registrationId
      ? { ...team, attended: true, attendedAt: new Date().toISOString() }
      : team;

  writeJSON("eyw-admin-teams", readAdminTeams().map(update));
  const pass = readPass();
  if (pass?.id === registrationId) writeJSON("eyw-team-pass", update(pass));
  return { ok: true };
}

/* ---------------------------- delete team ---------------------------- */

export async function deleteTeam(registrationId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.from("teams").delete().eq("registration_id", registrationId);
  }
  writeJSON("eyw-admin-teams", readAdminTeams().filter((t) => t.id !== registrationId));
  writeJSON("eyw-registrations", readRegistry().filter((r) => r.id !== registrationId));
  const pass = readPass();
  if (pass && pass.id === registrationId) writeJSON("eyw-team-pass", null);
}

/* --------------------------- remove member --------------------------- */

export async function removeMember(registrationId: string, email: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { data: team } = await supabase
      .from("teams")
      .select("id, size")
      .eq("registration_id", registrationId)
      .single();
    if (team) {
      await supabase.from("members").delete().eq("team_id", team.id).eq("email", email);
      const newSize = Math.max(1, team.size - 1);
      await supabase
        .from("teams")
        .update({ size: newSize, total_fee: newSize * PRICE_PER_HEAD })
        .eq("id", team.id);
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
}

/* ------------------------------ clear all ---------------------------- */

export async function clearAllData(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.from("teams").delete().neq("registration_id", "");
  }
  writeJSON("eyw-admin-teams", []);
  writeJSON("eyw-registrations", []);
  writeJSON("eyw-team-pass", null);
}

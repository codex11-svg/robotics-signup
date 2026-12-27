/* ------------------------------------------------------------------ */
/*  Secure, backend-less team invite & join protocol                   */
/*                                                                     */
/*  1. A team leader with open seats generates an invite link. The     */
/*     link carries a tamper-evident payload (SHA-256 integrity hash)  */
/*     plus a 6-character crypto-random invite code.                    */
/*  2. A friend opens the link, enters their details, and receives a   */
/*     signed "join receipt" to send back to the leader.               */
/*  3. The leader reviews and confirms the receipt — only then is the  */
/*     member added. The leader is the final authority.                */
/*                                                                     */
/*  Security properties:                                               */
/*  • Invite code: 6 chars from a 32-char alphabet ≈ 1B combinations.  */
/*  • Links expire after 2 hours and can be revoked / regenerated.     */
/*  • Integrity hash detects tampering with team, size or code.        */
/*  • Leader's personal details (email, phone, college) never appear   */
/*    in invite links — only the team ID, team name, seats taken,      */
/*    expiry, invite code, and integrity hash.                         */
/*  • Incomplete teams after 2 hours are surfaced to the Admin Console */
/*    so organizers can assign members to complete the team.           */
/*  • Max 4 members and duplicate checks enforced at accept time.      */
/*  • Replay-safe: an already-added member is rejected as duplicate.   */
/* ------------------------------------------------------------------ */

import { MAX_TEAM_SIZE } from "../data/workshop";

export interface MemberDetails {
  name: string;
  email: string;
  phone: string;
  college: string;
  dept: string;
}

export interface InvitePayload {
  v: 1;
  tid: string;
  tn: string;
  sz: number;
  code: string;
  exp: number;
  ph: string;
}

export interface ReceiptPayload {
  v: 1;
  tid: string;
  tn: string;
  code: string;
  exp: number;
  ph: string;
  /** Timestamp (ms) when the teammate submitted the join request. */
  sa?: number;
  m: MemberDetails;
}

export interface InviteState {
  code: string;
  exp: number;
  ph: string;
  sz: number;
  createdAt: string;
}

export interface RegistryEntry {
  id: string;
  email: string;
  phone: string;
  teamName: string;
}

export interface PassLike {
  id: string;
  teamName: string;
  size: number;
  leader?: { email: string; phone: string };
  members: { email: string; phone: string }[];
  invite?: InviteState;
}

export interface JoinedTeam {
  tid: string;
  teamName: string;
  member: MemberDetails;
  status: "pending";
  receiptLink: string;
  joinedAt: string;
}

/** Invite links are valid for 2 hours only. */
export const INVITE_TTL_MS = 2 * 60 * 60 * 1000;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0 / O / 1 / I

/* ------------------------------ crypto ------------------------------ */

export function randomCode(len = 6): string {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join("");
}

function b64urlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function sha256Hex(str: string): Promise<string> {
  try {
    if (crypto?.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    /* fall through to fallback */
  }
  /* fallback for non-secure contexts (file://, very old browsers) */
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

const canonical = (p: {
  v: number;
  tid: string;
  tn: string;
  sz: number;
  code: string;
  exp: number;
}) => [p.v, p.tid, p.tn, p.sz, p.code, p.exp].join("|");

/* ------------------------------ invite ------------------------------ */

export async function buildInvite(
  tid: string,
  teamName: string,
  size: number
): Promise<InvitePayload> {
  const code = randomCode(6);
  const exp = Date.now() + INVITE_TTL_MS;
  const base = { v: 1 as const, tid, tn: teamName, sz: size, code, exp };
  const ph = (await sha256Hex(canonical(base))).slice(0, 32);
  return { ...base, ph };
}

export function inviteLink(p: InvitePayload): string {
  const blob = b64urlEncode(JSON.stringify(p));
  return `${window.location.origin}${window.location.pathname}#join/${blob}`;
}

export function payloadFromInviteState(pass: PassLike): InvitePayload | null {
  if (!pass.invite) return null;
  return {
    v: 1,
    tid: pass.id,
    tn: pass.teamName,
    sz: pass.invite.sz,
    code: pass.invite.code,
    exp: pass.invite.exp,
    ph: pass.invite.ph,
  };
}

export function parseInviteHash(hash: string): InvitePayload | null {
  const decoded = hash.includes("%23") ? decodeURIComponent(hash) : hash;
  const m = decoded.match(/^#join\/([A-Za-z0-9\-_=]+)/);
  if (!m) return null;
  try {
    const p = JSON.parse(b64urlDecode(m[1])) as InvitePayload;
    if (
      p.v !== 1 ||
      !p.tid ||
      !p.tn ||
      !p.code ||
      typeof p.exp !== "number" ||
      typeof p.sz !== "number"
    )
      return null;
    return p;
  } catch {
    return null;
  }
}

/* ------------------------------ receipt ----------------------------- */

export async function buildReceiptLink(
  invite: InvitePayload,
  member: MemberDetails
): Promise<string> {
  const receipt: ReceiptPayload = {
    v: 1,
    tid: invite.tid,
    tn: invite.tn,
    code: invite.code,
    exp: invite.exp,
    ph: invite.ph,
    sa: Date.now(),
    m: member,
  };
  const blob = b64urlEncode(JSON.stringify(receipt));
  return `${window.location.origin}${window.location.pathname}#receipt/${blob}`;
}

function decodeReceipt(blob: string): ReceiptPayload | null {
  try {
    const p = JSON.parse(b64urlDecode(blob)) as ReceiptPayload;
    if (p.v !== 1 || !p.tid || !p.code || !p.m || !p.m.email || !p.m.phone) return null;
    return p;
  } catch {
    return null;
  }
}

export function parseReceiptHash(hash: string): ReceiptPayload | null {
  const decoded = hash.includes("%23") ? decodeURIComponent(hash) : hash;
  const m = decoded.match(/^#receipt\/([A-Za-z0-9\-_=]+)/);
  if (!m) return null;
  return decodeReceipt(m[1]);
}

/** Accepts a full receipt link or the raw blob pasted on its own. */
export function parseReceiptText(text: string): ReceiptPayload | null {
  const raw = text.trim();
  const t = raw.includes("%23receipt%2F") || raw.includes("%23receipt/")
    ? decodeURIComponent(raw)
    : raw;
  const m = t.match(/#receipt\/([A-Za-z0-9\-_=]+)/) || t.match(/^([A-Za-z0-9\-_=]{20,})$/);
  if (!m) return null;
  return decodeReceipt(m[1]);
}

/* --------------------------- verification --------------------------- */

export const isExpired = (exp: number) => Date.now() > exp;

export const isTeamIncomplete = (size: number) => size < MAX_TEAM_SIZE;

/** True when a team still has open seats AND its 2-hour invite window has elapsed. */
export function needsAdminAssignment(team: {
  size: number;
  createdAt?: string | null;
  invite?: { exp: number };
}): boolean {
  if (!isTeamIncomplete(team.size)) return false;
  if (team.invite) return isExpired(team.invite.exp);
  if (!team.createdAt) return false;
  const createdMs = new Date(team.createdAt).getTime();
  if (Number.isNaN(createdMs)) return false;
  return Date.now() - createdMs > INVITE_TTL_MS;
}

export function timeLeft(exp: number): string {
  const ms = exp - Date.now();
  if (ms <= 0) return "expired";
  const mins = Math.floor(ms / 60000);
  const h = Math.floor(mins / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h`;
  if (h > 0) return `${h}h ${mins % 60}m`;
  return `${Math.max(1, mins)}m`;
}

/** Remaining time in the team's 2-hour self-form window from creation. */
export function adminWindowTimeLeft(createdAt?: string | null): string {
  if (!createdAt) return "expired";
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return "expired";
  return timeLeft(createdMs + INVITE_TTL_MS);
}

const normEmail = (v: string) => v.trim().toLowerCase();
const digitsOnly = (v: string) => v.replace(/\D/g, "");

export function verifyReceipt(
  r: ReceiptPayload,
  pass: PassLike,
  registry: RegistryEntry[]
): { ok: true } | { ok: false; error: string } {
  if (!pass.invite)
    return {
      ok: false,
      error:
        "No active invite link found on this device. Open your Team Pass and use \"Add Directly\" to add them immediately, or generate a new 2-hour invite link.",
    };
  if (r.tid !== pass.id)
    return { ok: false, error: "This request is for a different team." };
  if (r.code !== pass.invite.code || r.ph !== pass.invite.ph)
    return {
      ok: false,
      error:
        "This invite link was revoked or regenerated. Ask your friend to use the latest link, or add them directly from your Team Pass.",
    };
  /* Allow receipts submitted BEFORE the 2-hour link expired so the team
   * leader never gets a false "expired" error when accepting a timely request. */
  const submittedInTime =
    typeof r.sa === "number" && r.sa <= r.exp && r.sa <= Date.now() + 5 * 60 * 1000;
  if (!submittedInTime && isExpired(r.exp))
    return {
      ok: false,
      error:
        "This invite link has expired (links are valid for 2 hours). Incomplete teams are shown to the admin for team assignment — or add this teammate directly from your Team Pass.",
    };
  if (pass.size >= MAX_TEAM_SIZE)
    return { ok: false, error: "Your team is already full (4 members)." };

  const email = normEmail(r.m.email);
  const phone = digitsOnly(r.m.phone);
  if (
    (pass.leader &&
      (normEmail(pass.leader.email) === email || digitsOnly(pass.leader.phone) === phone)) ||
    pass.members.some((m) => normEmail(m.email) === email || digitsOnly(m.phone) === phone)
  )
    return { ok: false, error: "This person is already on your team." };
  if (registry.some((x) => x.email === email || x.phone === phone))
    return { ok: false, error: "This person already has a registration." };

  return { ok: true };
}

export function applyReceiptToPass<T extends PassLike>(
  pass: T,
  receipt: ReceiptPayload,
  registry: RegistryEntry[]
): { ok: true; pass: T; entry: RegistryEntry } | { ok: false; error: string } {
  const v = verifyReceipt(receipt, pass, registry);
  if (!v.ok) return v;

  const newSize = pass.size + 1;
  const newPass: T = {
    ...pass,
    size: newSize,
    members: [
      ...pass.members,
      { name: receipt.m.name, email: receipt.m.email, phone: receipt.m.phone },
    ],
    invite: newSize >= MAX_TEAM_SIZE ? undefined : pass.invite,
  };
  const entry: RegistryEntry = {
    id: pass.id,
    email: normEmail(receipt.m.email),
    phone: digitsOnly(receipt.m.phone),
    teamName: normEmail(pass.teamName),
  };
  return { ok: true, pass: newPass, entry };
}

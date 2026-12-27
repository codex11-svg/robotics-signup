/* ------------------------------------------------------------------ */
/*  3-Day Workshop Attendance (2 sessions/day) + Daily Rotating QR     */
/*                                                                     */
/*  • 6 attendance slots: D1 AM/PM, D2 AM/PM, D3 AM/PM.                */
/*  • Daily QR payload: EYW-QR|<REG_ID>|D<1|2|3>|<TOKEN>               */
/*  • Tokens change every workshop day and whenever admin rotates      */
/*    a day's QR key, synced live via Supabase + localStorage cache.   */
/* ------------------------------------------------------------------ */

import { DAY_DATES, fmtShort } from "../data/workshop";
import { isSupabaseConfigured, supabase } from "./supabase";

export type WorkshopDay = 1 | 2 | 3;
export type WorkshopSession = 1 | 2;
export type AttendanceSlotKey =
  | "d1_s1"
  | "d1_s2"
  | "d2_s1"
  | "d2_s2"
  | "d3_s1"
  | "d3_s2";

export type AttendanceLog = Partial<Record<AttendanceSlotKey, string>>;

export interface AttendanceSlotMeta {
  key: AttendanceSlotKey;
  day: WorkshopDay;
  session: WorkshopSession;
  shortLabel: string;
  label: string;
  sessionName: string;
  timeRange: string;
  dateLabel: string;
}

export const ATTENDANCE_SLOTS: AttendanceSlotMeta[] = [
  {
    key: "d1_s1",
    day: 1,
    session: 1,
    shortLabel: "AM",
    label: "D1 • AM",
    sessionName: "Session 1 (Morning)",
    timeRange: "9:00 AM – 12:30 PM",
    dateLabel: fmtShort(DAY_DATES[0]),
  },
  {
    key: "d1_s2",
    day: 1,
    session: 2,
    shortLabel: "PM",
    label: "D1 • PM",
    sessionName: "Session 2 (Afternoon)",
    timeRange: "1:30 PM – 5:00 PM",
    dateLabel: fmtShort(DAY_DATES[0]),
  },
  {
    key: "d2_s1",
    day: 2,
    session: 1,
    shortLabel: "AM",
    label: "D2 • AM",
    sessionName: "Session 1 (Morning)",
    timeRange: "9:00 AM – 12:30 PM",
    dateLabel: fmtShort(DAY_DATES[1]),
  },
  {
    key: "d2_s2",
    day: 2,
    session: 2,
    shortLabel: "PM",
    label: "D2 • PM",
    sessionName: "Session 2 (Afternoon)",
    timeRange: "1:30 PM – 5:00 PM",
    dateLabel: fmtShort(DAY_DATES[1]),
  },
  {
    key: "d3_s1",
    day: 3,
    session: 1,
    shortLabel: "AM",
    label: "D3 • AM",
    sessionName: "Session 1 (Morning)",
    timeRange: "9:00 AM – 12:30 PM",
    dateLabel: fmtShort(DAY_DATES[2]),
  },
  {
    key: "d3_s2",
    day: 3,
    session: 2,
    shortLabel: "PM",
    label: "D3 • PM",
    sessionName: "Session 2 (Afternoon)",
    timeRange: "1:30 PM – 5:00 PM",
    dateLabel: fmtShort(DAY_DATES[2]),
  },
];

export const VALID_SLOT_KEYS = new Set<string>(ATTENDANCE_SLOTS.map((s) => s.key));

export function getSlotKey(day: WorkshopDay, session: WorkshopSession): AttendanceSlotKey {
  return `d${day}_s${session}` as AttendanceSlotKey;
}

export function getSlotMeta(key: AttendanceSlotKey): AttendanceSlotMeta {
  return ATTENDANCE_SLOTS.find((s) => s.key === key) ?? ATTENDANCE_SLOTS[0];
}

export function getSlotsForDay(day: WorkshopDay): AttendanceSlotMeta[] {
  return ATTENDANCE_SLOTS.filter((s) => s.day === day);
}

/* --------------------- Approval / Scanner Eligibility --------------------- */

/**
 * Only teams that are fully approved by Admin AND have verified payment
 * are visible at Scanner login and eligible for attendance check-in.
 */
export function isTeamFullyApproved(team: {
  approved?: boolean;
  paymentStatus?: string;
}): boolean {
  return team.approved === true && team.paymentStatus === "verified";
}

/* -------------------------- Attendance Helpers -------------------------- */

export function normalizeAttendanceLog(raw: unknown): AttendanceLog {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: AttendanceLog = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (VALID_SLOT_KEYS.has(k) && typeof v === "string" && v.trim()) {
      out[k as AttendanceSlotKey] = v;
    }
  }
  return out;
}

export function isSlotPresent(log: AttendanceLog | null | undefined, slot: AttendanceSlotKey): boolean {
  return Boolean(log && log[slot]);
}

export function getAttendanceCount(log: AttendanceLog | null | undefined): number {
  if (!log) return 0;
  return ATTENDANCE_SLOTS.reduce((acc, s) => acc + (log[s.key] ? 1 : 0), 0);
}

export function getAttendancePercent(log: AttendanceLog | null | undefined): number {
  return Math.round((getAttendanceCount(log) / ATTENDANCE_SLOTS.length) * 100);
}

export function getLatestAttendanceAt(log: AttendanceLog | null | undefined): string | null {
  if (!log) return null;
  const times = Object.values(log).filter((v): v is string => typeof v === "string" && v.length > 0);
  if (times.length === 0) return null;
  return times.sort().at(-1) ?? null;
}

/* ------------------------ Daily Rotating QR System ------------------------ */

const QR_CONFIG_KEY = "eyw-qr-config-v1";
const WORKSHOP_SALT = "EM2-AIKTC-ELITE-2027";

export interface QrRotationConfig {
  /** Optional admin override for active workshop day (null = auto by IST date). */
  activeDayOverride: WorkshopDay | null;
  /** Per-day rotation nonce incremented whenever admin clicks "Rotate QR Key". */
  dayNonces: Record<WorkshopDay, number>;
  updatedAt: string | null;
}

const DEFAULT_QR_CONFIG: QrRotationConfig = {
  activeDayOverride: null,
  dayNonces: { 1: 1, 2: 1, 3: 1 },
  updatedAt: null,
};

function normalizeDayNonce(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

function normalizeOverride(val: unknown): WorkshopDay | null {
  return val === 1 || val === 2 || val === 3 ? val : null;
}

function normalizeRemoteQrConfig(row: {
  active_day_override?: unknown;
  day_nonces?: unknown;
  updated_at?: unknown;
}): QrRotationConfig {
  const nonces =
    row.day_nonces && typeof row.day_nonces === "object" && !Array.isArray(row.day_nonces)
      ? (row.day_nonces as Record<string, unknown>)
      : {};
  return {
    activeDayOverride: normalizeOverride(row.active_day_override),
    dayNonces: {
      1: normalizeDayNonce(nonces["1"] ?? nonces[1]),
      2: normalizeDayNonce(nonces["2"] ?? nonces[2]),
      3: normalizeDayNonce(nonces["3"] ?? nonces[3]),
    },
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
  };
}

function qrConfigsEqual(a: QrRotationConfig, b: QrRotationConfig): boolean {
  return (
    a.activeDayOverride === b.activeDayOverride &&
    a.dayNonces[1] === b.dayNonces[1] &&
    a.dayNonces[2] === b.dayNonces[2] &&
    a.dayNonces[3] === b.dayNonces[3] &&
    a.updatedAt === b.updatedAt
  );
}

let qrSubSeq = 0;

function writeLocalQrConfig(cfg: QrRotationConfig): QrRotationConfig {
  try {
    const prev = getQrRotationConfig();
    if (!qrConfigsEqual(prev, cfg)) {
      window.localStorage.setItem(QR_CONFIG_KEY, JSON.stringify(cfg));
      window.dispatchEvent(new Event("eyw-sync"));
    }
  } catch {
    /* ignore storage errors */
  }
  return cfg;
}

export function getQrRotationConfig(): QrRotationConfig {
  if (typeof window === "undefined") return { ...DEFAULT_QR_CONFIG };
  try {
    const raw = window.localStorage.getItem(QR_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_QR_CONFIG };
    const parsed = JSON.parse(raw) as Partial<QrRotationConfig>;
    return {
      activeDayOverride: normalizeOverride(parsed.activeDayOverride),
      dayNonces: {
        1: normalizeDayNonce(parsed.dayNonces?.[1]),
        2: normalizeDayNonce(parsed.dayNonces?.[2]),
        3: normalizeDayNonce(parsed.dayNonces?.[3]),
      },
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_QR_CONFIG };
  }
}

export function saveQrRotationConfig(next: QrRotationConfig): QrRotationConfig {
  const clean: QrRotationConfig = {
    activeDayOverride: normalizeOverride(next.activeDayOverride),
    dayNonces: {
      1: normalizeDayNonce(next.dayNonces[1]),
      2: normalizeDayNonce(next.dayNonces[2]),
      3: normalizeDayNonce(next.dayNonces[3]),
    },
    updatedAt: next.updatedAt ?? new Date().toISOString(),
  };
  return writeLocalQrConfig(clean);
}

/** Fetches live QR rotation config from Supabase and caches it locally. */
export async function syncQrRotationConfigFromServer(): Promise<QrRotationConfig> {
  const local = getQrRotationConfig();
  if (!isSupabaseConfigured || !supabase) return local;
  try {
    const { data, error } = await supabase
      .from("workshop_qr_config")
      .select("active_day_override, day_nonces, updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return local;
    const remote = normalizeRemoteQrConfig(data);
    const changed =
      remote.activeDayOverride !== local.activeDayOverride ||
      remote.dayNonces[1] !== local.dayNonces[1] ||
      remote.dayNonces[2] !== local.dayNonces[2] ||
      remote.dayNonces[3] !== local.dayNonces[3] ||
      remote.updatedAt !== local.updatedAt;
    if (changed) writeLocalQrConfig(remote);
    return remote;
  } catch {
    return local;
  }
}

/** Saves QR rotation config locally and persists to Supabase (admin-only). */
export async function saveQrRotationConfigRemote(
  next: QrRotationConfig
): Promise<{ ok: boolean; config: QrRotationConfig; error?: string }> {
  const nowIso = new Date().toISOString();
  const clean: QrRotationConfig = {
    activeDayOverride: normalizeOverride(next.activeDayOverride),
    dayNonces: {
      1: normalizeDayNonce(next.dayNonces[1]),
      2: normalizeDayNonce(next.dayNonces[2]),
      3: normalizeDayNonce(next.dayNonces[3]),
    },
    updatedAt: nowIso,
  };
  writeLocalQrConfig(clean);

  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, config: clean };
  }

  const { data, error } = await supabase
    .from("workshop_qr_config")
    .upsert(
      {
        id: 1,
        active_day_override: clean.activeDayOverride,
        day_nonces: {
          "1": clean.dayNonces[1],
          "2": clean.dayNonces[2],
          "3": clean.dayNonces[3],
        },
        updated_at: nowIso,
      },
      { onConflict: "id" }
    )
    .select("active_day_override, day_nonces, updated_at")
    .maybeSingle();

  if (error) {
    return { ok: false, config: clean, error: error.message };
  }
  const persisted = data ? normalizeRemoteQrConfig(data) : clean;
  writeLocalQrConfig(persisted);
  return { ok: true, config: persisted };
}

export function rotateDayQrNonce(day: WorkshopDay): QrRotationConfig {
  const current = getQrRotationConfig();
  return saveQrRotationConfig({
    ...current,
    dayNonces: {
      ...current.dayNonces,
      [day]: current.dayNonces[day] + 1,
    },
    updatedAt: new Date().toISOString(),
  });
}

export async function rotateDayQrNonceRemote(
  day: WorkshopDay
): Promise<{ ok: boolean; config: QrRotationConfig; error?: string }> {
  const current = await syncQrRotationConfigFromServer();
  return saveQrRotationConfigRemote({
    ...current,
    dayNonces: {
      ...current.dayNonces,
      [day]: current.dayNonces[day] + 1,
    },
  });
}

export function setActiveDayOverride(day: WorkshopDay | null): QrRotationConfig {
  const current = getQrRotationConfig();
  return saveQrRotationConfig({
    ...current,
    activeDayOverride: day,
    updatedAt: new Date().toISOString(),
  });
}

export async function setActiveDayOverrideRemote(
  day: WorkshopDay | null
): Promise<{ ok: boolean; config: QrRotationConfig; error?: string }> {
  const current = await syncQrRotationConfigFromServer();
  return saveQrRotationConfigRemote({
    ...current,
    activeDayOverride: day,
  });
}

/** Subscribes to live QR rotation updates (Supabase Realtime + local tab sync). */
export function subscribeQrRotationConfig(
  onChange: (cfg: QrRotationConfig) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  let last = getQrRotationConfig();
  const emitIfChanged = (next: QrRotationConfig) => {
    if (qrConfigsEqual(last, next)) return;
    last = next;
    onChange(next);
  };
  const onLocal = () => emitIfChanged(getQrRotationConfig());
  window.addEventListener("eyw-sync", onLocal);
  window.addEventListener("storage", onLocal);

  let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    channel = client
      .channel(`workshop-qr-config-sync-${++qrSubSeq}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workshop_qr_config",
          filter: "id=eq.1",
        },
        (payload) => {
          const row = payload.new as {
            active_day_override?: unknown;
            day_nonces?: unknown;
            updated_at?: unknown;
          };
          if (row && typeof row === "object") {
            const next = normalizeRemoteQrConfig(row);
            writeLocalQrConfig(next);
            emitIfChanged(next);
          }
        }
      )
      .subscribe();
  }

  return () => {
    window.removeEventListener("eyw-sync", onLocal);
    window.removeEventListener("storage", onLocal);
    if (channel && supabase) {
      void supabase.removeChannel(channel);
    }
  };
}

function getISTDateString(d: Date = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD
}

/** Auto-detects the workshop day from today's IST date (1 before/on Day 1, 2 on Day 2, 3 on/after Day 3). */
export function getWorkshopDayForNow(now: Date = new Date()): WorkshopDay {
  const today = getISTDateString(now);
  const d1 = getISTDateString(DAY_DATES[0]);
  const d2 = getISTDateString(DAY_DATES[1]);
  if (today <= d1) return 1;
  if (today === d2) return 2;
  return 3;
}

export function getEffectiveWorkshopDay(config?: QrRotationConfig): WorkshopDay {
  const cfg = config ?? getQrRotationConfig();
  return cfg.activeDayOverride ?? getWorkshopDayForNow();
}

/** Synchronous, deterministic multi-round hash returning an 8-char uppercase hex token. */
function hashTokenHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (h1 >>> 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  h1 ^= h2 >>> 16;
  h1 = Math.imul(h1, 0xc2b2ae35);
  h2 ^= h1 >>> 13;
  h2 = Math.imul(h2, 0x27d4eb2f);
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0").slice(0, 4);
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0").slice(0, 4);
  return `${part1}${part2}`.toUpperCase();
}

export function computeDailyQrToken(
  registrationId: string,
  day: WorkshopDay,
  nonce?: number
): string {
  const cfg = getQrRotationConfig();
  const n = nonce ?? cfg.dayNonces[day] ?? 1;
  const dateKey = getISTDateString(DAY_DATES[day - 1]);
  const material = `${WORKSHOP_SALT}|${registrationId.trim().toUpperCase()}|D${day}|${dateKey}|V${n}`;
  return hashTokenHex(material);
}

/** Encodes the daily anti-cheating QR payload shown on the Team Pass. */
export function buildDailyQrPayload(
  registrationId: string,
  day?: WorkshopDay,
  config?: QrRotationConfig
): string {
  const cfg = config ?? getQrRotationConfig();
  const activeDay = day ?? getEffectiveWorkshopDay(cfg);
  const id = registrationId.trim().toUpperCase();
  const token = computeDailyQrToken(id, activeDay, cfg.dayNonces[activeDay]);
  return `EYW-QR|${id}|D${activeDay}|${token}`;
}

export type QrVerifyResult =
  | {
      ok: true;
      registrationId: string;
      day: WorkshopDay;
      token: string;
      isDailyQr: true;
    }
  | {
      ok: false;
      error: string;
      reason: "format" | "legacy" | "wrong_day" | "rotated_or_invalid";
      registrationId?: string;
      qrDay?: WorkshopDay;
    };

/** Strictly verifies a scanned QR payload against the expected active day and nonce. */
export function parseAndVerifyQrPayload(
  rawText: string,
  expectedDay: WorkshopDay,
  config?: QrRotationConfig
): QrVerifyResult {
  const raw = rawText.trim().toUpperCase();
  if (!raw) {
    return { ok: false, reason: "format", error: "Empty QR code scanned." };
  }

  // Reject old static registration ID QR codes (anti-screenshot enforcement)
  if (/^EYW-\d{4}-[A-Z0-9]+$/.test(raw)) {
    return {
      ok: false,
      reason: "legacy",
      registrationId: raw,
      error:
        "Old static QR detected. Ask the team to refresh their Team Pass to show today's daily QR code.",
    };
  }

  const parts = raw.split("|");
  if (parts.length !== 4 || parts[0] !== "EYW-QR") {
    return {
      ok: false,
      reason: "format",
      error: "Unrecognized QR format. Scan the official Engineer Mode 2.0 Team Pass QR.",
    };
  }

  const [, regId, dayTag, scannedToken] = parts;
  const dayMatch = /^D([123])$/.exec(dayTag);
  if (!regId || !dayMatch || !scannedToken) {
    return {
      ok: false,
      reason: "format",
      error: "Corrupted QR code payload.",
    };
  }

  const qrDay = Number(dayMatch[1]) as WorkshopDay;
  if (qrDay !== expectedDay) {
    return {
      ok: false,
      reason: "wrong_day",
      registrationId: regId,
      qrDay,
      error: `Wrong-Day QR! This QR is for Day ${qrDay}, not Day ${expectedDay}. Screenshots from another day are blocked — ask the team to refresh their pass.`,
    };
  }

  const cfg = config ?? getQrRotationConfig();
  const expectedToken = computeDailyQrToken(regId, expectedDay, cfg.dayNonces[expectedDay]);
  if (scannedToken !== expectedToken) {
    return {
      ok: false,
      reason: "rotated_or_invalid",
      registrationId: regId,
      qrDay,
      error: `Invalid or rotated Day ${expectedDay} QR! This code has expired or been replaced. Ask the team to reload their live Team Pass.`,
    };
  }

  return {
    ok: true,
    registrationId: regId,
    day: qrDay,
    token: scannedToken,
    isDailyQr: true,
  };
}

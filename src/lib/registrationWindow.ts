import { useEffect, useState } from "react";
import { COMMUNITY_WHATSAPP_URL } from "../data/workshop";
import { isSupabaseConfigured, supabase } from "./supabase";

export interface RegistrationWindowConfig {
  closed: boolean;
  headline: string;
  subtext: string;
  /** Optional ISO / datetime-local string for a live opening countdown. */
  opensAt: string;
  /** Admin-configurable WhatsApp Community link for general updates. */
  communityUrl: string;
}

export const REG_WINDOW_KEY = "eyw-reg-window";
export const REG_WINDOW_EVENT = "eyw-reg-window-change";

export const DEFAULT_REG_WINDOW: RegistrationWindowConfig = {
  closed: false,
  headline: "Registrations Opening Soon",
  subtext:
    "Engineer Mode 2.0 seats drop shortly. Limited teams, take-home RC car kit, and IITB e-Yantra Lab Initiative Certificate — stay ready!",
  opensAt: "",
  communityUrl: COMMUNITY_WHATSAPP_URL,
};

export function safeCommunityUrl(raw?: string | null): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return "";
  } catch {
    return "";
  }
}

function normalizeRegWindow(raw: {
  closed?: unknown;
  headline?: unknown;
  subtext?: unknown;
  opensAt?: unknown;
  opens_at?: unknown;
  communityUrl?: unknown;
  community_url?: unknown;
}): RegistrationWindowConfig {
  const opensVal = raw.opensAt ?? raw.opens_at;
  const commVal = raw.communityUrl ?? raw.community_url;
  return {
    closed: Boolean(raw.closed),
    headline:
      typeof raw.headline === "string" && raw.headline.trim()
        ? raw.headline
        : DEFAULT_REG_WINDOW.headline,
    subtext:
      typeof raw.subtext === "string" && raw.subtext.trim()
        ? raw.subtext
        : DEFAULT_REG_WINDOW.subtext,
    opensAt: typeof opensVal === "string" ? opensVal.trim() : "",
    communityUrl:
      typeof commVal === "string" && commVal.trim()
        ? commVal.trim()
        : COMMUNITY_WHATSAPP_URL,
  };
}

function regWindowsEqual(a: RegistrationWindowConfig, b: RegistrationWindowConfig): boolean {
  return (
    a.closed === b.closed &&
    a.headline === b.headline &&
    a.subtext === b.subtext &&
    a.opensAt === b.opensAt &&
    a.communityUrl === b.communityUrl
  );
}

let regSubSeq = 0;

function writeLocalRegWindow(clean: RegistrationWindowConfig): RegistrationWindowConfig {
  if (typeof window !== "undefined") {
    try {
      const prev = getRegistrationWindow();
      if (!regWindowsEqual(prev, clean)) {
        window.localStorage.setItem(REG_WINDOW_KEY, JSON.stringify(clean));
        window.dispatchEvent(new CustomEvent(REG_WINDOW_EVENT, { detail: clean }));
      }
    } catch {
      /* ignore storage quota errors */
    }
  }
  return clean;
}

export function getRegistrationWindow(): RegistrationWindowConfig {
  if (typeof window === "undefined") return DEFAULT_REG_WINDOW;
  try {
    const raw = window.localStorage.getItem(REG_WINDOW_KEY);
    if (!raw) return DEFAULT_REG_WINDOW;
    return normalizeRegWindow(JSON.parse(raw) as Partial<RegistrationWindowConfig>);
  } catch {
    return DEFAULT_REG_WINDOW;
  }
}

export function setRegistrationWindow(
  next: RegistrationWindowConfig
): RegistrationWindowConfig {
  const clean: RegistrationWindowConfig = {
    closed: Boolean(next.closed),
    headline: next.headline.trim() || DEFAULT_REG_WINDOW.headline,
    subtext: next.subtext.trim() || DEFAULT_REG_WINDOW.subtext,
    opensAt: next.opensAt.trim(),
    communityUrl: next.communityUrl.trim(),
  };
  return writeLocalRegWindow(clean);
}

/** Fetches the live Registration Window / Hype Mode config from Supabase. */
export async function syncRegistrationWindowFromServer(): Promise<RegistrationWindowConfig> {
  const local = getRegistrationWindow();
  if (!isSupabaseConfigured || !supabase) return local;
  try {
    let { data, error } = await supabase
      .from("workshop_reg_window")
      .select("closed, headline, subtext, opens_at, community_url")
      .eq("id", 1)
      .maybeSingle();

    if (error && error.message.toLowerCase().includes("community_url")) {
      const fallback = await supabase
        .from("workshop_reg_window")
        .select("closed, headline, subtext, opens_at")
        .eq("id", 1)
        .maybeSingle();
      data = fallback.data ? { ...fallback.data, community_url: local.communityUrl } : null;
      error = fallback.error;
    }

    if (error || !data) return local;
    const remote = normalizeRegWindow(data);
    if (!regWindowsEqual(remote, local)) writeLocalRegWindow(remote);
    return remote;
  } catch {
    return local;
  }
}

/** Saves Registration Window / Hype Mode locally and persists to Supabase (admin-only). */
export async function saveRegistrationWindowRemote(
  next: RegistrationWindowConfig
): Promise<{ ok: boolean; config: RegistrationWindowConfig; error?: string; warning?: string }> {
  const clean = setRegistrationWindow(next);
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, config: clean };
  }
  const nowIso = new Date().toISOString();
  let { data, error } = await supabase
    .from("workshop_reg_window")
    .upsert(
      {
        id: 1,
        closed: clean.closed,
        headline: clean.headline,
        subtext: clean.subtext,
        opens_at: clean.opensAt,
        community_url: clean.communityUrl,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    )
    .select("closed, headline, subtext, opens_at, community_url")
    .maybeSingle();

  let warning: string | undefined;
  if (error && error.message.toLowerCase().includes("community_url")) {
    const fallback = await supabase
      .from("workshop_reg_window")
      .upsert(
        {
          id: 1,
          closed: clean.closed,
          headline: clean.headline,
          subtext: clean.subtext,
          opens_at: clean.opensAt,
          updated_at: nowIso,
        },
        { onConflict: "id" }
      )
      .select("closed, headline, subtext, opens_at")
      .maybeSingle();
    if (!fallback.error) {
      data = fallback.data ? { ...fallback.data, community_url: clean.communityUrl } : null;
      error = null;
      warning = "Saved — run SQL migration to add community_url column for cross-device link sync";
    } else {
      error = fallback.error;
    }
  }

  if (error) {
    return { ok: false, config: clean, error: error.message };
  }
  const persisted = data ? normalizeRegWindow(data) : clean;
  writeLocalRegWindow(persisted);
  return { ok: true, config: persisted, warning };
}

/** Subscribes to live Hype Mode updates (Supabase Realtime + local tab sync). */
export function subscribeRegistrationWindow(
  onChange: (cfg: RegistrationWindowConfig) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  let last = getRegistrationWindow();
  const emitIfChanged = (next: RegistrationWindowConfig) => {
    if (regWindowsEqual(last, next)) return;
    last = next;
    onChange(next);
  };
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<RegistrationWindowConfig>).detail;
    emitIfChanged(detail ?? getRegistrationWindow());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === REG_WINDOW_KEY) emitIfChanged(getRegistrationWindow());
  };
  window.addEventListener(REG_WINDOW_EVENT, onCustom);
  window.addEventListener("storage", onStorage);

  let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
  if (isSupabaseConfigured && supabase) {
    channel = supabase
      .channel(`workshop-reg-window-sync-${++regSubSeq}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workshop_reg_window",
          filter: "id=eq.1",
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row && typeof row === "object") {
            const next = normalizeRegWindow(row);
            writeLocalRegWindow(next);
            emitIfChanged(next);
          }
        }
      )
      .subscribe();
  }

  return () => {
    window.removeEventListener(REG_WINDOW_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
    if (channel && supabase) {
      void supabase.removeChannel(channel);
    }
  };
}

export function useRegistrationWindow(): RegistrationWindowConfig {
  const [config, setConfig] = useState<RegistrationWindowConfig>(() =>
    getRegistrationWindow()
  );

  useEffect(() => {
    const unsub = subscribeRegistrationWindow(setConfig);
    void syncRegistrationWindowFromServer().then(setConfig);
    return unsub;
  }, []);

  return config;
}

/* ---------------- 2-Hour Team Allotment Preference Tracking ---------------- */

export type AllotPref = "pending" | "wants_team" | "stay_solo";

const ALLOT_PREF_KEY = "eyw-team-allot-prefs";

export function getAllotPrefs(): Record<string, AllotPref> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ALLOT_PREF_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function setAllotPref(teamId: string, pref: AllotPref): Record<string, AllotPref> {
  const all = getAllotPrefs();
  all[teamId] = pref;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ALLOT_PREF_KEY, JSON.stringify(all));
    } catch {
      /* ignore quota errors */
    }
  }
  return all;
}

export function buildOutreachWhatsAppUrl(
  rawPhone: string,
  leaderName: string,
  teamName: string
): string {
  const digits = rawPhone.replace(/\D/g, "");
  const phone = digits.length === 10 ? `91${digits}` : digits;
  const msg = [
    `Hi ${leaderName}! 👋`,
    `This is the Elite Club (ECS, AIKTC) organizing team for *Engineer Mode 2.0*.`,
    `We noticed your team *"${teamName}"* didn't fill all 4 seats within the 2-hour invite window.`,
    ``,
    `Would you like to:`,
    `1️⃣ Stay solo / with your current members`,
    `2️⃣ Get paired with other participants by our admin team?`,
    ``,
    `Reply YES to be paired, and your updated team will show directly on your Team Pass!`,
  ].join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

import { useEffect, useState } from "react";

export interface RegistrationWindowConfig {
  closed: boolean;
  headline: string;
  subtext: string;
  /** Optional ISO / datetime-local string for a live opening countdown. */
  opensAt: string;
}

export const REG_WINDOW_KEY = "eyw-reg-window";
export const REG_WINDOW_EVENT = "eyw-reg-window-change";

export const DEFAULT_REG_WINDOW: RegistrationWindowConfig = {
  closed: false,
  headline: "Registrations Opening Soon",
  subtext:
    "Engineer Mode 2.0 seats drop shortly. Limited teams, take-home RC car kit, and IITB e-Yantra Lab Initiative Certificate — stay ready!",
  opensAt: "",
};

export function getRegistrationWindow(): RegistrationWindowConfig {
  if (typeof window === "undefined") return DEFAULT_REG_WINDOW;
  try {
    const raw = window.localStorage.getItem(REG_WINDOW_KEY);
    if (!raw) return DEFAULT_REG_WINDOW;
    const parsed = JSON.parse(raw) as Partial<RegistrationWindowConfig>;
    return {
      closed: Boolean(parsed.closed),
      headline:
        typeof parsed.headline === "string" && parsed.headline.trim()
          ? parsed.headline
          : DEFAULT_REG_WINDOW.headline,
      subtext:
        typeof parsed.subtext === "string" && parsed.subtext.trim()
          ? parsed.subtext
          : DEFAULT_REG_WINDOW.subtext,
      opensAt: typeof parsed.opensAt === "string" ? parsed.opensAt : "",
    };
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
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REG_WINDOW_KEY, JSON.stringify(clean));
    } catch {
      /* ignore storage quota errors */
    }
    window.dispatchEvent(new CustomEvent(REG_WINDOW_EVENT, { detail: clean }));
  }
  return clean;
}

export function useRegistrationWindow(): RegistrationWindowConfig {
  const [config, setConfig] = useState<RegistrationWindowConfig>(() =>
    getRegistrationWindow()
  );

  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<RegistrationWindowConfig>).detail;
      setConfig(detail ?? getRegistrationWindow());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === REG_WINDOW_KEY) setConfig(getRegistrationWindow());
    };
    window.addEventListener(REG_WINDOW_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(REG_WINDOW_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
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

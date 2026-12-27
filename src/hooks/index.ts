import { useEffect, useState } from "react";
import { INITIAL_TEAMS, TOTAL_TEAMS } from "../data/workshop";

/* Live countdown to a target date ------------------------------------ */
export function useCountdown(target: Date) {
  const calc = () => {
    const diff = Math.max(0, target.getTime() - Date.now());
    return {
      days: Math.floor(diff / 86_400_000),
      hours: Math.floor(diff / 3_600_000) % 24,
      mins: Math.floor(diff / 60_000) % 60,
      secs: Math.floor(diff / 1_000) % 60,
    };
  };
  const [t, setT] = useState(calc);
  let last = t;
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = calc();
      const changed =
        next.days !== last.days ||
        next.hours !== last.hours ||
        next.mins !== last.mins ||
        next.secs !== last.secs;
      if (changed) {
        last = next;
        setT(next);
      }
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return t;
}

/* localStorage-backed state (synced across all instances) ------------ */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  const set = (v: T | ((prev: T) => T)) => {
    setValue((prev) => {
      const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* storage unavailable — ignore */
      }
      /* keep every other instance of this key in sync AFTER writing */
      window.setTimeout(() => window.dispatchEvent(new Event("eyw-sync")), 0);
      return next;
    });
  };

  useEffect(() => {
    const handler = () => {
      try {
        const raw = window.localStorage.getItem(key);
        setValue(raw ? (JSON.parse(raw) as T) : initial);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("eyw-sync", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("eyw-sync", handler);
      window.removeEventListener("storage", handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, set] as const;
}

/* Simulated live team tracker — only 15 teams fit in the lab. ------- */
export function useSeats() {
  return { claimed: INITIAL_TEAMS, total: TOTAL_TEAMS };
}

/* Team pass shared state ---------------------------------------------- */
/* Reads the saved pass and re-renders when it changes (same tab or other tabs). */

import type { JoinedTeam } from "../lib/teamJoin";

export const PASS_EVENT = "eyw-pass-changed";
export const JOINED_EVENT = "eyw-joined-changed";

export function notifyPassChanged() {
  window.dispatchEvent(new Event(PASS_EVENT));
}

export function notifyJoinedChanged() {
  window.dispatchEvent(new Event(JOINED_EVENT));
}

function useStored<T>(key: string, eventName: string): T | null {
  const [value, setValue] = useState<T | null>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handler = () => {
      try {
        const raw = window.localStorage.getItem(key);
        setValue(raw ? (JSON.parse(raw) as T) : null);
      } catch {
        setValue(null);
      }
    };
    window.addEventListener(eventName, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(eventName, handler);
      window.removeEventListener("storage", handler);
    };
  }, [key, eventName]);

  return value;
}

export function useTeamPass<T = unknown>(): T | null {
  return useStored<T>("eyw-team-pass", PASS_EVENT);
}

export function useJoinedTeam(): JoinedTeam | null {
  return useStored<JoinedTeam>("eyw-joined-team", JOINED_EVENT);
}

/* Download a text blob ------------------------------------------------ */
export function downloadText(filename: string, text: string, mime = "text/plain") {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

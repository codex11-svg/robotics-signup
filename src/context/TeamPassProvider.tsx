/* ------------------------------------------------------------------ */
/*  TeamPassProvider — one source of truth for the active team pass     */
/*                                                                    */
/*  Persists the unified record in `em2_team_pass_v1` and reconciles     */
/*  it with the legacy operational keys (`eyw-team-pass` /              */
/*  `eyw-joined-team`) so older registrations keep working.             */
/* ------------------------------------------------------------------ */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  APPROVAL_TIMEOUT_MS,
  TEAM_PASS_API_PATH,
  TEAM_PASS_STORAGE_KEY,
  type ApprovalStatus,
  type TeamPassRecord,
} from "../../types/teamPass";
import { fetchTeam } from "../lib/db";
import { isSupabaseConfigured } from "../lib/supabase";

export interface TeamPassRecordExt extends TeamPassRecord {
  /** Internal: which member is the registration leader. */
  leaderId?: string;
  /** Internal: WhatsApp group link once an organizer approves the team. */
  whatsappGroupLink?: string | null;
}

interface LegacyPass {
  id: string;
  teamName: string;
  leader: { name: string };
  members: { name: string }[];
  approved?: boolean;
  whatsappGroupLink?: string | null;
}

interface JoinedLegacy {
  tid: string;
  teamName: string;
  member: { name: string };
  status?: string;
}

interface TeamPassContextValue {
  record: TeamPassRecordExt | null;
  isChecking: boolean;
  error: string | null;
  notFound: boolean;
  status: "idle" | "loading" | "ready" | "error";
  refresh: () => Promise<void>;
  switchTeam: () => void;
  setRecord: (record: TeamPassRecordExt | null) => void;
}

const TeamPassContext = createContext<TeamPassContextValue | null>(null);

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
  } catch {
    /* storage unavailable — the app still works in memory */
  }
}

function memberId(prefix: string, index: number) {
  return `${prefix}-${index}`;
}

function recordFromLegacyPass(
  pass: LegacyPass,
  opts: {
    leaderId?: string;
    lastCheckedAt?: string | null;
    isCachedFallback?: boolean;
  } = {}
): TeamPassRecordExt {
  const leaderId = opts.leaderId ?? memberId("leader", 0);
  return {
    registrationId: pass.id,
    teamName: pass.teamName,
    members: [
      { id: leaderId, name: pass.leader.name },
      ...pass.members.map((m, i) => ({ id: memberId("member", i + 1), name: m.name })),
    ],
    approvalStatus: pass.approved ? "approved" : "pending",
    lastCheckedAt: opts.lastCheckedAt ?? null,
    isCachedFallback: opts.isCachedFallback ?? false,
    leaderId,
    whatsappGroupLink: pass.whatsappGroupLink ?? null,
  };
}

function recordFromJoined(joined: JoinedLegacy): TeamPassRecordExt {
  const memberIdValue = memberId("joined", 0);
  return {
    registrationId: joined.tid,
    teamName: joined.teamName,
    members: [{ id: memberIdValue, name: joined.member.name }],
    approvalStatus: joined.status === "approved" ? "approved" : "pending",
    lastCheckedAt: null,
    isCachedFallback: false,
    leaderId: memberIdValue,
    whatsappGroupLink: null,
  };
}

function sameRecord(a: TeamPassRecordExt | null, b: TeamPassRecordExt | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.registrationId !== b.registrationId ||
    a.teamName !== b.teamName ||
    a.approvalStatus !== b.approvalStatus ||
    a.lastCheckedAt !== b.lastCheckedAt ||
    a.isCachedFallback !== b.isCachedFallback ||
    a.leaderId !== b.leaderId ||
    a.whatsappGroupLink !== b.whatsappGroupLink ||
    a.members.length !== b.members.length
  ) {
    return false;
  }
  return a.members.every(
    (m, i) => m.id === b.members[i].id && m.name === b.members[i].name && m.rollNo === b.members[i].rollNo
  );
}

export function recordFromTeamPass(
  pass: LegacyPass,
  prev?: TeamPassRecordExt | null
): TeamPassRecordExt {
  const base = prev && prev.registrationId === pass.id ? prev : null;
  const merged = recordFromLegacyPass(pass, {
    leaderId: base?.leaderId,
    lastCheckedAt: base?.lastCheckedAt ?? null,
    isCachedFallback: base?.isCachedFallback ?? false,
  });
  merged.whatsappGroupLink = pass.whatsappGroupLink ?? null;
  return merged;
}

function loadInitial(): TeamPassRecordExt | null {
  const canonical = readJSON<TeamPassRecordExt | null>(TEAM_PASS_STORAGE_KEY, null);
  if (canonical?.registrationId && canonical.teamName) return canonical;

  const legacy = readJSON<LegacyPass | null>("eyw-team-pass", null);
  if (legacy?.id && legacy.teamName) return recordFromLegacyPass(legacy);

  const joined = readJSON<JoinedLegacy | null>("eyw-joined-team", null);
  if (joined?.tid && joined.teamName) return recordFromJoined(joined);

  return null;
}

export function TeamPassProvider({ children }: { children: ReactNode }) {
  const [record, setRecordState] = useState<TeamPassRecordExt | null>(loadInitial);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const recordRef = useRef(record);

  useEffect(() => {
    recordRef.current = record;
  }, [record]);

  useEffect(() => {
    if (!record) return;
    writeJSON(TEAM_PASS_STORAGE_KEY, record);
  }, [record]);

  const reconcile = useCallback(() => {
    const legacy = readJSON<LegacyPass | null>("eyw-team-pass", null);
    const joined = readJSON<JoinedLegacy | null>("eyw-joined-team", null);

    setRecordState((prev) => {
      if (legacy?.id && legacy.teamName) {
        const next = recordFromTeamPass(legacy as unknown as LegacyPass, prev);
        return sameRecord(prev, next) ? prev : next;
      }
      if (joined?.tid && joined.teamName) {
        if (prev && prev.registrationId === joined.tid) return prev;
        return recordFromJoined(joined);
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    reconcile();
    window.addEventListener("eyw-sync", reconcile);
    window.addEventListener("storage", reconcile);
    return () => {
      window.removeEventListener("eyw-sync", reconcile);
      window.removeEventListener("storage", reconcile);
    };
  }, [reconcile]);

  const refresh = useCallback(async () => {
    const current = recordRef.current;
    if (!current?.registrationId) return;

    setIsChecking(true);
    setError(null);
    setStatus("loading");

    const search = new URLSearchParams(window.location.search);
    const forceMockError = search.get("mockError") === "1";
    const forceMock404 = search.get("mock404") === "1";

    /* In production with Supabase configured (and no dev mock flags), read
     * directly from the authoritative database instead of the dev-only Vite
     * middleware endpoint (which does not exist on static Vercel hosting). */
    if (isSupabaseConfigured && !forceMockError && !forceMock404) {
      try {
        const fresh = await fetchTeam(current.registrationId);
        if (!fresh) {
          setNotFound(true);
          setStatus("ready");
          return;
        }
        const checkedAt = new Date().toISOString();
        setRecordState((prev) => {
          if (!prev) return prev;
          const next = recordFromTeamPass(fresh, {
            ...prev,
            lastCheckedAt: checkedAt,
            isCachedFallback: false,
          });
          return sameRecord(prev, next) ? prev : next;
        });
        /* Keep legacy operational pass key synced so WhatsApp/members stay fresh,
         * while preserving local-only invite state for the same team. */
        const existingPass = readJSON<(LegacyPass & { invite?: unknown }) | null>("eyw-team-pass", null);
        const mergedPass =
          existingPass && existingPass.id === fresh.id && existingPass.invite
            ? { ...fresh, invite: existingPass.invite }
            : fresh;
        writeJSON("eyw-team-pass", mergedPass);
        window.dispatchEvent(new Event("eyw-sync"));
        setNotFound(false);
        setStatus("ready");
      } catch {
        setRecordState((prev) => (prev ? { ...prev, isCachedFallback: true } : prev));
        setError("We couldn't reach the approval service. Showing your last saved status.");
        setStatus("error");
      } finally {
        setIsChecking(false);
      }
      return;
    }

    const url = new URL(TEAM_PASS_API_PATH, window.location.origin);
    url.searchParams.set("registrationId", current.registrationId);
    if (forceMockError) url.searchParams.set("mockError", "1");
    if (forceMock404) url.searchParams.set("mock404", "1");

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), APPROVAL_TIMEOUT_MS);

    try {
      const response = await fetch(url.toString(), {
        signal: controller.signal,
        cache: "no-store",
      });

      if (response.status === 404) {
        /* A real 404 is never auto-cleared. If Supabase is configured and
         * knows the team, use that authoritative record instead. */
        if (isSupabaseConfigured) {
          const fresh = await fetchTeam(current.registrationId);
          if (fresh) {
            setRecordState((prev) =>
              prev
                ? recordFromTeamPass(fresh, {
                    ...prev,
                    lastCheckedAt: new Date().toISOString(),
                    isCachedFallback: false,
                  })
                : prev
            );
            setNotFound(false);
            setStatus("ready");
            return;
          }
        }
        /* Keep the cached record intact until the user explicitly switches. */
        setNotFound(true);
        setStatus("ready");
        return;
      }

      if (!response.ok) throw new Error(`Status request failed (${response.status})`);

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("application/json")) {
        throw new Error("Status endpoint did not return JSON.");
      }

      const data = (await response.json()) as {
        registrationId: string;
        teamName: string;
        approvalStatus: Exclude<ApprovalStatus, "unknown">;
        checkedAt: string;
        whatsappInviteUrl?: string;
      };

      setRecordState((prev) => {
        if (!prev) return prev;
        const next: TeamPassRecordExt = {
          ...prev,
          registrationId: data.registrationId || prev.registrationId,
          teamName:
            data.teamName && data.teamName !== "Your Team" ? data.teamName : prev.teamName,
          approvalStatus: data.approvalStatus,
          lastCheckedAt: data.checkedAt,
          isCachedFallback: false,
          whatsappGroupLink: data.whatsappInviteUrl ?? prev.whatsappGroupLink ?? null,
        };
        return sameRecord(prev, next) ? prev : next;
      });
      setNotFound(false);
      setStatus("ready");
    } catch {
      /* Timeout / network / 5xx: keep the cache, preserve lastCheckedAt. */
      setRecordState((prev) => (prev ? { ...prev, isCachedFallback: true } : prev));
      setError("We couldn't reach the approval service. Showing your last saved status.");
      setStatus("error");
    } finally {
      window.clearTimeout(timer);
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!recordRef.current) return;
    void refresh();
    // Refresh once on mount when a pass is available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchTeam = useCallback(() => {
    try {
      window.localStorage.removeItem(TEAM_PASS_STORAGE_KEY);
      window.localStorage.removeItem("eyw-team-pass");
      window.localStorage.removeItem("eyw-joined-team");
    } catch {
      /* ignore */
    }
    setRecordState(null);
    setNotFound(false);
    setError(null);
    setStatus("idle");
    window.dispatchEvent(new Event("eyw-sync"));
    window.location.hash = "#register";
  }, []);

  const setRecord = useCallback((next: TeamPassRecordExt | null) => {
    setRecordState((prev) => (sameRecord(prev, next) ? prev : next));
  }, []);

  const value = useMemo<TeamPassContextValue>(
    () => ({ record, isChecking, error, notFound, status, refresh, switchTeam, setRecord }),
    [record, isChecking, error, notFound, status, refresh, switchTeam, setRecord]
  );

  return <TeamPassContext.Provider value={value}>{children}</TeamPassContext.Provider>;
}

export function useTeamPassRecord(): TeamPassContextValue {
  const context = useContext(TeamPassContext);
  if (!context) {
    throw new Error("useTeamPassRecord must be used inside <TeamPassProvider>.");
  }
  return context;
}
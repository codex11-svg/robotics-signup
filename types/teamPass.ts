/* ------------------------------------------------------------------ */
/*  Engineer Mode 2.0 — unified team pass contract                       */
/* ------------------------------------------------------------------ */

export type ApprovalStatus = "pending" | "approved" | "rejected" | "unknown";

export interface TeamMember {
  id: string;
  name: string;
  rollNo?: string;
}

export interface TeamPassRecord {
  registrationId: string; // e.g., "EYW-2026-F7GFCP"
  teamName: string; // Single source of truth across Hero CTA & Pass card
  members: TeamMember[];
  approvalStatus: ApprovalStatus;
  lastCheckedAt: string | null; // ISO timestamp
  isCachedFallback: boolean;
}

export const TEAM_PASS_STORAGE_KEY = "em2_team_pass_v1";

/** GET /api/team-pass/status?registrationId=EYW-2026-F7GFCP */
export interface ApprovalStatusResponse {
  registrationId: string;
  teamName: string;
  approvalStatus: Exclude<ApprovalStatus, "unknown">;
  checkedAt: string; // ISO timestamp from server
  whatsappInviteUrl?: string;
}

export const TEAM_PASS_API_PATH = "/api/team-pass/status";
export const APPROVAL_TIMEOUT_MS = 6_000;

export const APPROVAL_FALLBACK_MESSAGE =
  "Saved on this device; showing last known status";

export const NOT_FOUND_MESSAGE =
  "We couldn't find this Registration ID on our servers.";

export const ORGANIZER_EMAIL = "engineermode@aiktc.ac.in";

export function createTeamMember(id: string, name: string, rollNo?: string): TeamMember {
  return { id, name, ...(rollNo ? { rollNo } : {}) };
}
/* ------------------------------------------------------------------ */
/*  Dev-only team pass status API                                      */
/*                                                                    */
/*  This file uses the Next-style App Router route signature so it can */
/*  also be dropped into a Next.js app unchanged. In this Vite project */
/*  a dev/preview middleware imports GET and serves the same endpoint. */
/* ------------------------------------------------------------------ */

import {
  type ApprovalStatusResponse,
  type ApprovalStatus,
} from "../../../../types/teamPass";

interface MockApproval {
  teamName: string;
  approvalStatus: Exclude<ApprovalStatus, "unknown">;
  whatsappInviteUrl?: string;
}

const MOCK_APPROVALS: Record<string, MockApproval> = {
  "EYW-2026-F7GFCP": {
    teamName: "Nova Circuit",
    approvalStatus: "approved",
    whatsappInviteUrl: "https://chat.whatsapp.com/invite/novacircuit",
  },
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const registrationId = url.searchParams.get("registrationId")?.trim() ?? "";

  if (url.searchParams.get("mockError") === "1") {
    return json({ error: "Team pass status service is temporarily unavailable." }, 503);
  }

  /* Dev-only hook so the 404 / "Switch / Register New Team" flow can be
   * exercised without a database. */
  if (url.searchParams.get("mock404") === "1") {
    return json({ error: "Registration not found." }, 404);
  }

  if (!registrationId) {
    return json({ error: "registrationId is required." }, 400);
  }

  const mock = MOCK_APPROVALS[registrationId];
  const response: ApprovalStatusResponse = {
    registrationId,
    teamName: mock?.teamName ?? "Your Team",
    approvalStatus: mock?.approvalStatus ?? "pending",
    checkedAt: new Date().toISOString(),
  };
  if (mock?.whatsappInviteUrl) response.whatsappInviteUrl = mock.whatsappInviteUrl;

  return json(response, 200);
}
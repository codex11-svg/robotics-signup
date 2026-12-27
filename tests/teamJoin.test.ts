/* ------------------------------------------------------------------ */
/*  Functional tests for the secure team invite / join protocol.       */
/*  Run with: npx tsx tests/teamJoin.test.ts                           */
/* ------------------------------------------------------------------ */

// Minimal browser stubs (teamJoin uses window.location for links)
(globalThis as unknown as { window: unknown }).window = {
  location: { origin: "https://test.local", pathname: "/" },
};

import {
  INVITE_TTL_MS,
  applyReceiptToPass,
  buildInvite,
  buildReceiptLink,
  inviteLink,
  isExpired,
  isTeamIncomplete,
  needsAdminAssignment,
  parseInviteHash,
  parseReceiptHash,
  parseReceiptText,
  randomCode,
  verifyReceipt,
  type InvitePayload,
  type ReceiptPayload,
  type RegistryEntry,
} from "../src/lib/teamJoin";

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name}`, extra ?? "");
  }
}

const MEMBER = {
  name: "Test Friend",
  email: "friend@college.edu",
  phone: "9876543210",
  college: "SOET AIKTC",
  dept: "ECE, 2nd Year",
};

function makePass(invite: InvitePayload, size = 1) {
  return {
    id: invite.tid,
    teamName: invite.tn,
    size,
    members: Array.from({ length: size - 1 }, (_, i) => ({
      name: `Member ${i + 2}`,
      email: `m${i + 2}@college.edu`,
      phone: `900000000${i + 2}`,
    })),
    invite: {
      code: invite.code,
      exp: invite.exp,
      ph: invite.ph,
      sz: invite.sz,
      createdAt: new Date().toISOString(),
    },
  };
}

async function main() {
  console.log("\n— 2-hour TTL & admin assignment helpers —");
  check("INVITE_TTL_MS is exactly 2 hours", INVITE_TTL_MS === 2 * 60 * 60 * 1000);
  check("isTeamIncomplete works", isTeamIncomplete(1) && isTeamIncomplete(3) && !isTeamIncomplete(4));
  check(
    "needsAdminAssignment true for incomplete team after 2h",
    needsAdminAssignment({ size: 2, createdAt: new Date(Date.now() - INVITE_TTL_MS - 1000).toISOString() }) === true
  );
  check(
    "needsAdminAssignment false for incomplete team within 2h",
    needsAdminAssignment({ size: 2, createdAt: new Date(Date.now() - 60_000).toISOString() }) === false
  );
  check(
    "needsAdminAssignment false for full team after 2h",
    needsAdminAssignment({ size: 4, createdAt: new Date(Date.now() - INVITE_TTL_MS - 1000).toISOString() }) === false
  );
  check(
    "needsAdminAssignment true when invite explicitly expired",
    needsAdminAssignment({ size: 1, invite: { exp: Date.now() - 1000 } }) === true
  );

  console.log("\n— randomCode —");
  const codes = new Set(Array.from({ length: 500 }, () => randomCode(6)));
  check("6-char codes", randomCode(6).length === 6);
  check("charset is unambiguous (no 0/O/1/I)", /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(randomCode(6)));
  check("500 codes are unique", codes.size === 500);

  console.log("\n— invite link roundtrip —");
  const invite = await buildInvite("EYW-2026-ABC123", "Circuit Breakers", 1);
  check("invite has code + hash", invite.code.length === 6 && invite.ph.length === 32);
  check("invite expires in ~2 hours", invite.exp > Date.now() && invite.exp <= Date.now() + INVITE_TTL_MS + 1000);
  const link = inviteLink(invite);
  check("link contains #join/", link.includes("#join/"));
  const parsed = parseInviteHash(new URL(link).hash);
  check("parseInviteHash roundtrips", !!parsed && parsed.tid === "EYW-2026-ABC123" && parsed.code === invite.code && parsed.ph === invite.ph);
  check("parseInviteHash rejects garbage", parseInviteHash("#register") === null && parseInviteHash("#join/not-valid!!!") === null);

  console.log("\n— receipt roundtrip —");
  const receiptLink = await buildReceiptLink(invite, MEMBER);
  check("receipt link contains #receipt/", receiptLink.includes("#receipt/"));
  const receipt = parseReceiptHash(new URL(receiptLink).hash);
  check("parseReceiptHash roundtrips", !!receipt && receipt.m.email === MEMBER.email && receipt.m.phone === MEMBER.phone);
  check("receipt records submittedAt (sa)", typeof receipt?.sa === "number");
  const receiptFromText = parseReceiptText(receiptLink);
  check("parseReceiptText accepts full link", !!receiptFromText && receiptFromText.m.name === MEMBER.name);
  const rawBlob = new URL(receiptLink).hash.replace("#receipt/", "");
  const receiptFromBlob = parseReceiptText(rawBlob);
  check("parseReceiptText accepts raw blob", !!receiptFromBlob && receiptFromBlob.tid === invite.tid);
  check("parseReceiptText rejects garbage", parseReceiptText("hello world") === null);

  console.log("\n— verifyReceipt: happy path —");
  const pass = makePass(invite, 1);
  const registry: RegistryEntry[] = [
    { id: "EYW-2026-ABC123", email: "leader@college.edu", phone: "9000000001", teamName: "circuit breakers" },
  ];
  check("valid receipt verifies", verifyReceipt(receipt as ReceiptPayload, pass, registry).ok === true);

  console.log("\n— verifyReceipt: timely receipt accepted after link expiry —");
  check(
    "receipt submitted before expiry still verifies after exp passes",
    verifyReceipt(
      { ...(receipt as ReceiptPayload), exp: Date.now() - 1000, sa: Date.now() - 5000 },
      pass,
      registry
    ).ok === true
  );

  console.log("\n— verifyReceipt: attacks & edge cases —");
  check(
    "wrong team rejected",
    verifyReceipt({ ...(receipt as ReceiptPayload), tid: "EYW-2026-OTHER" }, pass, registry).ok === false
  );
  check(
    "revoked code rejected",
    verifyReceipt(
      receipt as ReceiptPayload,
      { ...pass, invite: { ...pass.invite!, code: "ZZZZZZ" } },
      registry
    ).ok === false
  );
  check(
    "tampered hash rejected",
    verifyReceipt(
      receipt as ReceiptPayload,
      { ...pass, invite: { ...pass.invite!, ph: "0".repeat(32) } },
      registry
    ).ok === false
  );
  check(
    "legacy expired invite (no sa) rejected",
    verifyReceipt(
      { ...(receipt as ReceiptPayload), exp: Date.now() - 1000, sa: undefined },
      pass,
      registry
    ).ok === false
  );
  check("isExpired works", isExpired(Date.now() - 1) === true && isExpired(Date.now() + 60000) === false);
  check(
    "full team rejected",
    verifyReceipt(receipt as ReceiptPayload, makePass(invite, 4), registry).ok === false
  );
  check(
    "no active invite rejected",
    verifyReceipt(receipt as ReceiptPayload, { ...pass, invite: undefined }, registry).ok === false
  );
  check(
    "duplicate member email rejected",
    verifyReceipt(
      { ...(receipt as ReceiptPayload), m: { ...MEMBER, email: "m2@college.edu" } },
      makePass(invite, 2),
      registry
    ).ok === false
  );
  check(
    "already-registered person rejected",
    verifyReceipt(
      { ...(receipt as ReceiptPayload), m: { ...MEMBER, email: "leader@college.edu" } },
      pass,
      registry
    ).ok === false
  );

  console.log("\n— applyReceiptToPass —");
  const applied = applyReceiptToPass(pass, receipt as ReceiptPayload, registry);
  check("apply succeeds", applied.ok === true);
  if (applied.ok) {
    check("size incremented", applied.pass.size === 2);
    check("member appended", applied.pass.members.length === 1 && applied.pass.members[0].email === MEMBER.email);
    check("registry entry created", applied.entry.email === MEMBER.email && applied.entry.id === "EYW-2026-ABC123");
    check("invite kept while seats remain", !!applied.pass.invite);
  }

  const pass3 = makePass(invite, 3);
  const applied4 = applyReceiptToPass(pass3, receipt as ReceiptPayload, registry);
  check("apply to 4th seat succeeds", applied4.ok === true);
  if (applied4.ok) {
    check("invite cleared at 4 members", applied4.pass.invite === undefined);
    check("size is 4", applied4.pass.size === 4);
  }

  const appliedBad = applyReceiptToPass(
    { ...pass, invite: undefined },
    receipt as ReceiptPayload,
    registry
  );
  check("apply without invite fails", appliedBad.ok === false);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("Test crashed:", e);
  process.exit(1);
});

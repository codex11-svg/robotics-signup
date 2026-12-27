/* ------------------------------------------------------------------ */
/*  Shared CSV & PDF export builders for Admin + Scanner Panels        */
/* ------------------------------------------------------------------ */

import { MAX_TEAM_SIZE } from "../data/workshop";
import { getPaymentProof } from "../lib/paymentProof";
import { type AllotPref } from "../lib/registrationWindow";
import type { TeamPass } from "../lib/db";
import {
  ATTENDANCE_SLOTS,
  getAttendanceCount,
  getAttendancePercent,
  isTeamFullyApproved,
} from "../lib/attendance";
import { downloadText } from "../hooks";
import { buildCsv, excelText, fmtCsvDateIST, type CsvCell } from "./csv";

const digits = (v: string) => v.replace(/\D/g, "");

const escHtml = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtIST = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "";

const nowIST = () =>
  new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

function openPrintReport(html: string): boolean {
  const win = window.open("", "_blank", "width=1160,height=780");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => win.print(), 250);
  return true;
}

const REPORT_BASE_CSS = `
  @page { size: A4 landscape; margin: 11mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0B1020; margin: 0; font-size: 9.5px; line-height: 1.35; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0B1020; padding-bottom: 8px; margin-bottom: 11px; }
  h1 { margin: 0; font-size: 17px; letter-spacing: -0.02em; }
  .sub { margin: 2px 0 0; font-size: 10.5px; color: #475569; }
  .meta { text-align: right; font-size: 9.5px; color: #475569; }
  .kpis { display: grid; gap: 7px; margin-bottom: 11px; }
  .kpi { border: 1.5px solid #0B1020; border-radius: 6px; padding: 6px 8px; background: #F8FAFC; }
  .kpi .lbl { font-size: 8px; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; font-weight: 700; }
  .kpi .val { font-size: 14px; font-weight: 800; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #CBD5E1; padding: 4.5px 5.5px; text-align: left; vertical-align: top; }
  th { background: #0B1020; color: #FFF8E7; font-size: 8px; text-transform: uppercase; letter-spacing: 0.05em; }
  tr:nth-child(even) td { background: #F8FAFC; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 8.5px; }
  .muted { color: #64748B; font-size: 8px; }
  .center { text-align: center; }
  .present { background: #DCFCE7 !important; color: #166534; font-weight: 800; }
  .absent { color: #94A3B8; }
  .badge-ok { display: inline-block; padding: 1px 5px; border-radius: 99px; background: #DCFCE7; color: #166534; font-weight: 700; font-size: 7.5px; }
  .badge-pend { display: inline-block; padding: 1px 5px; border-radius: 99px; background: #FEF9C3; color: #854D0E; font-weight: 700; font-size: 7.5px; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

/* --------------------- 1. Full Registrations CSV --------------------- */

export function exportRegistrationsCsv(
  teams: TeamPass[],
  allotPrefs: Record<string, AllotPref> = {},
  filename = "engineer-mode-registrations.csv"
) {
  const headers = [
    "Team ID",
    "Team Name",
    "Registered At (IST)",
    "Role",
    "Participant Name",
    "Email",
    "Phone",
    "College",
    "Department / Year",
    "Team Size",
    "Total Fee (INR)",
    "Payment Method",
    "Payment UTR (12-digit)",
    "Payment Status",
    "Approved",
    "Scanner Eligible",
    "WhatsApp Group Link",
    "Screenshot Attached",
    "OCR Detected UTR",
    "OCR Match",
    "2h Follow-up Status",
    "D1 AM",
    "D1 PM",
    "D2 AM",
    "D2 PM",
    "D3 AM",
    "D3 PM",
    "Sessions Attended (of 6)",
    "Attendance %",
  ];

  const rows: CsvCell[][] = [];
  teams.forEach((t) => {
    const proof = getPaymentProof(t.id, t.paymentUTR, t.teamName);
    const clean = digits(t.paymentUTR ?? "");
    const ocrMatch = !proof
      ? ""
      : !proof.detectedUtr
        ? "Manual"
        : clean && proof.detectedUtr === clean
          ? "Match"
          : "Mismatch";
    const pref = allotPrefs[t.id] ?? "pending";
    const prefLabel =
      pref === "wants_team"
        ? "Wants Team"
        : pref === "stay_solo"
          ? "Staying Solo"
          : "Pending Contact";
    const slotVals = ATTENDANCE_SLOTS.map((s) =>
      t.attendanceLog?.[s.key] ? fmtCsvDateIST(t.attendanceLog[s.key]) : "Absent"
    );
    const count = getAttendanceCount(t.attendanceLog);

    const common: CsvCell[] = [
      t.size,
      t.total,
      (t.paymentMethod ?? "upi").toUpperCase(),
      excelText(t.paymentUTR),
      t.paymentStatus.toUpperCase(),
      t.approved ? "Yes" : "No",
      isTeamFullyApproved(t) ? "Yes" : "No",
      t.whatsappGroupLink ?? "",
      proof ? "Yes" : "No",
      proof?.detectedUtr ?? "",
      ocrMatch,
      prefLabel,
      ...slotVals,
      `${count}/6`,
      `${getAttendancePercent(t.attendanceLog)}%`,
    ];

    rows.push([
      t.id,
      t.teamName,
      fmtCsvDateIST(t.createdAt),
      "Leader",
      t.leader.name,
      t.leader.email,
      excelText(t.leader.phone),
      t.leader.college,
      t.leader.dept,
      ...common,
    ]);

    t.members.forEach((m, i) =>
      rows.push([
        t.id,
        t.teamName,
        fmtCsvDateIST(t.createdAt),
        `Member ${i + 2}`,
        m.name,
        m.email,
        excelText(m.phone),
        t.leader.college,
        "",
        ...common,
      ])
    );
  });

  downloadText(filename, buildCsv(headers, rows), "text/csv;charset=utf-8");
}

/* --------------------- 2. Full Registrations PDF --------------------- */

export function exportRegistrationsPdf(
  teams: TeamPass[],
  allotPrefs: Record<string, AllotPref> = {},
  title = "Engineer Mode 2.0 — Registration Records"
): boolean {
  const totalMembers = teams.reduce((acc, t) => acc + t.size, 0);
  const scannerReady = teams.filter(isTeamFullyApproved).length;
  const totalFees = teams.reduce((acc, t) => acc + t.total, 0);
  const verifiedFees = teams
    .filter((t) => t.paymentStatus === "verified")
    .reduce((acc, t) => acc + t.total, 0);
  const avgAtt =
    teams.length > 0
      ? Math.round(
          teams.reduce((acc, t) => acc + getAttendancePercent(t.attendanceLog), 0) /
            teams.length
        )
      : 0;

  const rowsHtml = teams
    .map((t) => {
      const proof = getPaymentProof(t.id, t.paymentUTR, t.teamName);
      const cleanUtr = digits(t.paymentUTR ?? "");
      const ocrStatus = !proof
        ? "—"
        : !proof.detectedUtr
          ? "Manual"
          : cleanUtr && proof.detectedUtr === cleanUtr
            ? `Match (${proof.detectedUtr})`
            : `Mismatch (${proof.detectedUtr})`;
      const pref = allotPrefs[t.id] ?? "pending";
      const prefLabel =
        pref === "wants_team" ? "Wants Team" : pref === "stay_solo" ? "Staying Solo" : "Pending";
      const ready = isTeamFullyApproved(t);
      const attCount = getAttendanceCount(t.attendanceLog);
      const membersList = [
        `<strong>${escHtml(t.leader.name)}</strong> (Leader) · ${escHtml(t.leader.phone)} · ${escHtml(t.leader.email)}`,
        ...t.members.map(
          (m, i) => `${escHtml(m.name)} (M${i + 2}) · ${escHtml(m.phone)} · ${escHtml(m.email)}`
        ),
      ].join("<br/>");

      return `<tr>
        <td class="mono">${escHtml(t.id)}</td>
        <td><strong>${escHtml(t.teamName)}</strong><br/><span class="muted">${escHtml(t.leader.college)} · ${escHtml(t.leader.dept)}</span></td>
        <td>${membersList}</td>
        <td class="center">${t.size}/${MAX_TEAM_SIZE}</td>
        <td>₹${t.total}<br/><span class="muted">${escHtml((t.paymentMethod ?? "upi").toUpperCase())}</span></td>
        <td class="mono">${escHtml(t.paymentUTR ?? "—")}<br/><span class="muted">${escHtml(t.paymentStatus.toUpperCase())}</span></td>
        <td>${proof ? "Yes" : "No"}<br/><span class="muted">${escHtml(ocrStatus)}</span></td>
        <td><span class="${ready ? "badge-ok" : "badge-pend"}">${ready ? "Scanner Ready" : t.approved ? "Payment Pending" : "Pending"}</span><br/><span class="muted">${escHtml(prefLabel)}</span></td>
        <td class="center"><strong>${attCount}/6</strong><br/><span class="muted">${getAttendancePercent(t.attendanceLog)}%</span></td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escHtml(title)}</title>
<style>${REPORT_BASE_CSS}</style>
</head>
<body>
  <header>
    <div>
      <h1>${escHtml(title)}</h1>
      <p class="sub">Elite Club • Dept. of ECS, Anjuman-I-Islam’s Kalsekar Technical Campus</p>
    </div>
    <div class="meta">Generated: ${escHtml(nowIST())} IST<br/>Event: 19–21 Jan 2027</div>
  </header>
  <div class="kpis" style="grid-template-columns: repeat(5, 1fr);">
    <div class="kpi"><div class="lbl">Total Teams</div><div class="val">${teams.length}</div></div>
    <div class="kpi"><div class="lbl">Participants</div><div class="val">${totalMembers}</div></div>
    <div class="kpi"><div class="lbl">Scanner Ready</div><div class="val">${scannerReady}</div></div>
    <div class="kpi"><div class="lbl">Verified Fees</div><div class="val">₹${verifiedFees} / ₹${totalFees}</div></div>
    <div class="kpi"><div class="lbl">Avg Attendance</div><div class="val">${avgAtt}%</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Team ID</th>
        <th>Team &amp; College</th>
        <th>Participants</th>
        <th class="center">Size</th>
        <th>Fee / Mode</th>
        <th>UTR / Status</th>
        <th>Proof / OCR</th>
        <th>Approval / 2h</th>
        <th class="center">Attendance</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  return openPrintReport(html);
}

/* ------------------ 3. 3-Day Attendance Matrix CSV ------------------ */

export function exportAttendanceCsv(
  teams: TeamPass[],
  filename = "engineer-mode-3day-attendance.csv"
) {
  const headers = [
    "Registration ID",
    "Team Name",
    "Leader Name",
    "Leader Phone",
    "Team Size",
    "Approved",
    "Payment Status",
    "Day 1 • AM Status",
    "Day 1 • AM Time (IST)",
    "Day 1 • PM Status",
    "Day 1 • PM Time (IST)",
    "Day 2 • AM Status",
    "Day 2 • AM Time (IST)",
    "Day 2 • PM Status",
    "Day 2 • PM Time (IST)",
    "Day 3 • AM Status",
    "Day 3 • AM Time (IST)",
    "Day 3 • PM Status",
    "Day 3 • PM Time (IST)",
    "Total Sessions (of 6)",
    "Attendance %",
  ];

  const rows: CsvCell[][] = teams.map((t) => {
    const slotCells: CsvCell[] = ATTENDANCE_SLOTS.flatMap((s) => {
      const ts = t.attendanceLog?.[s.key] ?? null;
      return [ts ? "Present" : "Absent", fmtCsvDateIST(ts)];
    });
    const count = getAttendanceCount(t.attendanceLog);
    return [
      t.id,
      t.teamName,
      t.leader.name,
      excelText(t.leader.phone),
      t.size,
      t.approved ? "Yes" : "No",
      t.paymentStatus.toUpperCase(),
      ...slotCells,
      count,
      `${getAttendancePercent(t.attendanceLog)}%`,
    ];
  });

  downloadText(filename, buildCsv(headers, rows), "text/csv;charset=utf-8");
}

/* ------------------ 4. 3-Day Attendance Matrix PDF ------------------ */

export function exportAttendancePdf(
  teams: TeamPass[],
  title = "Engineer Mode 2.0 — 3-Day Attendance Report"
): boolean {
  const totalTeams = teams.length;
  const fullAttended = teams.filter((t) => getAttendanceCount(t.attendanceLog) === 6).length;

  const slotCounts = ATTENDANCE_SLOTS.map((s) => ({
    ...s,
    count: teams.filter((t) => Boolean(t.attendanceLog?.[s.key])).length,
  }));

  const kpiCards = slotCounts
    .map(
      (s) =>
        `<div class="kpi"><div class="lbl">${escHtml(s.label)} (${escHtml(s.dateLabel)})</div><div class="val">${s.count} / ${totalTeams}</div></div>`
    )
    .join("");

  const rowsHtml = teams
    .map((t) => {
      const cells = ATTENDANCE_SLOTS.map((s) => {
        const ts = t.attendanceLog?.[s.key];
        if (!ts) return `<td class="center absent">—</td>`;
        const shortTime = new Date(ts).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
          timeZone: "Asia/Kolkata",
        });
        return `<td class="center present">✓<br/><span class="muted">${escHtml(shortTime)}</span></td>`;
      }).join("");
      const count = getAttendanceCount(t.attendanceLog);
      const pct = getAttendancePercent(t.attendanceLog);
      return `<tr>
        <td class="mono">${escHtml(t.id)}</td>
        <td><strong>${escHtml(t.teamName)}</strong><br/><span class="muted">${escHtml(t.leader.name)} · ${escHtml(t.leader.phone)}</span></td>
        <td class="center">${t.size}</td>
        ${cells}
        <td class="center"><strong>${count}/6</strong></td>
        <td class="center"><strong>${pct}%</strong></td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escHtml(title)}</title>
<style>${REPORT_BASE_CSS}</style>
</head>
<body>
  <header>
    <div>
      <h1>${escHtml(title)}</h1>
      <p class="sub">2 Sessions / Day (AM &amp; PM) • Verified Daily QR Check-Ins • ${fullAttended} team(s) with 6/6 attendance</p>
    </div>
    <div class="meta">Generated: ${escHtml(nowIST())} IST<br/>Approved Teams: ${totalTeams}</div>
  </header>
  <div class="kpis" style="grid-template-columns: repeat(6, 1fr);">
    ${kpiCards}
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:12%">Team ID</th>
        <th style="width:22%">Team &amp; Leader</th>
        <th class="center" style="width:5%">Size</th>
        <th class="center">Day 1 AM<br/><span style="font-weight:400;opacity:0.8">9:00–12:30</span></th>
        <th class="center">Day 1 PM<br/><span style="font-weight:400;opacity:0.8">1:30–5:00</span></th>
        <th class="center">Day 2 AM<br/><span style="font-weight:400;opacity:0.8">9:00–12:30</span></th>
        <th class="center">Day 2 PM<br/><span style="font-weight:400;opacity:0.8">1:30–5:00</span></th>
        <th class="center">Day 3 AM<br/><span style="font-weight:400;opacity:0.8">9:00–12:30</span></th>
        <th class="center">Day 3 PM<br/><span style="font-weight:400;opacity:0.8">1:30–5:00</span></th>
        <th class="center" style="width:7%">Total</th>
        <th class="center" style="width:6%">%</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <p class="muted" style="margin-top:8px;">Printed on ${escHtml(nowIST())} IST • All times in Asia/Kolkata (IST). Latest check-in timestamps shown inside present cells.</p>
</body>
</html>`;

  return openPrintReport(html);
}

/* ------------------ 5. Format helper re-exported ------------------- */
export { fmtIST };

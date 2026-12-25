/* ------------------------------------------------------------------ */
/*  RFC 4180 CSV serializer — Excel & Google Sheets friendly            */
/*                                                                      */
/*  • Adds UTF-8 BOM (\uFEFF) so Excel opens Unicode & ₹ cleanly.       */
/*  • Uses CRLF (\r\n) line endings per RFC 4180.                       */
/*  • Neutralizes CSV formula injection for untrusted text cells.       */
/*  • Preserves long digit strings (12-digit UTR, 10-digit phone) as    */
/*    exact text via excelText() so Excel never renders 4.32157E+11.    */
/* ------------------------------------------------------------------ */

export type CsvCell = string | number | boolean | null | undefined | { __raw: string };

/** Wraps a digits-only value (phone, 12-digit UTR) so Excel keeps it exact. */
export function excelText(value: string | null | undefined): CsvCell {
  const s = (value ?? "").trim();
  if (!s) return "";
  if (/^\d+$/.test(s)) return { __raw: `="${s}"` };
  return s;
}

function escapeCell(cell: CsvCell): string {
  if (cell && typeof cell === "object" && "__raw" in cell) {
    return `"${cell.__raw.replace(/"/g, '""')}"`;
  }
  let s = cell === null || cell === undefined ? "" : String(cell);
  /* Normalize internal newlines so each record stays cleanly structured */
  s = s.replace(/\r?\n/g, " ").trim();
  /* Prevent spreadsheet formula injection on untrusted text */
  if (s && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function fmtCsvDateIST(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

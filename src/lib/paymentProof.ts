export interface PaymentProof {
  dataUrl: string;
  detectedUtr: string | null;
  candidates: string[];
  enteredUtr: string;
  verified: boolean;
  checkedAt: number;
  ocrFailed?: boolean;
}

const STORAGE_KEY = "eyw-payment-proofs";
const TESSERACT_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

interface TesseractWindow extends Window {
  Tesseract?: {
    recognize: (
      image: string,
      lang: string,
      opts?: { logger?: (m: { status?: string; progress?: number }) => void }
    ) => Promise<{ data: { text: string } }>;
  };
}

let tesseractPromise: Promise<NonNullable<TesseractWindow["Tesseract"]>> | null = null;

function loadTesseract(): Promise<NonNullable<TesseractWindow["Tesseract"]>> {
  const w = window as TesseractWindow;
  if (w.Tesseract) return Promise.resolve(w.Tesseract);
  if (tesseractPromise) return tesseractPromise;

  tesseractPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TESSERACT_CDN;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      if (w.Tesseract) resolve(w.Tesseract);
      else reject(new Error("OCR engine loaded without Tesseract global."));
    };
    script.onerror = () => {
      tesseractPromise = null;
      reject(new Error("Unable to load free OCR engine. Check internet connection."));
    };
    document.head.appendChild(script);
  });

  return tesseractPromise;
}

/** Compress uploaded payment screenshot to a compact JPEG data URL (~40–95 KB). */
export function compressPaymentScreenshot(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxW = 1000;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Extract 12-digit UPI UTR / Ref ID candidates from OCR text. */
export function parseUtrCandidates(rawText: string): { best: string | null; candidates: string[] } {
  const normalized = rawText.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");

  // Priority 1: 12 digits near common UPI reference keywords
  const priorityMatches: string[] = [];
  const keywordRegex =
    /(?:utr|upi\s*ref|ref(?:erence)?(?:\s*no\.?|\s*id)?|transaction\s*id|txn\s*id|rrn)[:\s#-]*([0-9\s-]{12,18})/gi;
  let m: RegExpExecArray | null;
  while ((m = keywordRegex.exec(normalized)) !== null) {
    const clean = m[1].replace(/\D/g, "");
    if (clean.length >= 12) priorityMatches.push(clean.slice(0, 12));
  }

  // Priority 2: any standalone 12-digit sequence in the OCR output
  const allMatches = normalized.match(/\b\d{12}\b/g) ?? [];
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const c of [...priorityMatches, ...allMatches]) {
    if (/^\d{12}$/.test(c) && !seen.has(c)) {
      seen.add(c);
      candidates.push(c);
    }
  }
  return { best: candidates[0] ?? null, candidates };
}

/** Run free client-side OCR (Tesseract.js) on a payment screenshot. */
export async function scanPaymentScreenshotForUtr(
  dataUrl: string
): Promise<{ best: string | null; candidates: string[]; rawText: string }> {
  const Tesseract = await loadTesseract();
  const { data } = await Tesseract.recognize(dataUrl, "eng");
  const rawText = data.text ?? "";
  const { best, candidates } = parseUtrCandidates(rawText);
  return { best, candidates, rawText };
}

function readAll(): Record<string, PaymentProof> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function savePaymentProof(key: string, proof: PaymentProof): void {
  if (typeof window === "undefined" || !key) return;
  try {
    const all = readAll();
    all[key] = proof;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    /* ignore storage quota errors */
  }
}

export function savePaymentProofForTeam(
  teamId: string | null | undefined,
  utr: string | null | undefined,
  teamName: string | null | undefined,
  proof: PaymentProof
): void {
  if (teamId) savePaymentProof(teamId, proof);
  const cleanUtr = (utr ?? "").replace(/\D/g, "");
  if (cleanUtr) savePaymentProof(`utr:${cleanUtr}`, proof);
  const cleanName = (teamName ?? "").trim().toLowerCase();
  if (cleanName) savePaymentProof(`team:${cleanName}`, proof);
}

export function getPaymentProof(
  teamId?: string | null,
  utr?: string | null,
  teamName?: string | null
): PaymentProof | null {
  const all = readAll();
  if (teamId && all[teamId]) return all[teamId];
  const cleanUtr = (utr ?? "").replace(/\D/g, "");
  if (cleanUtr && all[`utr:${cleanUtr}`]) return all[`utr:${cleanUtr}`];
  const cleanName = (teamName ?? "").trim().toLowerCase();
  if (cleanName && all[`team:${cleanName}`]) return all[`team:${cleanName}`];
  return null;
}

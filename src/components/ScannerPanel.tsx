import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Barcode,
  Camera,
  Check,
  Download,
  ImageUp,
  Keyboard,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  User,
  VideoOff,
  X,
} from "lucide-react";
import { Html5Qrcode, type CameraDevice } from "html5-qrcode";
import { fetchTeamsResult, markAttendance, type TeamPass } from "../lib/db";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { downloadText } from "../hooks";
import { cn } from "../utils/cn";
import { buildCsv, excelText, fmtCsvDateIST, type CsvCell } from "../utils/csv";

type FilterMode = "all" | "pending" | "attended";

const fmtIST = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "";

export default function ScannerPanel({ onClose }: { onClose: () => void }) {
  const { user, signOut, isScanner, isAdmin } = useAuth();

  const [teams, setTeams] = useState<TeamPass[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [search, setSearch] = useState("");

  const [scanId, setScanId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<TeamPass | { id: string; teamName: string } | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);
  const [useCamera, setUseCamera] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadingQr, setUploadingQr] = useState(false);

  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stoppingRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    setLoadError(null);
    const { teams: data, error } = await fetchTeamsResult();
    if (error) setLoadError(error);
    else setTeams(data);
    setRefreshing(false);
  }, []);

  const stopCamera = useCallback(async () => {
    const instance = qrScannerRef.current;
    if (!instance || stoppingRef.current) {
      setCameraReady(false);
      setCameraStarting(false);
      setUseCamera(false);
      return;
    }
    stoppingRef.current = true;
    try {
      await instance.stop();
    } catch {
      /* scanner may already be stopped */
    } finally {
      try {
        instance.clear();
      } catch {
        /* ignore clear errors */
      }
      qrScannerRef.current = null;
      stoppingRef.current = false;
      setCameraReady(false);
      setCameraStarting(false);
      setUseCamera(false);
    }
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    void refresh(false);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      void stopCamera();
    };
  }, [onClose, refresh, stopCamera]);

  const processScannedId = useCallback(
    async (rawId: string, viaLabel = "Attendance marked") => {
      const id = rawId.trim().toUpperCase();
      if (!id) return;
      setScanId(id);
      setScanError(null);
      setScanning(true);
      const result = await markAttendance(id);
      setScanning(false);
      if (!result.ok) {
        setScanError(result.error ?? "Could not mark attendance.");
        return;
      }
      const { teams: fresh } = await fetchTeamsResult();
      const updated = fresh.find((t) => t.id.toUpperCase() === id);
      if (fresh.length) setTeams(fresh);
      setLastScanned(updated ?? { id, teamName: id });
      setScanId("");
      showToast(viaLabel);
    },
    []
  );

  const startCamera = async () => {
    if (cameraStarting || cameraReady) return;
    setCameraError(null);
    setScanError(null);
    setCameraStarting(true);
    setUseCamera(true);

    await new Promise((resolve) => window.requestAnimationFrame(resolve));

    const onDecode = (decodedText: string) => {
      const id = decodedText.trim().toUpperCase();
      if (!id) return;
      void stopCamera().then(() => processScannedId(id, "Attendance marked via QR scan"));
    };

    try {
      const scanner = new Html5Qrcode("qr-reader");
      qrScannerRef.current = scanner;
      const cameras: CameraDevice[] = await Html5Qrcode.getCameras();
      const envCamera = cameras.find((c) =>
        /facing=environment|back|rear/i.test(c.label || c.id || "")
      );
      const cameraConfig: string | MediaTrackConstraints = envCamera
        ? envCamera.id
        : { facingMode: "environment" };

      await scanner.start(
        cameraConfig,
        { fps: 10, qrbox: { width: 240, height: 240 } },
        onDecode,
        () => {}
      );
      setCameraReady(true);
      setCameraStarting(false);
    } catch {
      try {
        if (qrScannerRef.current) {
          try {
            qrScannerRef.current.clear();
          } catch {
            /* ignore */
          }
          qrScannerRef.current = null;
        }
        const scanner = new Html5Qrcode("qr-reader");
        qrScannerRef.current = scanner;
        await scanner.start(
          { facingMode: "user" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          onDecode,
          () => {}
        );
        setCameraReady(true);
        setCameraStarting(false);
      } catch (err2: unknown) {
        const message =
          err2 instanceof Error
            ? err2.message
            : "Camera access denied or unavailable. Use Upload QR Image or manual entry below.";
        setCameraError(message);
        setCameraReady(false);
        setCameraStarting(false);
        setUseCamera(false);
        qrScannerRef.current = null;
      }
    }
  };

  /* Scan a QR code from a screenshot or photo file (works even without camera access) */
  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setCameraError(null);
    setScanError(null);
    setUploadingQr(true);

    try {
      await stopCamera();
      const tempScanner = new Html5Qrcode("qr-file-reader");
      const decodedText = await tempScanner.scanFile(file, true);
      try {
        tempScanner.clear();
      } catch {
        /* ignore */
      }
      if (decodedText.trim()) {
        await processScannedId(decodedText, "Attendance marked via QR image");
      } else {
        setScanError("No readable QR code found in that image.");
      }
    } catch {
      setScanError("Could not read a QR code from that image. Try a clearer crop or manual entry.");
    } finally {
      setUploadingQr(false);
    }
  };

  const totalAttended = teams.filter((t) => t.attended).length;

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams
      .filter((t) => {
        if (filter === "pending" && t.attended) return false;
        if (filter === "attended" && !t.attended) return false;
        if (!q) return true;
        return (
          t.id.toLowerCase().includes(q) ||
          t.teamName.toLowerCase().includes(q) ||
          t.leader.name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.attendedAt || "").localeCompare(a.attendedAt || ""));
  }, [teams, filter, search]);

  const exportAttendanceCSV = () => {
    const headers = [
      "Registration ID",
      "Team Name",
      "Leader Name",
      "Leader Phone",
      "Team Size",
      "Payment Method",
      "Payment UTR (12-digit)",
      "Payment Status",
      "Approved",
      "Attended",
      "Checked In At (IST)",
    ];
    const rows: CsvCell[][] = teams.map((t) => [
      t.id,
      t.teamName,
      t.leader.name,
      excelText(t.leader.phone),
      t.size,
      (t.paymentMethod ?? "upi").toUpperCase(),
      excelText(t.paymentUTR),
      t.paymentStatus.toUpperCase(),
      t.approved ? "Yes" : "No",
      t.attended ? "Yes" : "No",
      fmtCsvDateIST(t.attendedAt),
    ]);
    const csv = buildCsv(headers, rows);
    downloadText("engineer-mode-attendance.csv", csv, "text/csv;charset=utf-8");
    showToast("Attendance exported as CSV");
  };

  if (isSupabaseConfigured && !isScanner && !isAdmin) {
    return null;
  }

  const scannedFull = lastScanned && "paymentStatus" in lastScanned ? lastScanned : null;

  const pillCls = (active: boolean) =>
    cn(
      "rounded-full border-2 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition",
      active
        ? "border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]"
        : "border-ink/30 bg-paper text-ink/75 hover:border-ink hover:text-ink"
    );

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-panel-title"
    >
      <div className="absolute inset-0 bg-[#050811]/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[1.75rem] border-2 border-ink bg-cream shadow-[8px_8px_0_#050811] sm:rounded-[1.75rem]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink bg-paper px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]">
              <Barcode className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="scanner-panel-title" className="font-display text-lg font-black text-ink sm:text-xl">
                  Attendance Scanner
                </h2>
                <span className="-rotate-1 sticker rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">
                  Check-In
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-ink/65">
                {isSupabaseConfigured
                  ? `Signed in as ${user?.email ?? "scanner"} • Synced`
                  : "Local demo mode • Saved on this device"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {(!isSupabaseConfigured || isAdmin) && (
              <button
                type="button"
                onClick={async () => {
                  await stopCamera();
                  window.location.hash = "#admin";
                }}
                aria-label="Back to Admin Console"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-leaf/15"
              >
                <ShieldCheck className="h-4 w-4 text-leaf" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close scanner panel"
              className="inline-flex h-10 min-w-[40px] shrink-0 items-center justify-center rounded-full border-2 border-ink bg-cream text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
            >
              <X className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Scrollable body — Lenis-isolated so mouse wheel & touch scroll smoothly */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-ink/65">
              Choose Check-In Mode
            </span>
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3 py-1.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              Refresh
            </button>
          </div>

          {loadError && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl border-2 border-[#FCA5A5]/70 bg-[#7F1D1D]/40 p-3.5 text-sm font-semibold text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
              <span>{loadError}</span>
            </div>
          )}

          {/* Mode buttons: Manual, Live Camera QR, Upload QR Image */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                setCameraError(null);
                void stopCamera();
              }}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ink px-3 py-3 text-xs font-extrabold shadow-[2px_2px_0_#050811] transition",
                !useCamera
                  ? "bg-leaf text-[#0B1020]"
                  : "bg-paper text-ink hover:bg-ink/5"
              )}
            >
              <Keyboard className="h-4 w-4 shrink-0" />
              Manual ID
            </button>

            <button
              type="button"
              onClick={() => {
                if (useCamera) void stopCamera();
                else void startCamera();
              }}
              disabled={cameraStarting}
              className={cn(
                "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ink px-3 py-3 text-xs font-extrabold shadow-[2px_2px_0_#050811] transition disabled:cursor-wait disabled:opacity-60",
                useCamera
                  ? "bg-pink text-[#0B1020]"
                  : "bg-paper text-ink hover:bg-pink/30"
              )}
            >
              {useCamera ? (
                <>
                  <VideoOff className="h-4 w-4 shrink-0" />
                  {cameraStarting ? "Starting…" : "Stop Camera"}
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4 shrink-0" />
                  Scan QR Live
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingQr}
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ink bg-paper px-3 py-3 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-sun/40 disabled:opacity-60"
            >
              <ImageUp className="h-4 w-4 shrink-0" />
              {uploadingQr ? "Reading…" : "Upload QR"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleQrImageUpload(e)}
              className="hidden"
            />
          </div>

          {/* Hidden container required by html5-qrcode scanFile */}
          <div id="qr-file-reader" className="hidden" />

          {cameraError && (
            <p className="mt-3 flex items-start gap-2 rounded-xl border-2 border-[#FCA5A5]/60 bg-[#7F1D1D]/40 p-3 text-xs font-bold text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
              <span>{cameraError}</span>
            </p>
          )}

          {/* Live camera QR scanner view */}
          {useCamera && (
            <div className="mt-5">
              <div className="relative mx-auto flex max-w-[360px] items-center justify-center overflow-hidden rounded-[1.5rem] border-2 border-ink bg-ink shadow-[4px_4px_0_#050811]">
                <div id="qr-reader" className="w-full min-h-[260px]" />
                {!cameraReady && !cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink/90 text-[#FFF8E7]">
                    <RotateCcw className="h-7 w-7 animate-spin text-pink" />
                    <p className="text-sm font-bold">Starting camera…</p>
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-center text-xs font-medium text-ink/70">
                Point the camera at the team pass QR code. Attendance marks automatically.
              </p>
            </div>
          )}

          {/* Manual entry */}
          {!useCamera && (
            <div className="mt-5">
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/70">
                <User className="h-3.5 w-3.5 text-leaf" />
                Enter Registration ID
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={scanId}
                  onChange={(e) => {
                    setScanId(e.target.value.toUpperCase());
                    setScanError(null);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && void processScannedId(scanId)}
                  placeholder="EYW-2027-XXXXXX"
                  className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-paper px-4 py-3 font-mono text-sm uppercase tracking-wider text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                />
                <button
                  type="button"
                  onClick={() => void processScannedId(scanId)}
                  disabled={scanning || !scanId.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-pink px-5 py-3 text-sm font-extrabold text-white shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft disabled:opacity-50"
                >
                  <Barcode className="h-4 w-4" />
                  {scanning ? "Marking…" : "Check In"}
                </button>
              </div>
              {scanError && (
                <p className="mt-2.5 flex items-start gap-2 rounded-xl border-2 border-[#FCA5A5]/60 bg-[#7F1D1D]/40 p-3 text-xs font-bold text-[#FCA5A5]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                  <span>{scanError}</span>
                </p>
              )}
            </div>
          )}

          {/* Last checked-in verification card */}
          {lastScanned && (
            <div className="mt-5 rounded-2xl border-2 border-ink bg-leaf/15 p-4 shadow-[3px_3px_0_#050811]">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-leaf text-[#0B1020]">
                  <Check className="h-5 w-5" strokeWidth={3} />
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-display font-black text-ink">Attendance Marked</p>
                  <p className="mt-0.5 font-semibold text-ink/80">
                    {lastScanned.teamName}{" "}
                    <span className="font-mono text-xs font-bold text-leaf">{lastScanned.id}</span>
                  </p>
                  {scannedFull && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                      <span className="rounded-full border-2 border-ink/40 bg-paper px-2.5 py-0.5 text-ink">
                        {scannedFull.size} members
                      </span>
                      <span
                        className={cn(
                          "rounded-full border-2 px-2.5 py-0.5",
                          scannedFull.paymentStatus === "verified"
                            ? "border-leaf bg-leaf text-[#0B1020]"
                            : "border-red-600 bg-red-600/15 text-[#FCA5A5]"
                        )}
                      >
                        Payment: {scannedFull.paymentStatus}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border-2 px-2.5 py-0.5",
                          scannedFull.approved
                            ? "border-leaf bg-leaf/20 text-ink"
                            : "border-ink/40 bg-paper text-ink/70"
                        )}
                      >
                        {scannedFull.approved ? "Approved" : "Not Approved"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Attendance list */}
          <div className="mt-6 border-t-2 border-ink pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-base font-black text-ink">
                <Check className="h-4.5 w-4.5 text-leaf" strokeWidth={3} />
                Attendance ({totalAttended} / {teams.length})
              </h3>
              <button
                type="button"
                onClick={exportAttendanceCSV}
                disabled={teams.length === 0}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3 py-1.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-sun/40 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search team or ID…"
                  aria-label="Search attendance list"
                  className="w-full rounded-xl border-2 border-ink bg-paper px-3 py-2 pl-9 text-xs font-medium text-ink placeholder:text-ink/45 focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                />
              </div>
              <div className="flex gap-1.5">
                {(["all", "pending", "attended"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFilter(m)}
                    className={pillCls(filter === m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {filteredTeams.length === 0 ? (
              <p className="mt-4 rounded-2xl border-2 border-ink/30 bg-paper p-5 text-center text-sm font-semibold text-ink/70">
                {teams.length === 0 ? "No teams registered yet." : "No matching teams."}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {filteredTeams.map((t) => (
                  <div
                    key={t.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-2xl border-2 border-ink px-3.5 py-3 shadow-[2px_2px_0_#050811]",
                      t.attended ? "bg-leaf/15" : "bg-paper"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] font-bold text-leaf">{t.id}</p>
                      <p className="truncate text-sm font-black text-ink">{t.teamName}</p>
                      <p className="text-[11px] font-medium text-ink/70">
                        {t.leader.name} • {t.size} members • {t.paymentStatus}
                        {t.attended && t.attendedAt ? ` • ${fmtIST(t.attendedAt)}` : ""}
                      </p>
                    </div>
                    {t.attended ? (
                      <span className="shrink-0 rounded-full border-2 border-ink bg-leaf px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0B1020]">
                        Checked In
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void processScannedId(t.id, `Checked in ${t.teamName}`)}
                        disabled={scanning}
                        className="shrink-0 rounded-full border-2 border-ink bg-pink px-3.5 py-1.5 text-[11px] font-extrabold text-white shadow-[2px_2px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft disabled:opacity-50"
                      >
                        Check In
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {isSupabaseConfigured && (
            <div className="mt-6 flex items-center justify-center border-t-2 border-ink pt-5">
              <button
                type="button"
                onClick={async () => {
                  await stopCamera();
                  await signOut();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-paper px-5 py-2.5 text-sm font-extrabold text-ink shadow-[3px_3px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[110] -translate-x-1/2">
            <div className="flex items-center gap-2 rounded-full border-2 border-ink bg-cream px-4 py-2.5 text-sm font-extrabold text-ink shadow-[4px_4px_0_#050811]">
              <Check className="h-4 w-4 text-leaf" strokeWidth={3} />
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}

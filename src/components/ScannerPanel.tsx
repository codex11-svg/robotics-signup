import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Barcode,
  CalendarDays,
  Camera,
  Check,
  Download,
  FileText,
  ImageUp,
  Keyboard,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  User,
  Users,
  VideoOff,
  X,
} from "lucide-react";
import { Html5Qrcode, type CameraDevice } from "html5-qrcode";
import { fetchTeamsResult, markSessionAttendance, type TeamPass } from "../lib/db";
import {
  ATTENDANCE_SLOTS,
  getAttendanceCount,
  getAttendancePercent,
  getEffectiveWorkshopDay,
  getQrRotationConfig,
  getSlotKey,
  getSlotMeta,
  isSlotPresent,
  isTeamFullyApproved,
  parseAndVerifyQrPayload,
  type QrRotationConfig,
  type WorkshopDay,
  type WorkshopSession,
} from "../lib/attendance";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { cn } from "../utils/cn";
import { exportAttendanceCsv, exportAttendancePdf, fmtIST } from "../utils/exports";

type ScannerTab = "scan" | "teams" | "log";
type FilterMode = "all" | "pending" | "present";

export default function ScannerPanel({ onClose }: { onClose: () => void }) {
  const { user, signOut, isScanner, isAdmin } = useAuth();

  const [allTeams, setAllTeams] = useState<TeamPass[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [qrConfig, setQrConfig] = useState<QrRotationConfig>(() => getQrRotationConfig());
  const [activeDay, setActiveDay] = useState<WorkshopDay>(() => getEffectiveWorkshopDay());
  const [activeSession, setActiveSession] = useState<WorkshopSession>(1);
  const [activeTab, setActiveTab] = useState<ScannerTab>("scan");

  const [filter, setFilter] = useState<FilterMode>("all");
  const [search, setSearch] = useState("");

  const [scanId, setScanId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<{
    team: TeamPass;
    slotLabel: string;
    via: string;
    verifiedDailyQr: boolean;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastError, setToastError] = useState(false);

  const [useCamera, setUseCamera] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadingQr, setUploadingQr] = useState(false);

  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stoppingRef = useRef(false);

  const activeSlot = getSlotKey(activeDay, activeSession);
  const activeSlotMeta = getSlotMeta(activeSlot);

  const showToast = (msg: string, isErr = false) => {
    setToastError(isErr);
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  /* Only teams fully approved by Admin (approved + payment verified) are visible at Scanner login */
  const approvedTeams = useMemo(
    () => allTeams.filter(isTeamFullyApproved),
    [allTeams]
  );
  const hiddenPendingCount = allTeams.length - approvedTeams.length;

  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    setLoadError(null);
    setQrConfig(getQrRotationConfig());
    const { teams: data, error } = await fetchTeamsResult();
    if (error) setLoadError(error);
    else setAllTeams(data);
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
    const onSync = () => setQrConfig(getQrRotationConfig());
    window.addEventListener("keydown", onKey);
    window.addEventListener("eyw-sync", onSync);
    window.addEventListener("storage", onSync);
    void refresh(false);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("eyw-sync", onSync);
      window.removeEventListener("storage", onSync);
      void stopCamera();
    };
  }, [onClose, refresh, stopCamera]);

  const markTeamForActiveSlot = useCallback(
    async (
      teamId: string,
      viaLabel: string,
      verifiedDailyQr: boolean,
      present = true
    ) => {
      const id = teamId.trim().toUpperCase();
      if (!id) return;
      setScanError(null);
      setScanning(true);

      const { teams: fresh, error } = await fetchTeamsResult();
      if (error) {
        setScanning(false);
        setScanError(error);
        return;
      }
      setAllTeams(fresh);

      const target = fresh.find((t) => t.id.toUpperCase() === id);
      if (!target) {
        setScanning(false);
        setScanError(`Team "${id}" was not found.`);
        return;
      }
      if (!isTeamFullyApproved(target)) {
        setScanning(false);
        setScanError(
          `Blocked: "${target.teamName}" (${id}) is NOT fully approved yet. Admin must verify payment and approve the team before it appears at Scanner.`
        );
        return;
      }

      const result = await markSessionAttendance(id, activeSlot, present);
      setScanning(false);
      if (!result.ok) {
        setScanError(result.error ?? "Could not update attendance.");
        return;
      }

      const { teams: updatedList } = await fetchTeamsResult();
      if (updatedList.length) setAllTeams(updatedList);
      const updated = updatedList.find((t) => t.id.toUpperCase() === id) ?? target;

      if (present) {
        setLastScanned({
          team: updated,
          slotLabel: `${activeSlotMeta.label} (${activeSlotMeta.timeRange})`,
          via: viaLabel,
          verifiedDailyQr,
        });
        setScanId("");
        showToast(`${updated.teamName} marked present for ${activeSlotMeta.label}`);
      } else {
        showToast(`Attendance removed for ${updated.teamName} (${activeSlotMeta.label})`);
      }
    },
    [activeSlot, activeSlotMeta.label, activeSlotMeta.timeRange]
  );

  const handleDecodedQr = useCallback(
    async (decodedText: string, sourceLabel: string) => {
      const latestCfg = getQrRotationConfig();
      setQrConfig(latestCfg);
      const verify = parseAndVerifyQrPayload(decodedText, activeDay, latestCfg);
      if (!verify.ok) {
        setScanError(verify.error);
        showToast("QR rejected — see error message", true);
        return;
      }
      await markTeamForActiveSlot(verify.registrationId, sourceLabel, true, true);
    },
    [activeDay, markTeamForActiveSlot]
  );

  const startCamera = async () => {
    if (cameraStarting || cameraReady) return;
    setCameraError(null);
    setScanError(null);
    setCameraStarting(true);
    setUseCamera(true);

    await new Promise((resolve) => window.requestAnimationFrame(resolve));

    const onDecode = (decodedText: string) => {
      if (!decodedText.trim()) return;
      void stopCamera().then(() => handleDecodedQr(decodedText, "Live Daily QR Scan"));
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
        await handleDecodedQr(decodedText, "Uploaded Daily QR Image");
      } else {
        setScanError("No readable QR code found in that image.");
      }
    } catch {
      setScanError(
        "Could not read a QR code from that image. Try a clearer crop or manual entry."
      );
    } finally {
      setUploadingQr(false);
    }
  };

  const handleManualSubmit = async () => {
    const raw = scanId.trim().toUpperCase();
    if (!raw) return;
    if (raw.startsWith("EYW-QR|")) {
      await handleDecodedQr(raw, "Pasted Daily QR Code");
      return;
    }
    await markTeamForActiveSlot(raw, "Manual ID Fallback", false, true);
  };

  const presentInActiveSlot = useMemo(
    () => approvedTeams.filter((t) => isSlotPresent(t.attendanceLog, activeSlot)).length,
    [approvedTeams, activeSlot]
  );

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvedTeams
      .filter((t) => {
        const present = isSlotPresent(t.attendanceLog, activeSlot);
        if (filter === "pending" && present) return false;
        if (filter === "present" && !present) return false;
        if (!q) return true;
        return (
          t.id.toLowerCase().includes(q) ||
          t.teamName.toLowerCase().includes(q) ||
          t.leader.name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ta = a.attendanceLog?.[activeSlot] ?? "";
        const tb = b.attendanceLog?.[activeSlot] ?? "";
        return tb.localeCompare(ta);
      });
  }, [approvedTeams, activeSlot, filter, search]);

  const handleExportCsv = () => {
    exportAttendanceCsv(approvedTeams, "engineer-mode-approved-attendance.csv");
    showToast("3-Day Attendance exported as CSV");
  };

  const handleExportPdf = () => {
    const ok = exportAttendancePdf(
      approvedTeams,
      "Engineer Mode 2.0 — 3-Day Attendance Report (Approved Teams)"
    );
    showToast(
      ok ? "Print dialog opened — choose Save as PDF" : "Popup blocked — allow popups for PDF",
      !ok
    );
  };

  if (isSupabaseConfigured && !isScanner && !isAdmin) {
    return null;
  }

  const tabCls = (active: boolean) =>
    cn(
      "inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition",
      active
        ? "border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]"
        : "border-transparent bg-transparent text-ink/70 hover:border-ink/30 hover:bg-cream hover:text-ink"
    );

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
      <div className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[1.75rem] border-2 border-ink bg-cream shadow-[8px_8px_0_#050811] sm:rounded-[1.75rem]">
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
                <span className="-rotate-1 sticker rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0B1020]">
                  Day {activeDay} • {activeSlotMeta.shortLabel}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-ink/65">
                {approvedTeams.length} approved team{approvedTeams.length !== 1 ? "s" : ""} visible
                {hiddenPendingCount > 0 ? ` • ${hiddenPendingCount} pending hidden` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh(true)}
              disabled={refreshing}
              aria-label="Refresh scanner data"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-cream px-3 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-leaf/15 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </button>
            {(!isSupabaseConfigured || isAdmin) && (
              <button
                type="button"
                onClick={async () => {
                  await stopCamera();
                  window.location.hash = "#admin";
                }}
                aria-label="Back to Admin Console"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-ink bg-cream px-3 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-leaf/15"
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

        {/* Navigation Tabs */}
        <div className="shrink-0 border-b-2 border-ink/20 bg-paper/70 px-4 py-2.5 sm:px-6">
          <div className="flex gap-1.5 rounded-2xl border-2 border-ink/20 bg-cream/60 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("scan")}
              className={tabCls(activeTab === "scan")}
            >
              <ScanLine className="h-3.5 w-3.5" />
              Scan QR
            </button>
            <button
              type="button"
              onClick={() => {
                void stopCamera();
                setActiveTab("teams");
              }}
              className={tabCls(activeTab === "teams")}
            >
              <Users className="h-3.5 w-3.5" />
              Approved ({approvedTeams.length})
            </button>
            <button
              type="button"
              onClick={() => {
                void stopCamera();
                setActiveTab("log");
              }}
              className={tabCls(activeTab === "log")}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              3-Day Log
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div
          data-lenis-prevent
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* Active Day & Session Selector (shared across Scan & Approved tabs) */}
          {activeTab !== "log" && (
            <div className="mb-5 rounded-2xl border-2 border-ink/30 bg-paper p-3.5 shadow-[3px_3px_0_#050811]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink/70">
                  Active Attendance Session
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-leaf/50 bg-leaf/15 px-2.5 py-0.5 text-[10px] font-extrabold text-[#F5C518]">
                  <Lock className="h-3 w-3" />
                  Daily QR Key v{qrConfig.dayNonces[activeDay]}
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {([1, 2, 3] as WorkshopDay[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setActiveDay(d);
                      setScanError(null);
                    }}
                    className={cn(
                      "rounded-xl border-2 py-2 text-xs font-extrabold transition",
                      activeDay === d
                        ? "border-ink bg-leaf text-[#0B1020] shadow-[2px_2px_0_#050811]"
                        : "border-ink/25 bg-cream text-ink/75 hover:border-ink"
                    )}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {([1, 2] as WorkshopSession[]).map((s) => {
                  const meta = getSlotMeta(getSlotKey(activeDay, s));
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setActiveSession(s);
                        setScanError(null);
                      }}
                      className={cn(
                        "rounded-xl border-2 px-3 py-2 text-left text-xs font-extrabold transition",
                        activeSession === s
                          ? "border-ink bg-pink text-[#0B1020] shadow-[2px_2px_0_#050811]"
                          : "border-ink/25 bg-cream text-ink/75 hover:border-ink"
                      )}
                    >
                      <span className="block">{meta.sessionName}</span>
                      <span className="block text-[10px] font-semibold opacity-75">
                        {meta.timeRange}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[11px] font-semibold text-ink/65">
                Progress for <strong className="text-ink">{activeSlotMeta.label}</strong>:{" "}
                <span className="font-mono font-bold text-[#F5C518]">
                  {presentInActiveSlot} / {approvedTeams.length}
                </span>{" "}
                approved teams checked in.
              </p>
            </div>
          )}

          {loadError && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border-2 border-[#FCA5A5]/70 bg-[#7F1D1D]/40 p-3.5 text-sm font-semibold text-[#FCA5A5]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
              <span>{loadError}</span>
            </div>
          )}

          {/* ========================= TAB 1: SCAN ========================= */}
          {activeTab === "scan" && (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    setCameraError(null);
                    void stopCamera();
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ink px-3 py-3 text-xs font-extrabold shadow-[2px_2px_0_#050811] transition",
                    !useCamera ? "bg-leaf text-[#0B1020]" : "bg-paper text-ink hover:bg-ink/5"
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
                    useCamera ? "bg-pink text-[#0B1020]" : "bg-paper text-ink hover:bg-pink/30"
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
                      Scan Daily QR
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

              <div id="qr-file-reader" className="hidden" />

              {cameraError && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border-2 border-[#FCA5A5]/60 bg-[#7F1D1D]/40 p-3 text-xs font-bold text-[#FCA5A5]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                  <span>{cameraError}</span>
                </p>
              )}

              {useCamera && (
                <div className="mt-4">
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
                    Validates <strong>Day {activeDay}</strong> rotating QR only — screenshots from
                    other days or rotated keys are rejected automatically.
                  </p>
                </div>
              )}

              {!useCamera && (
                <div className="mt-4">
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-ink/70">
                    <User className="h-3.5 w-3.5 text-leaf" />
                    Manual ID Fallback (or paste Day {activeDay} QR text)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      value={scanId}
                      onChange={(e) => {
                        setScanId(e.target.value.toUpperCase());
                        setScanError(null);
                      }}
                      onKeyDown={(e) => e.key === "Enter" && void handleManualSubmit()}
                      placeholder="EYW-2027-XXXXXX or EYW-QR|..."
                      className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-paper px-4 py-3 font-mono text-sm uppercase tracking-wider text-ink placeholder:text-ink/40 transition focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                    />
                    <button
                      type="button"
                      onClick={() => void handleManualSubmit()}
                      disabled={scanning || !scanId.trim()}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-pink px-5 py-3 text-sm font-extrabold text-[#0B1020] shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft disabled:opacity-50"
                    >
                      <Barcode className="h-4 w-4" />
                      {scanning ? "Checking…" : "Mark Present"}
                    </button>
                  </div>
                </div>
              )}

              {scanError && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border-2 border-[#FCA5A5]/60 bg-[#7F1D1D]/45 p-3.5 text-xs font-bold leading-relaxed text-[#FCA5A5]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                  <span>{scanError}</span>
                </p>
              )}

              {lastScanned && (
                <div className="mt-5 rounded-2xl border-2 border-ink bg-leaf/15 p-4 shadow-[3px_3px_0_#050811]">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-leaf text-[#0B1020]">
                      <Check className="h-5 w-5" strokeWidth={3} />
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display font-black text-ink">
                          Present — {lastScanned.slotLabel}
                        </p>
                        {lastScanned.verifiedDailyQr && (
                          <span className="rounded-full border border-ink bg-leaf px-2 py-0.5 text-[10px] font-extrabold text-[#0B1020]">
                            Daily QR Verified
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-semibold text-ink/80">
                        {lastScanned.team.teamName}{" "}
                        <span className="font-mono text-xs font-bold text-[#F5C518]">
                          {lastScanned.team.id}
                        </span>
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-ink/65">
                        {lastScanned.via} • {lastScanned.team.size} members • Total:{" "}
                        {getAttendanceCount(lastScanned.team.attendanceLog)}/6 sessions
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-5 rounded-2xl border border-ink/20 bg-paper/70 p-3.5 text-xs text-ink/70">
                <p className="font-extrabold text-ink">Anti-Cheating Rules Active</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>Only teams with <strong>Admin Approval + Verified Payment</strong> are visible here.</li>
                  <li>QR codes rotate every day (Day 1 / Day 2 / Day 3) and can be rotated by Admin anytime.</li>
                  <li>Two attendance check-ins required per day: <strong>AM</strong> and <strong>PM</strong>.</li>
                </ul>
              </div>
            </>
          )}

          {/* ===================== TAB 2: APPROVED TEAMS ===================== */}
          {activeTab === "teams" && (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search approved team or ID…"
                    aria-label="Search approved teams"
                    className="w-full rounded-xl border-2 border-ink bg-paper px-3 py-2 pl-9 text-xs font-medium text-ink placeholder:text-ink/45 focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15"
                  />
                </div>
                <div className="flex gap-1.5">
                  {(["all", "pending", "present"] as const).map((m) => (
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
                <div className="mt-4 rounded-2xl border-2 border-dashed border-ink/30 bg-paper p-6 text-center text-sm font-semibold text-ink/70">
                  {approvedTeams.length === 0
                    ? "No approved teams yet. Once Admin verifies payment and approves a team, it will appear here automatically."
                    : "No approved teams match this filter."}
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {filteredTeams.map((t) => {
                    const present = isSlotPresent(t.attendanceLog, activeSlot);
                    const total = getAttendanceCount(t.attendanceLog);
                    return (
                      <div
                        key={t.id}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink px-3.5 py-3 shadow-[2px_2px_0_#050811]",
                          present ? "bg-leaf/15" : "bg-paper"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#F5C518]">
                              {t.id}
                            </span>
                            <span className="rounded-full border border-ink/25 bg-cream px-2 py-0.5 text-[10px] font-extrabold text-ink/80">
                              {total}/6
                            </span>
                          </div>
                          <p className="truncate text-sm font-black text-ink">{t.teamName}</p>
                          <p className="text-[11px] font-medium text-ink/70">
                            {t.leader.name} • {t.size} members
                            {present && t.attendanceLog?.[activeSlot]
                              ? ` • Marked ${fmtIST(t.attendanceLog[activeSlot])}`
                              : ""}
                          </p>
                          {/* 6-slot mini dots */}
                          <div className="mt-2 flex flex-wrap gap-1">
                            {ATTENDANCE_SLOTS.map((s) => {
                              const done = isSlotPresent(t.attendanceLog, s.key);
                              return (
                                <span
                                  key={s.key}
                                  className={cn(
                                    "rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider",
                                    done
                                      ? "bg-leaf text-[#0B1020]"
                                      : s.key === activeSlot
                                        ? "border border-[#F5C518] bg-cream text-[#F5C518]"
                                        : "bg-cream/60 text-ink/45"
                                  )}
                                >
                                  D{s.day} {s.shortLabel}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {present ? (
                            <button
                              type="button"
                              onClick={() =>
                                void markTeamForActiveSlot(t.id, "Undo", false, false)
                              }
                              disabled={scanning}
                              className="rounded-full border-2 border-ink bg-cream px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                            >
                              Undo
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void markTeamForActiveSlot(t.id, "Quick Check-In", false, true)
                              }
                              disabled={scanning}
                              className="rounded-full border-2 border-ink bg-pink px-3.5 py-1.5 text-[11px] font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink-soft disabled:opacity-50"
                            >
                              Mark {activeSlotMeta.shortLabel}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ======================= TAB 3: 3-DAY LOG ======================== */}
          {activeTab === "log" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ATTENDANCE_SLOTS.map((s) => {
                  const count = approvedTeams.filter((t) =>
                    isSlotPresent(t.attendanceLog, s.key)
                  ).length;
                  return (
                    <div
                      key={s.key}
                      className="rounded-xl border-2 border-ink bg-paper p-3 shadow-[2px_2px_0_#050811]"
                    >
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink/60">
                        {s.label} • {s.dateLabel}
                      </p>
                      <p className="mt-1 font-display text-xl font-black text-ink">
                        {count}
                        <span className="text-xs font-bold text-ink/50">
                          {" "}
                          / {approvedTeams.length}
                        </span>
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={approvedTeams.length === 0}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-pink px-4 py-2.5 text-xs font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] transition hover:-translate-y-0.5 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={approvedTeams.length === 0}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-[#22D3EE] px-4 py-2.5 text-xs font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811] transition hover:-translate-y-0.5 disabled:opacity-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </div>

              {approvedTeams.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-ink/30 bg-paper p-6 text-center text-sm font-semibold text-ink/70">
                  No approved teams to show yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border-2 border-ink bg-paper shadow-[3px_3px_0_#050811]">
                  <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b-2 border-ink bg-cream/80 text-[10px] font-extrabold uppercase tracking-wider text-ink/75">
                        <th className="px-3 py-2.5">Team</th>
                        {ATTENDANCE_SLOTS.map((s) => (
                          <th key={s.key} className="px-1.5 py-2.5 text-center">
                            D{s.day}
                            <br />
                            <span className="font-semibold opacity-70">{s.shortLabel}</span>
                          </th>
                        ))}
                        <th className="px-2.5 py-2.5 text-center">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvedTeams.map((t) => {
                        const count = getAttendanceCount(t.attendanceLog);
                        return (
                          <tr
                            key={t.id}
                            className="border-b border-ink/15 last:border-b-0"
                          >
                            <td className="px-3 py-2.5">
                              <p className="font-black text-ink">{t.teamName}</p>
                              <p className="font-mono text-[10px] text-ink/60">{t.id}</p>
                            </td>
                            {ATTENDANCE_SLOTS.map((s) => {
                              const done = isSlotPresent(t.attendanceLog, s.key);
                              return (
                                <td key={s.key} className="px-1.5 py-2.5 text-center">
                                  <span
                                    className={cn(
                                      "inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-black",
                                      done
                                        ? "bg-leaf text-[#0B1020]"
                                        : "border border-ink/20 bg-cream text-ink/35"
                                    )}
                                  >
                                    {done ? "✓" : "·"}
                                  </span>
                                </td>
                              );
                            })}
                            <td className="px-2.5 py-2.5 text-center font-mono font-bold text-[#F5C518]">
                              {count}/6
                              <span className="block text-[9px] font-normal text-ink/60">
                                {getAttendancePercent(t.attendanceLog)}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {isSupabaseConfigured && (
            <div className="mt-6 flex items-center justify-between gap-2 border-t-2 border-ink/20 pt-4">
              <p className="truncate text-[11px] font-medium text-ink/60">
                Signed in as {user?.email ?? "scanner"}
              </p>
              <button
                type="button"
                onClick={async () => {
                  await stopCamera();
                  await signOut();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-paper px-4 py-2 text-xs font-extrabold text-ink shadow-[2px_2px_0_#050811] transition hover:bg-pink hover:text-[#0B1020]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[110] -translate-x-1/2">
            <div
              className={cn(
                "flex items-center gap-2 rounded-full border-2 px-4 py-2.5 text-sm font-extrabold shadow-[4px_4px_0_#050811]",
                toastError
                  ? "border-red-700 bg-red-50 text-red-800"
                  : "border-ink bg-cream text-ink"
              )}
            >
              {toastError ? (
                <AlertCircle className="h-4 w-4 text-red-700" />
              ) : (
                <Check className="h-4 w-4 text-leaf" strokeWidth={3} />
              )}
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : null;
}

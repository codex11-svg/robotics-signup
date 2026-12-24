import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Barcode,
  Check,
  Download,
  LogOut,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  User,
  Video,
  X,
} from "lucide-react";
import { Html5Qrcode, type CameraDevice } from "html5-qrcode";
import { fetchTeamsResult, markAttendance, type TeamPass } from "../lib/db";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { downloadText } from "../hooks";
import { cn } from "../utils/cn";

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
  const qrScannerRef = useRef<Html5Qrcode | null>(null);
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
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    void refresh(false);
    return () => {
      document.body.style.overflow = "";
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
    setCameraStarting(true);
    setUseCamera(true);

    await new Promise((resolve) => window.requestAnimationFrame(resolve));

    const onDecode = (decodedText: string) => {
      const id = decodedText.trim().toUpperCase();
      if (!id) return;
      void stopCamera().then(() => processScannedId(id, "Attendance marked via QR scan"));
    };

    try {
      const scanner = new Html5Qrcode("reader");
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
        { fps: 10, qrbox: { width: 250, height: 250 } },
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
        const scanner = new Html5Qrcode("reader");
        qrScannerRef.current = scanner;
        await scanner.start(
          { facingMode: "user" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          onDecode,
          () => {}
        );
        setCameraReady(true);
        setCameraStarting(false);
      } catch (err2: unknown) {
        const message =
          err2 instanceof Error
            ? err2.message
            : "Camera access denied or unavailable. Use manual entry or quick check-in below.";
        setCameraError(message);
        setCameraReady(false);
        setCameraStarting(false);
        setUseCamera(false);
        qrScannerRef.current = null;
      }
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
    const rows: string[][] = [
      [
        "Registration ID",
        "Team Name",
        "Leader",
        "Size",
        "Payment Method",
        "Payment Status",
        "Approved",
        "Attended",
        "Attended At",
      ],
    ];
    teams.forEach((t) => {
      rows.push([
        t.id,
        t.teamName,
        t.leader.name,
        String(t.size),
        t.paymentMethod ?? "upi",
        t.paymentStatus,
        t.approved ? "Yes" : "No",
        t.attended ? "Yes" : "No",
        t.attendedAt ?? "",
      ]);
    });
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    downloadText("engineer-mode-attendance.csv", csv, "text/csv");
    showToast("Attendance exported as CSV");
  };

  if (isSupabaseConfigured && !isScanner && !isAdmin) {
    return null;
  }

  const cameraSupported = typeof Html5Qrcode !== "undefined";
  const scannedFull = lastScanned && "paymentStatus" in lastScanned ? lastScanned : null;

  const pillCls = (active: boolean) =>
    cn(
      "rounded-full border-2 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider transition",
      active
        ? "border-leaf bg-leaf/15 text-leaf"
        : "border-ink/30 text-ink/40 hover:border-ink hover:text-cream"
    );

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-panel-title"
    >
      <div className="absolute inset-0 bg-ink/85 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-xl animate-pop overflow-y-auto rounded-t-[1.75rem] border-2 border-white/10 bg-ink p-6 sm:rounded-[1.75rem] sm:p-8 shadow-[8px_8px_0_#0c2b1b]">
        <button
          onClick={onClose}
          aria-label="Close scanner panel"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/10 text-cream/60 transition hover:text-cream hover:bg-white/10"
        >
          <X className="h-4 w-4 fill-cream" />
        </button>

        <div className="flex flex-wrap items-center gap-2.5 pr-10">
          <Barcode className="h-5 w-5 fill-leaf" />
          <h2 id="scanner-panel-title" className="font-display text-xl font-black text-cream">
            Attendance Scanner
          </h2>
          <span className="-rotate-1 sticker px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink">
            Check-In
          </span>
          <button
            type="button"
            onClick={() => void refresh(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/10 px-3 py-1.5 text-xs font-extrabold text-cream/60 transition hover:border-cream/30 hover:text-cream disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 fill-cream", refreshing && "animate-spin")} />
            Refresh
          </button>
        </div>
        <p className="mt-1.5 text-xs text-ink/50">
          {isSupabaseConfigured
            ? `Signed in as ${user?.email ?? "scanner"} • Synced with Supabase`
            : "Local demo mode • Attendance stored on this device only"}
        </p>

        {loadError && (
          <div className="mt-4 flex items-start gap-2 rounded-[1.75rem] border-2 border-red-600 bg-red-600/10 p-3.5 text-sm text-red-600 shadow-[3px_3px_0_#0c2b1b]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 fill-red-600" />
            <span>{loadError}</span>
          </div>
        )}

        {/* mode toggle */}
        <div className="mt-6 border-t-2 border-t-ink pt-5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setCameraError(null);
                void stopCamera();
              }}
              className={cn(
                "flex-1 inline-flex items-center justify-center rounded-xl border-2 border-ink px-4 py-3 text-sm font-extrabold text-ink/40 transition shadow-[2px_2px_0_#0c2b1b]",
                useCamera
                  ? "border-ink/30 hover:border-ink hover:text-cream hover:bg-cream/10"
                  : "border-leaf bg-leaf/15 text-leaf hover:bg-leaf/25"
              )}
            >
              <Phone className="mr-2 h-4 w-4 fill-ink" />
              Manual Entry
            </button>
            {cameraSupported && (
              <button
                type="button"
                onClick={() => {
                  if (useCamera) void stopCamera();
                  else void startCamera();
                }}
                disabled={cameraStarting}
                className={cn(
                  "flex-1 inline-flex items-center justify-center rounded-xl border-2 border-ink px-4 py-3 text-sm font-extrabold text-ink/40 transition shadow-[2px_2px_0_#0c2b1b] disabled:cursor-wait disabled:opacity-60",
                  useCamera
                    ? "border-leaf bg-leaf/15 text-leaf hover:bg-leaf/25"
                    : "border-ink/30 hover:border-ink hover:text-cream hover:bg-cream/10"
                )}
              >
                {useCamera ? (
                  <>
                    <Video className="mr-2 h-4 w-4 fill-ink" />
                    {cameraStarting ? "Starting…" : "Stop Camera"}
                  </>
                ) : (
                  <>
                    <Barcode className="mr-2 h-4 w-4 fill-ink" />
                    Scan QR Code
                  </>
                )}
              </button>
            )}
          </div>
          {cameraError && (
            <p className="mt-2.5 flex items-start gap-2 text-xs font-extrabold text-red-600">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 fill-red-600" />
              {cameraError}
            </p>
          )}
        </div>

        {/* camera view */}
        {useCamera && cameraSupported && (
          <div className="mt-5">
            <div className="relative flex items-center justify-center">
              <div
                id="reader"
                className="aspect-square w-full max-w-[380px] overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream/10 shadow-[0_0_30px_rgba(0,0,0,0.4)]"
              />
              {!cameraReady && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[1.75rem] bg-ink/90">
                  <RotateCcw className="mb-3 h-8 w-8 animate-spin fill-leaf" />
                  <p className="text-sm text-ink/50">Starting camera…</p>
                </div>
              )}
            </div>
            <p className="mt-2.5 text-center text-xs text-ink/50">
              Point at the QR code on the team&apos;s pass. Attendance is marked automatically.
            </p>
          </div>
        )}

        {/* manual entry */}
        {!useCamera && (
          <div className="mt-5">
            <label className="mb-1.5 flex items-center gap-1.5 micro-label text-ink/50">
              <User className="h-3.5 w-3.5 fill-leaf" />
              Enter Registration ID
            </label>
            <div className="flex gap-2">
              <input
                value={scanId}
                onChange={(e) => {
                  setScanId(e.target.value.toUpperCase());
                  setScanError(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && void processScannedId(scanId)}
                placeholder="EYW-2027-XXXXXX"
                className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-cream px-4 py-3 font-mono text-sm uppercase tracking-wider text-ink placeholder:text-ink/40 transition focus:border-leaf focus:ring-leaf/15 focus:outline-none focus:ring-2"
              />
              <button
                type="button"
                onClick={() => void processScannedId(scanId)}
                disabled={scanning || !scanId.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-pink border-2 border-ink px-4 py-3 text-sm font-extrabold text-ink shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#0c2b1b] disabled:opacity-50"
              >
                <Barcode className="h-4 w-4 fill-ink" />
                {scanning ? "Marking…" : "Check In"}
              </button>
            </div>
            {scanError && (
              <p className="mt-2 flex items-start gap-2 text-xs font-extrabold text-red-600">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 fill-red-600" />
                {scanError}
              </p>
            )}
          </div>
        )}

        {/* last checked-in verification card */}
        {lastScanned && (
          <div className="mt-5 rounded-[1.75rem] border-2 border-leaf bg-leaf/10 p-4 shadow-[3px_3px_0_#0c2b1b]">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-leaf bg-leaf/20 text-leaf">
                <Check className="h-4.5 w-4.5 fill-ink" strokeWidth={3} />
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-display font-black text-cream">Attendance Marked</p>
                <p className="mt-0.5 text-ink/60">
                  {lastScanned.teamName}{" "}
                  <span className="font-mono text-xs text-leaf">{lastScanned.id}</span>
                </p>
                {scannedFull && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
                    <span className="rounded-full border-2 border-ink px-2 py-0.5 text-ink/40">
                      {scannedFull.size} members
                    </span>
                    <span
                      className={cn(
                        "rounded-full border-2 px-2 py-0.5",
                        scannedFull.paymentStatus === "verified"
                          ? "border-leaf bg-leaf/15 text-leaf"
                          : "border-red-600 bg-red-600/10 text-red-600"
                      )}
                    >
                      Payment: {scannedFull.paymentStatus}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border-2 px-2 py-0.5",
                        scannedFull.approved
                          ? "border-leaf bg-leaf/15 text-leaf"
                          : "border-ink/30 text-ink/40"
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

        {/* attendance list */}
        <div className="mt-7 border-t-2 border-t-ink pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-base font-black text-cream">
              <Check className="h-4.5 w-4.5 fill-leaf" />
              Attendance ({totalAttended} / {teams.length})
            </h3>
            <button
              type="button"
              onClick={exportAttendanceCSV}
              disabled={teams.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1.5 text-xs font-extrabold text-ink/40 transition hover:border-leaf hover:text-leaf disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 fill-ink" />
              Export CSV
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search team or ID…"
                aria-label="Search attendance list"
                className="w-full rounded-xl border-2 border-ink bg-cream px-3 py-2 pl-9 text-xs text-ink placeholder:text-ink/40 focus:border-leaf focus:ring-leaf/15 focus:outline-none focus:ring-2"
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
            <p className="mt-4 rounded-[1.75rem] border-2 border-ink bg-cream/10 p-5 text-center text-sm text-ink/50 shadow-[3px_3px_0_#0c2b1b]">
              {teams.length === 0 ? "No teams registered yet." : "No matching teams."}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {filteredTeams.map((t) => (
                <div
                  key={t.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-[1.75rem] border-2 px-3.5 py-3 shadow-[2px_2px_0_#0c2b1b]",
                    t.attended
                      ? "border-leaf bg-leaf/10 text-cream"
                      : "border-ink bg-cream/10 text-ink/60"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[11px] font-bold text-leaf">{t.id}</p>
                    <p className="truncate text-sm font-black">
                      {t.attended ? <span className="text-cream">{t.teamName}</span> : <span className="text-ink">{t.teamName}</span>}
                    </p>
                    <p className="text-[11px] text-ink/40">
                      {t.leader.name} • {t.size} members • {t.paymentStatus}
                      {t.attended && t.attendedAt ? ` • ${fmtIST(t.attendedAt)}` : ""}
                    </p>
                  </div>
                  {t.attended ? (
                    <span className="shrink-0 rounded-full border-2 border-leaf bg-leaf/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-leaf">
                      Checked In
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void processScannedId(t.id, `Checked in ${t.teamName}`)}
                      disabled={scanning}
                      className="shrink-0 rounded-full border-2 border-ink px-3 py-1.5 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:-translate-y-1 hover:border-leaf hover:text-leaf hover:bg-leaf/10 disabled:opacity-50"
                    >
                      Check In
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 border-t-2 border-t-ink pt-5">
          {isSupabaseConfigured && (
            <button
              type="button"
              onClick={async () => {
                await stopCamera();
                await signOut();
                onClose();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-2.5 text-sm font-extrabold text-cream shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#0c2b1b] hover:bg-leaf/10 hover:border-leaf"
            >
              <LogOut className="h-4 w-4 fill-cream" />
              Sign Out
            </button>
          )}
        </div>

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[80] -translate-x-1/2">
            <div className="flex items-center gap-2 rounded-full border-2 border-ink bg-ink/95 px-4 py-2.5 text-sm font-extrabold text-cream shadow-[0_0_30px_rgba(0,0,0,0.5)] backdrop-blur-sm">
              <Check className="h-4 w-4 fill-leaf" />
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

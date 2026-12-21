import { useEffect, useRef, useState } from "react";
import { AlertCircle, Barcode, Check, Download, LogOut, User, X, Video, Phone, RotateCcw } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { listTeams, markAttendance, type TeamPass } from "../lib/db";
import { useAuth } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";
import { downloadText } from "../hooks";
import { cn } from "../utils/cn";

type QrScanner = any;

export default function ScannerPanel({ onClose }: { onClose: () => void }) {
  const { user, signOut, isScanner } = useAuth();

  const [teams, setTeams] = useState<TeamPass[]>([]);
  const [scanId, setScanId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<{ id: string; teamName: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [useCamera, setUseCamera] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const qrScannerRef = useRef<QrScanner | null>(null);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (qrScannerRef.current) {
      qrScannerRef.current
        .stop()
        .then(() => {
          setCameraReady(false);
          qrScannerRef.current = null;
        })
        .catch(() => {
          setCameraReady(false);
          qrScannerRef.current = null;
        });
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const scanner = new Html5Qrcode("reader");
      qrScannerRef.current = scanner;

      /* Enumerate cameras and prefer environment (rear) camera on mobile */
      const cameras = await Html5Qrcode.getCameras();
      const envCamera = cameras.find((c: any) =>
        /facing=environment|back|rear/i.test(c.label || c.id || "")
      );
      const cameraConfig: any = envCamera
        ? { deviceId: envCamera.id }
        : { facingMode: "environment" };

      await scanner.start(
        cameraConfig,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText: string) => {
          const id = decodedText.trim().toUpperCase();
          if (!id) return;
          qrScannerRef.current?.stop().then(() => {
            setCameraReady(false);
            qrScannerRef.current = null;
          });
          processScannedId(id);
        },
        () => {
          /* ignore continuous decode errors */
        }
      );
      setCameraReady(true);
      setUseCamera(true);
    } catch (err: any) {
      /* Fall back to user-facing camera if environment camera fails */
      try {
        const scanner = new Html5Qrcode("reader");
        qrScannerRef.current = scanner;
        await scanner.start(
          { facingMode: "user" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText: string) => {
            const id = decodedText.trim().toUpperCase();
            if (!id) return;
            qrScannerRef.current?.stop().then(() => {
              setCameraReady(false);
              qrScannerRef.current = null;
            });
            processScannedId(id);
          },
          () => {}
        );
        setCameraReady(true);
        setUseCamera(true);
      } catch (err2: any) {
        setCameraError(
          err2?.message ??
            "Camera access denied or unavailable. Use manual entry instead."
        );
        setCameraReady(false);
        qrScannerRef.current = null;
      }
    }
  };

  const processScannedId = async (id: string) => {
    setScanId(id);
    setScanError(null);
    setScanning(true);
    const result = await markAttendance(id);
    setScanning(false);
    if (!result.ok) {
      setScanError(result.error ?? "Could not mark attendance.");
      return;
    }
    const team = teams.find((t) => t.id === id);
    setLastScanned(team ? { id, teamName: team.teamName } : { id, teamName: id });
    setScanId("");
    showToast("Attendance marked via QR scan");
    await refresh();
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const refresh = async () => {
    const data = await listTeams();
    setTeams(data);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalAttended = teams.filter((t) => t.attended).length;

  const handleScan = async () => {
    const id = scanId.trim().toUpperCase();
    if (!id) return;
    setScanError(null);
    setScanning(true);
    const result = await markAttendance(id);
    setScanning(false);
    if (!result.ok) {
      setScanError(result.error ?? "Could not mark attendance.");
      return;
    }
    const team = teams.find((t) => t.id === id);
    setLastScanned(team ? { id, teamName: team.teamName } : { id, teamName: id });
    setScanId("");
    showToast("Attendance marked");
    await refresh();
  };

  const exportAttendanceCSV = () => {
    const rows: string[][] = [
      ["Registration ID", "Team Name", "Leader", "Size", "Payment Status", "Attended", "Attended At"],
    ];
    teams.forEach((t) => {
      rows.push([
        t.id,
        t.teamName,
        t.leader.name,
        String(t.size),
        t.paymentStatus,
        t.attended ? "Yes" : "No",
        t.attendedAt ?? "",
      ]);
    });
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    downloadText("workshop-attendance.csv", csv, "text/csv");
    showToast("Attendance exported as CSV");
  };

  if (isSupabaseConfigured && !isScanner) {
    return null;
  }

  const cameraSupported = typeof Html5Qrcode !== "undefined";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-obsidian/85 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-3xl border border-white/12 bg-ink p-6 sm:rounded-3xl sm:p-8">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-400 transition hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="flex items-center gap-2.5">
          <Barcode className="h-5 w-5 text-accent" />
          <h2 className="font-display text-xl font-bold text-white">Attendance Scanner</h2>
          <span className="ml-auto mr-8 rounded-full border border-brand/40 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand">
            Scanner Only
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          {isSupabaseConfigured
            ? `Signed in as ${user?.email ?? "scanner"} — attendance synced to the cloud.`
            : "Local demo mode — attendance stored on this device only."}
        </p>

        {/* ------------------------- scan mode toggle ------------------------- */}
        <div className="mt-8 border-t border-white/10 pt-7">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <User className="h-4.5 w-4.5 text-accent" />
            Scan Pass
          </h3>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => {
                setUseCamera(false);
                setCameraError(null);
                stopCamera();
              }}
              className={cn(
                "flex-1 rounded-xl border px-4 py-3 text-sm font-bold transition",
                useCamera
                  ? "border-white/10 text-slate-400 hover:border-white/25"
                  : "border-accent/50 bg-accent/10 text-accent"
              )}
            >
              <Phone className="h-4 w-4 mr-2" />
              Manual Entry
            </button>
            {cameraSupported && (
              <button
                onClick={startCamera}
                disabled={!!(cameraReady || cameraError)}
                className={cn(
                  "flex-1 rounded-xl border px-4 py-3 text-sm font-bold transition",
                  useCamera
                    ? "border-accent/50 bg-accent/10 text-accent"
                    : "border-white/10 text-slate-400 hover:border-white/25"
                )}
              >
                {useCamera ? (
                  <>
                    <Video className="h-4 w-4 mr-2" />
                    Stop Camera
                  </>
                ) : (
                  <>
                    <Barcode className="h-4 w-4 mr-2" />
                    Scan QR Code
                  </>
                )}
              </button>
            )}
          </div>
          {cameraError && (
            <p className="mt-2 flex items-start gap-2 text-sm text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {cameraError}
            </p>
          )}
        </div>

        {/* ------------------------- camera view ------------------------- */}
        {useCamera && cameraSupported && (
          <>
            <div className="mt-6 flex items-center justify-center">
              <div
                id="reader"
                className="w-full max-w-[400px] aspect-square rounded-2xl border border-white/20 bg-white/[0.02] overflow-hidden shadow-[0_0_30px_rgba(0,0,0,0.4)]"
              />
              {!cameraReady && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-obsidian/90 rounded-2xl">
                  <RotateCcw className="h-8 w-8 animate-spin text-slate-400 mb-3" />
                  <p className="text-sm text-slate-400">Starting camera…</p>
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-center text-slate-400">
              Point the camera at the QR code on the participant&apos;s pass. Attendance is
              marked automatically once the code is scanned.
            </p>
          </>
        )}

        {/* ------------------------- manual entry ------------------------- */}
        {!useCamera && (
          <div className="mt-6 border-t border-white/10 pt-6">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Phone className="h-4.5 w-4.5 text-accent" />
              Enter Registration ID
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Type or paste the Registration ID from the participant&apos;s pass and mark
              attendance.
            </p>
            <div className="mt-4 flex gap-2">
              <input
                value={scanId}
                onChange={(e) => setScanId(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && handleScan()}
                placeholder="EYW-2026-XXXXXX"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 font-mono text-sm uppercase tracking-wider text-white placeholder:text-slate-600 transition focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
              <button
                onClick={handleScan}
                disabled={scanning}
                className="shrink-0 rounded-xl border border-white/15 px-5 py-3 text-sm font-bold text-white transition hover:border-accent/50 hover:text-accent disabled:opacity-60"
              >
                {scanning ? "Marking…" : (
                  <>
                    <Barcode className="h-4 w-4" />
                    Mark Attendance
                  </>
                )}
              </button>
            </div>
            {scanError && (
              <p className="mt-2 flex items-start gap-2 text-sm text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {scanError}
              </p>
            )}
            {lastScanned && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-brand/40 bg-brand/10 p-4">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <div className="text-sm leading-relaxed text-slate-200">
                  <p className="font-bold text-white">Attendance marked</p>
                  <p className="mt-1">
                    {lastScanned.teamName} <span className="font-mono text-brand">{lastScanned.id}</span>
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------- attended list ------------------------- */}
        <div className={cn("mt-10 border-t border-white/10 pt-7", useCamera ? "pt-4" : "")}>
          <div className="flex items-center justify-between mb-2">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-white">
              <Check className="h-4.5 w-4.5 text-accent" />
              Attendance ({totalAttended} of {teams.length})
            </h3>
            <button
              onClick={exportAttendanceCSV}
              disabled={teams.length === 0}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-2 text-xs font-bold text-white transition hover:border-accent/50 hover:text-accent disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>

          {teams.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-slate-400">
              No teams registered yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {teams
                .slice()
                .sort((a, b) => (b.attendedAt || "").localeCompare(a.attendedAt || ""))
                .map((t) => (
                  <div
                    key={t.id}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl border px-4 py-3",
                      t.attended
                        ? "border-brand/30 bg-brand/5"
                        : "border-white/10 bg-white/[0.02]"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] font-bold text-accent">{t.id}</p>
                      <p className="mt-0.5 font-semibold text-white truncate">{t.teamName}</p>
                      <p className="text-xs text-slate-400">
                        {t.leader.name} • {t.size} members • {t.paymentStatus}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[10px] font-bold",
                        t.attended ? "bg-brand/10 text-brand" : "bg-white/5 text-slate-400"
                      )}
                    >
                      {t.attended ? "Attended" : "Pending"}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-[80] -translate-x-1/2">
            <div className="flex items-center gap-2 rounded-full border border-accent/40 bg-obsidian/95 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_30px_rgba(0,0,0,0.5)] backdrop-blur">
              <Check className="h-4 w-4 text-accent" />
              {toast}
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2 border-t border-white/10 pt-6">
          {isSupabaseConfigured && (
            <button
              onClick={async () => {
                stopCamera();
                await signOut();
                onClose();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-3 text-sm font-bold text-white transition hover:border-white/30"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Zap } from "lucide-react";
import PCBBackground from "./components/PCBBackground";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Manifesto from "./components/Manifesto";
import Stats from "./components/Stats";
import Roadmap from "./components/Roadmap";
import Schedule from "./components/Schedule";
import Highlights from "./components/Highlights";
import Pricing from "./components/Pricing";
import JoinPaths from "./components/JoinPaths";
import RegistrationLauncher from "./components/RegistrationLauncher";
import Organizer from "./components/Organizer";
import MobileCTA from "./components/MobileCTA";
import ScrollProvider from "./components/ScrollProvider";
import ScrollTop from "./components/ScrollTop";
import CustomCursor from "./components/CustomCursor";
import { AuthProvider, useAuth } from "./lib/auth";
import { TeamPassProvider } from "./context/TeamPassProvider";
import { isSupabaseConfigured } from "./lib/supabase";
import {
  parseInviteHash,
  parseReceiptHash,
  type InvitePayload,
  type ReceiptPayload,
} from "./lib/teamJoin";

/* Code-split heavy overlays so html5-qrcode and admin tooling never slow the landing page */
const GalleryMarquee = lazy(() => import("./components/GalleryMarquee"));
const Visit = lazy(() => import("./components/Visit"));
const PrepHub = lazy(() => import("./components/PrepHub"));
const EyantraLab = lazy(() => import("./components/EyantraLab"));
const FAQ = lazy(() => import("./components/FAQ"));
const FinalCTA = lazy(() => import("./components/FinalCTA"));
const Footer = lazy(() => import("./components/Footer"));
const JoinTeam = lazy(() => import("./components/JoinTeam"));
const AcceptReceipt = lazy(() => import("./components/AcceptReceipt"));
const AdminPanel = lazy(() => import("./components/AdminPanel"));
const AdminLogin = lazy(() => import("./components/AdminLogin"));
const ScannerPanel = lazy(() => import("./components/ScannerPanel"));

const TICKER = [
  "Solder Real Hardware",
  "Master 3D CAD",
  "Build Your RC Car",
  "Mystery Box Arena",
  "Engineer Mode Certified",
  "Zero Prerequisites",
  "Take-Home Kit",
  "3 Days of Building",
];

function OverlayFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#050811]/80 backdrop-blur-sm"
    >
      <div className="inline-flex items-center gap-3 rounded-full border-2 border-ink bg-pink px-5 py-3 text-xs font-extrabold uppercase text-[#0B1020] shadow-[3px_3px_0_#050811]">
        <span className="h-2 w-2 rounded-full bg-leaf animate-blink" />
        {label}
      </div>
    </div>
  );
}

  function Ticker() {
    const row = [...TICKER, ...TICKER];
    return (
      <div className="relative mt-24 overflow-hidden border-2 border-ink bg-leaf py-6 sm:mt-28">
        <div className="flex w-max animate-marquee items-center gap-12 pr-12">
          {row.map((t, i) => (
            <span
              key={i}
              className="flex items-center gap-12 whitespace-nowrap text-[11px] font-extrabold uppercase tracking-[0.28em] text-paper"
            >
              {t}
              <Zap className="h-3 w-3 fill-pink-soft text-pink-soft" />
            </span>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-paper via-paper to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-paper via-paper to-transparent" />
      </div>
    );
  }

export default function App() {
  return (
    <AuthProvider>
      <TeamPassProvider>
        <ScrollProvider>
          <Site />
        </ScrollProvider>
      </TeamPassProvider>
    </AuthProvider>
  );
}

function Site() {
  const { isAdmin, isScanner, loading: authLoading } = useAuth();
  const [joinInvite, setJoinInvite] = useState<InvitePayload | null>(null);
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);
  const [admin, setAdmin] = useState(false);
  const [scanner, setScanner] = useState(false);
  const [localAdmin, setLocalAdmin] = useState(false);
  const [localScanner, setLocalScanner] = useState(false);

  const adminAccess = isSupabaseConfigured ? isAdmin : localAdmin;
  const scannerAccess = isSupabaseConfigured ? isScanner : localScanner;

  /* secure invite / receipt links + admin/scanner open as overlays */
  useEffect(() => {
    const check = () => {
      setJoinInvite(parseInviteHash(window.location.hash));
      setReceipt(parseReceiptHash(window.location.hash));
      setAdmin(window.location.hash === "#admin");
      setScanner(window.location.hash === "#scanner");
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  const closeOverlays = useCallback(() => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setJoinInvite(null);
    setReceipt(null);
    setAdmin(false);
    setScanner(false);
  }, []);

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-paper font-sans text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-extrabold focus:text-obsidian"
      >
        Skip to content
      </a>

      <PCBBackground />
      <Navbar />

      <main id="main-content" className="relative z-10 mx-auto w-full max-w-[1440px]">
        <Hero />
        <Ticker />
        <div className="section-defer">
          <Manifesto />
        </div>
        <div className="section-defer">
          <Stats />
        </div>
        <div className="section-defer">
          <Roadmap />
        </div>
        <div className="section-defer">
          <Schedule />
        </div>
        <div className="section-defer">
          <Highlights />
        </div>
        <div className="section-defer">
          <Suspense fallback={null}><GalleryMarquee /></Suspense>
        </div>
        <div className="section-defer">
          <Suspense fallback={null}><Visit /></Suspense>
        </div>
        <div className="section-defer">
          <Organizer />
        </div>
        <div className="section-defer">
          <Suspense fallback={null}><PrepHub /></Suspense>
        </div>
        <div className="section-defer">
          <Pricing />
        </div>
        <div className="section-defer">
          <Suspense fallback={null}><EyantraLab /></Suspense>
        </div>
        <div className="section-defer">
          <JoinPaths />
        </div>
        <RegistrationLauncher />
        <div className="section-defer">
          <Suspense fallback={null}><FAQ /></Suspense>
        </div>
        <div className="section-defer">
          <Suspense fallback={null}><FinalCTA /></Suspense>
        </div>
      </main>

      <div className="relative z-10 section-defer">
        <Suspense fallback={null}><Footer /></Suspense>
      </div>

      <MobileCTA />
      <ScrollTop />
      <CustomCursor />

      {joinInvite && (
        <Suspense fallback={<OverlayFallback label="Loading team invite…" />}>
          <JoinTeam invite={joinInvite} onClose={closeOverlays} />
        </Suspense>
      )}

      {receipt && (
        <Suspense fallback={<OverlayFallback label="Loading join request…" />}>
          <AcceptReceipt receipt={receipt} onClose={closeOverlays} />
        </Suspense>
      )}

      {admin &&
        (authLoading ? (
          <OverlayFallback label="Verifying admin session…" />
        ) : adminAccess ? (
          <Suspense fallback={<OverlayFallback label="Loading admin panel…" />}>
            <AdminPanel onClose={closeOverlays} />
          </Suspense>
        ) : isSupabaseConfigured && isScanner ? (
          <Suspense fallback={<OverlayFallback label="Loading scanner panel…" />}>
            <ScannerPanel onClose={closeOverlays} />
          </Suspense>
        ) : (
          <Suspense fallback={<OverlayFallback label="Loading login…" />}>
            <AdminLogin
              mode="admin"
              onClose={closeOverlays}
              localMode={!isSupabaseConfigured}
              onSuccess={() => {
                if (!isSupabaseConfigured) setLocalAdmin(true);
                else setAdmin(true);
              }}
            />
          </Suspense>
        ))}

      {scanner &&
        (authLoading ? (
          <OverlayFallback label="Verifying scanner session…" />
        ) : scannerAccess || (isSupabaseConfigured && isAdmin) ? (
          <Suspense fallback={<OverlayFallback label="Loading scanner panel…" />}>
            <ScannerPanel onClose={closeOverlays} />
          </Suspense>
        ) : (
          <Suspense fallback={<OverlayFallback label="Loading login…" />}>
            <AdminLogin
              mode="scanner"
              onClose={closeOverlays}
              localMode={!isSupabaseConfigured}
              onSuccess={() => {
                if (!isSupabaseConfigured) setLocalScanner(true);
                else setScanner(true);
              }}
            />
          </Suspense>
        ))}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import PCBBackground from "./components/PCBBackground";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Roadmap from "./components/Roadmap";
import Schedule from "./components/Schedule";
import Highlights from "./components/Highlights";
import PrepHub from "./components/PrepHub";
import Pricing from "./components/Pricing";
import Registration from "./components/Registration";
import FAQ from "./components/FAQ";
import Testimonials from "./components/Testimonials";
import FinalCTA from "./components/FinalCTA";
import Organizer from "./components/Organizer";
import Footer from "./components/Footer";
import MobileCTA from "./components/MobileCTA";
import ScrollTop from "./components/ScrollTop";
import JoinTeam from "./components/JoinTeam";
import AcceptReceipt from "./components/AcceptReceipt";
import AdminPanel from "./components/AdminPanel";
import AdminLogin from "./components/AdminLogin";
import ScannerPanel from "./components/ScannerPanel";
import { AuthProvider, useAuth } from "./lib/auth";
import { isSupabaseConfigured } from "./lib/supabase";
import {
  parseInviteHash,
  parseReceiptHash,
  type InvitePayload,
  type ReceiptPayload,
} from "./lib/teamJoin";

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

function Ticker() {
  const row = [...TICKER, ...TICKER];
  return (
    <div className="relative mt-20 overflow-hidden border-y border-white/8 py-4 sm:mt-24">
      <div className="flex w-max animate-marquee items-center gap-10 pr-10">
        {row.map((t, i) => (
          <span
            key={i}
            className="flex items-center gap-10 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.3em] text-slate-600"
          >
            {t}
            <Zap className="h-3 w-3 fill-brand/60 text-brand/60" />
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-obsidian to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-obsidian to-transparent" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Site />
    </AuthProvider>
  );
}

function Site() {
  const { isAdmin, isScanner, loading: authLoading } = useAuth();
  const [joinInvite, setJoinInvite] = useState<InvitePayload | null>(null);
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);
  const [admin, setAdmin] = useState(false);
  const [scanner, setScanner] = useState(false);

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

  const closeOverlays = () => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setJoinInvite(null);
    setReceipt(null);
    setAdmin(false);
    setScanner(false);
  };

  return (
    <div className="relative min-h-screen bg-obsidian font-sans text-slate-100">
      <PCBBackground />
      <Navbar />
      <main className="relative z-10">
        <Hero />
        <Ticker />
        <Roadmap />
        <Schedule />
        <Highlights />
        <Organizer />
        <PrepHub />
        <Pricing />
        <Testimonials />
        <Registration />
        <FAQ />
        <FinalCTA />
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
      <MobileCTA />
      <ScrollTop />

      {joinInvite && <JoinTeam invite={joinInvite} onClose={closeOverlays} />}
      {receipt && <AcceptReceipt receipt={receipt} onClose={closeOverlays} />}
      {admin &&
        (isSupabaseConfigured && !isAdmin ? (
          isScanner ? (
            /* logged in as scanner but opened admin panel — route to scanner */
            <ScannerPanel onClose={closeOverlays} />
          ) : (
            <AdminLogin
              onClose={closeOverlays}
              onSuccess={() => setAdmin(true)}
            />
          )
        ) : authLoading ? (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-obsidian/85 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Verifying admin session…</p>
          </div>
        ) : (
          <AdminPanel onClose={closeOverlays} />
        ))}
      {scanner &&
        (isSupabaseConfigured && !isScanner ? (
          isAdmin ? (
            /* logged in as admin but opened scanner panel — route to admin */
            <AdminPanel onClose={closeOverlays} />
          ) : (
            <AdminLogin
              onClose={() => {
                setScanner(false);
                closeOverlays();
              }}
              onSuccess={() => setScanner(true)}
            />
          )
        ) : authLoading ? (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-obsidian/85 backdrop-blur-sm">
            <p className="text-sm text-slate-400">Verifying scanner session…</p>
          </div>
        ) : (
          <ScannerPanel onClose={closeOverlays} />
        ))}
    </div>
  );
}

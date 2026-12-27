import { useEffect, useState } from "react";
import { LogOut, Menu, Ticket, X, Zap, ShieldCheck, Barcode } from "lucide-react";
import { useJoinedTeam, useTeamPass } from "../hooks";
import { useAuth } from "../lib/auth";
import { cn } from "../utils/cn";
import logo from "../assets/logo.png";

const LINKS = [
  { label: "Overview", href: "#overview", id: "overview" },
  { label: "Roadmap", href: "#roadmap", id: "roadmap" },
  { label: "Schedule", href: "#schedule", id: "schedule" },
  { label: "Hardware Kit", href: "#kit", id: "kit" },
  { label: "Visit", href: "#visit", id: "visit" },
  { label: "Prep Hub", href: "#prep", id: "prep" },
  { label: "FAQ", href: "#faq", id: "faq" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("overview");
  const pass = useTeamPass<{ id: string }>();
  const joined = useJoinedTeam();
  const hasTeam = !!pass || !!joined;
  const { isAdmin, isScanner, signOut, session } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* scroll spy — highlight the section currently in view */
  useEffect(() => {
    const sections = LINKS.map((l) => document.getElementById(l.id)).filter(Boolean);
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach((s) => s && obs.observe(s));
    return () => obs.disconnect();
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b-2 border-b-ink bg-paper/90 shadow-[0_8px_24px_rgba(5,8,17,0.45)] backdrop-blur-md"
          : "border-b-2 border-b-transparent bg-transparent"
      )}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        {/* brand */}
        <a href="#overview" className="group flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0B1020] bg-[#FFF8E7] p-1 shadow-[2px_2px_0_#050811] transition-transform duration-300 group-hover:rotate-6">
            <img src={logo} alt="e-Yantra Lab logo" className="h-full w-full object-contain" />
          </span>
          <span className="leading-tight">
            <span className="block text-[13px] font-bold tracking-[0.18em] text-ink">
              Elite <span className="text-leaf">Club</span>
            </span>
            <span className="hidden xl:block whitespace-nowrap text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink/50">
              Electronics &amp; Computer Science Engineering
            </span>
          </span>
        </a>

        {/* desktop links */}
        <ul className="hidden items-center gap-0.5 lg:flex xl:gap-2">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                aria-current={active === l.id ? "true" : undefined}
                className={cn(
                  "relative rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] transition whitespace-nowrap xl:px-3 xl:tracking-[0.16em]",
                  active === l.id
                    ? "text-ink"
                    : "text-ink/60 hover:bg-leaf/10 hover:text-leaf"
                )}
              >
                {l.label}
                <span
                  className={cn(
                    "absolute inset-x-3 -bottom-1 h-[2px] bg-ink transition-transform duration-300",
                    active === l.id ? "scale-x-100" : "scale-x-0"
                  )}
                />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 sm:gap-3">
          {hasTeam ? (
            <a
              href="#register"
              className="hidden shrink-0 whitespace-nowrap items-center gap-1.5 border-2 border-ink bg-cream px-4 py-2 text-[12px] font-extrabold uppercase tracking-wider text-ink transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] sm:inline-flex"
            >
              <Ticket className="h-3.5 w-3.5 shrink-0" />
              My Pass
            </a>
          ) : (
            <a
              href="#register"
              className="btn-shine hidden shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-pink border-2 border-ink px-4 py-2 text-[12px] font-extrabold uppercase tracking-wider text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811] sm:inline-flex"
            >
              <Zap className="h-3.5 w-3.5 shrink-0 fill-ink" />
              Register Team
            </a>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink transition hover:bg-ink/10 lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {/* Organizer / Scanner panel openers (desktop) */}
          {session && (
            isAdmin ? (
              <button
                onClick={() => (window.location.hash = "#admin")}
                className="flex items-center gap-1.5 border-2 border-ink px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-leaf transition hover:bg-leaf/10"
              >
                <ShieldCheck className="h-3.5 w-3.5 fill-leaf" />
                Admin Panel
              </button>
            ) : isScanner ? (
              <button
                onClick={() => (window.location.hash = "#scanner")}
                className="flex items-center gap-1.5 border-2 border-ink px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-leaf transition hover:bg-leaf/10"
              >
                <Barcode className="h-3.5 w-3.5 fill-leaf" />
                Scanner Panel
              </button>
            ) : (
              <button
                onClick={() => signOut()}
                className="flex items-center gap-1.5 border-2 border-ink/40 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-ink/60 transition hover:bg-ink/10 hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ))}
        </div>
      </nav>

      {/* mobile menu */}
      <div
        className={cn(
          "grid overflow-hidden transition-all duration-300 lg:hidden",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <div className="border-t-2 border-t-ink bg-paper/95 px-5 pb-6 pt-3 backdrop-blur">
            <ul className="divide-y divide-ink/20">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center justify-between py-3 text-[13px] font-extrabold uppercase tracking-[0.2em] transition",
                      active === l.id ? "text-leaf" : "text-ink/60 hover:text-ink"
                    )}
                  >
                    {l.label}
                    {active === l.id && <span className="h-1.5 w-1.5 rounded-full bg-leaf" />}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="#register"
              onClick={() => setOpen(false)}
              className={cn(
                "mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider",
                hasTeam
                  ? "border-2 border-ink bg-cream text-ink"
                  : "btn-shine bg-pink border-2 border-ink text-[#0B1020] shadow-[5px_5px_0_#050811] hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
              )}
            >
              {hasTeam ? (
                <>
                  <Ticket className="h-4 w-4" />
                  View My Pass
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 fill-ink" />
                  Register Team — Seats Filling Fast
                </>
              )}
            </a>
            {/* Organizer / Scanner login (mobile) */}
            {session && (
              isAdmin ? (
                <button
                  onClick={() => {
                    setOpen(false);
                    window.location.hash = "#admin";
                  }}
                  className="mt-4 flex items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider text-leaf hover:bg-leaf/10"
                >
                  <ShieldCheck className="h-4 w-4 fill-leaf" />
                  Admin Panel
                </button>
              ) : isScanner ? (
                <button
                  onClick={() => {
                    setOpen(false);
                    window.location.hash = "#scanner";
                  }}
                  className="mt-4 flex items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider text-leaf hover:bg-leaf/10"
                >
                  <Barcode className="h-4 w-4 fill-leaf" />
                  Scanner Panel
                </button>
              ) : (
                <button
                  onClick={async () => {
                    await signOut();
                    setOpen(false);
                  }}
                  className="mt-4 flex items-center justify-center gap-2 rounded-full border-2 border-ink/40 px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider text-ink/60 hover:bg-ink/10 hover:text-ink"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

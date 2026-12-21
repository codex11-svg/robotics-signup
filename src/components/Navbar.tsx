import { useEffect, useState } from "react";
import { Cpu, LogIn, LogOut, Menu, Ticket, X, Zap, ShieldCheck, Barcode } from "lucide-react";
import { useJoinedTeam, useTeamPass } from "../hooks";
import { useAuth } from "../lib/auth";
import { cn } from "../utils/cn";

const LINKS = [
  { label: "Overview", href: "#overview", id: "overview" },
  { label: "Roadmap", href: "#roadmap", id: "roadmap" },
  { label: "Schedule", href: "#schedule", id: "schedule" },
  { label: "Hardware Kit", href: "#kit", id: "kit" },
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
          ? "border-b border-white/8 bg-obsidian/85 shadow-[0_8px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        {/* brand */}
        <a href="#overview" className="group flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent/25 to-accent/5 ring-1 ring-accent/40 transition-transform duration-300 group-hover:rotate-6">
            <Cpu className="h-5 w-5 text-accent" />
          </span>
          <span className="leading-tight">
            <span className="block text-[13px] font-bold tracking-[0.18em] text-white">
              Elite <span className="text-accent">Club</span>
            </span>
            <span className="hidden sm:block text-[8px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Electronics &amp; Computer Science Engineering
            </span>
          </span>
        </a>

        {/* desktop links */}
        <ul className="hidden items-center gap-2 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                aria-current={active === l.id ? "true" : undefined}
                className={cn(
                  "relative rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] transition whitespace-nowrap",
                  active === l.id
                    ? "text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                )}
              >
                {l.label}
                <span
                  className={cn(
                    "absolute inset-x-3 -bottom-0.5 h-px bg-accent transition-transform duration-300",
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
              className="hidden items-center gap-1.5 rounded-full border border-accent/50 px-4 py-2 text-[12px] font-extrabold uppercase tracking-wider text-accent transition hover:bg-accent/10 sm:inline-flex"
            >
              <Ticket className="h-3.5 w-3.5" />
              My Pass
            </a>
          ) : (
            <a
              href="#register"
              className="btn-shine hidden items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[12px] font-extrabold uppercase tracking-wider text-obsidian transition hover:bg-brand-soft sm:inline-flex"
            >
              <Zap className="h-3.5 w-3.5 fill-obsidian" />
              Register Team
            </a>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white transition hover:bg-white/5 lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {/* Organizer / Scanner panel openers (desktop) */}
          {session ? (
            isAdmin ? (
              <button
                onClick={() => (window.location.hash = "#admin")}
                className="flex items-center gap-1.5 rounded-full border border-accent/50 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-accent transition hover:bg-accent/10"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Panel
              </button>
            ) : isScanner ? (
              <button
                onClick={() => (window.location.hash = "#scanner")}
                className="flex items-center gap-1.5 rounded-full border border-accent/50 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-accent transition hover:bg-accent/10"
              >
                <Barcode className="h-3.5 w-3.5" />
                Scanner Panel
              </button>
            ) : (
              <button
                onClick={() => signOut()}
                className="flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )
          ) : (
            <button
              onClick={() => (window.location.hash = "#admin")}
              className="flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <LogIn className="h-3.5 w-3.5" />
              Admin Login
            </button>
          )}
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
          <div className="border-t border-white/8 bg-obsidian/95 px-5 pb-6 pt-3 backdrop-blur-xl">
            <ul className="divide-y divide-white/6">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center justify-between py-3 text-[13px] font-semibold uppercase tracking-[0.2em] transition",
                      active === l.id ? "text-accent" : "text-slate-300 hover:text-white"
                    )}
                  >
                    {l.label}
                    {active === l.id && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="#register"
              onClick={() => setOpen(false)}
              className={cn(
                "mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider",
                hasTeam ? "border border-accent/50 text-accent" : "bg-brand text-obsidian"
              )}
            >
              {hasTeam ? (
                <>
                  <Ticket className="h-4 w-4" />
                  View My Pass
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 fill-obsidian" />
                  Register Team — Seats Filling Fast
                </>
              )}
            </a>
          </div>
          {/* Organizer / Scanner login (mobile) */}
          {session ? (
            isAdmin ? (
              <button
                onClick={() => {
                  setOpen(false);
                  window.location.hash = "#admin";
                }}
                className={cn(
                  "mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider",
                  "border border-accent/50 text-accent"
                )}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Panel
              </button>
            ) : isScanner ? (
              <button
                onClick={() => {
                  setOpen(false);
                  window.location.hash = "#scanner";
                }}
                className={cn(
                  "mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider",
                  "border border-accent/50 text-accent"
                )}
              >
                <Barcode className="h-4 w-4" />
                Scanner Panel
              </button>
            ) : (
              <button
                onClick={async () => {
                  await signOut();
                  setOpen(false);
                }}
                className={cn(
                  "mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider",
                  "bg-white/5 text-slate-300"
                )}
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            )
          ) : (
            <button
              onClick={() => {
                setOpen(false);
                window.location.hash = "#admin";
              }}
              className={cn(
                "mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[13px] font-extrabold uppercase tracking-wider",
                "bg-white/5 text-slate-400"
              )}
            >
              <LogIn className="h-4 w-4" />
              Admin / Scanner Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

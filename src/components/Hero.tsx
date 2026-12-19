import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  MapPin,
  Ticket,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { KICKOFF, RECENT_TEAMS, TOTAL_TEAMS, fmtDate } from "../data/workshop";
import { useCountdown, useJoinedTeam, useSeats, useTeamPass } from "../hooks";
import Reveal from "./Reveal";

const pad = (n: number) => String(n).padStart(2, "0");

const TRUST = [
  "Zero Prerequisites",
  "Take-Home RC Car & 12+ Parts",
  "Refreshments All 3 Days",
  "Mystery Box Trophies",
];

/* Rotating "recently registered" activity — social proof / FOMO. */
function LiveTicker() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(
      () => setIdx((i) => (i + 1) % RECENT_TEAMS.length),
      4000
    );
    return () => window.clearInterval(id);
  }, []);
  const item = RECENT_TEAMS[idx];
  return (
    <div className="mt-4 flex items-center gap-2.5 text-xs text-slate-400">
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
      </span>
      <p key={idx} className="animate-slide-in">
        <span className="font-bold text-slate-200">Team {item.team}</span> {item.action} •{" "}
        {item.mins} min ago
      </p>
    </div>
  );
}

/* Fluctuating "students viewing now" — live FOMO. */
function LiveViewers() {
  const [n, setN] = useState(12);
  useEffect(() => {
    const id = window.setInterval(() => {
      setN((v) => Math.min(19, Math.max(8, v + (Math.random() > 0.5 ? 1 : -1))));
    }, 3500);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs font-semibold text-slate-300">
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
      </span>
      <span className="font-bold text-white">{n}</span> students viewing this page right now
    </span>
  );
}

export default function Hero() {
  const { days, hours, mins, secs } = useCountdown(KICKOFF);
  const { claimed } = useSeats();
  const pass = useTeamPass<{ id: string; teamName: string }>();
  const joined = useJoinedTeam();
  const team = pass ?? (joined ? { id: joined.tid, teamName: joined.teamName } : null);

  /* interactive 3D tilt — echoes Egress's floating chromatic logo */
  const tiltRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const onMove = (e: React.MouseEvent) => {
    const r = tiltRef.current?.getBoundingClientRect();
    if (!r) return;
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: -py * 9, y: px * 13 });
  };

  const units = [
    { value: pad(days), label: "Days" },
    { value: pad(hours), label: "Hours" },
    { value: pad(mins), label: "Mins" },
    { value: pad(secs), label: "Secs" },
  ];

  return (
    <section id="overview" className="relative scroll-mt-24 overflow-hidden pt-32 sm:pt-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-center text-center">
          {/* organizer line — editorial, professional */}
          <Reveal>
            <p className="flex items-center gap-4 text-[11px] font-bold uppercase tracking-[0.3em] text-slate-500">
              <span className="hidden h-px w-10 bg-white/15 sm:block" />
              Organized by SOET, AIKTC • In collaboration with e-Yantra, IIT Bombay
              <span className="hidden h-px w-10 bg-white/15 sm:block" />
            </p>
          </Reveal>

          {/* announcement pill */}
          <Reveal delay={60}>
            <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand">
              <Zap className="h-3.5 w-3.5 fill-brand" />
              Limited Batch • Official AIKTC Certificate Included
            </span>
          </Reveal>

          {/* headline with serif-italic accent */}
          <Reveal delay={120}>
            <h1 className="balance mt-8 max-w-4xl font-display text-[2.75rem] font-bold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
              3-Day Robotics &amp;{" "}
              <span className="serif-accent bg-gradient-to-r from-accent to-brand bg-clip-text text-transparent">
                Electronics Workshop
              </span>
            </h1>
          </Reveal>

          <Reveal delay={200}>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
              Don&apos;t just watch tutorials — solder real hardware, master 3D CAD, and
              drive home the RC car you built from scratch.
            </p>
          </Reveal>

          {/* event meta strip */}
          <Reveal delay={260}>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-semibold text-slate-300">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-accent" />
                {fmtDate(KICKOFF)} — 3 Days
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock className="h-4 w-4 text-accent" />
                9:00 AM – 5:00 PM
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-accent" />
                SOET, AIKTC Campus, New Panvel
              </span>
            </div>
          </Reveal>

          {/* floating visual with 3D tilt */}
          <Reveal delay={320} className="mt-12 w-full max-w-2xl">
            <div
              ref={tiltRef}
              onMouseMove={onMove}
              onMouseLeave={() => setTilt({ x: 0, y: 0 })}
              className="relative [perspective:1200px]"
            >
              <div className="absolute inset-0 -z-10 scale-90 rounded-full bg-gradient-to-r from-accent/20 via-violet-500/15 to-brand/15 blur-[70px]" />
              <div
                className="relative overflow-hidden rounded-[1.75rem] border border-white/10 shadow-[0_40px_90px_rgba(0,0,0,0.6)] transition-transform duration-200 ease-out will-change-transform"
                style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
              >
                <img
                  src="/images/hero-rc-car.webp"
                  alt="DIY RC car floating above a rock pedestal with chromatic rim lighting"
                  className="aspect-[16/10] w-full object-cover"
                  width={1200}
                  height={750}
                  fetchPriority="high"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/50 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
                  <span className="glass rounded-full px-3 py-1.5 text-[11px] font-bold text-accent">
                    ESP32 • Soldered by you
                  </span>
                  <span className="glass rounded-full px-3 py-1.5 text-[11px] font-bold text-brand">
                    RC Car — Yours to keep
                  </span>
                </div>
              </div>

              {/* floating chips */}
              <div className="glass absolute -left-2 top-6 hidden animate-float items-center gap-2 rounded-2xl px-3.5 py-2.5 sm:flex">
                <span className="font-display text-lg font-bold text-white">12+</span>
                <span className="text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-400">
                  Components
                  <br />
                  in every kit
                </span>
              </div>
              <div
                className="glass absolute -right-2 bottom-14 hidden animate-float items-center gap-2 rounded-2xl px-3.5 py-2.5 sm:flex"
                style={{ animationDelay: "1.4s" }}
              >
                <Trophy className="h-5 w-5 text-brand" />
                <span className="text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-300">
                  Mystery Box
                  <br />
                  trophies
                </span>
              </div>

              {/* pedestal shadow line */}
              <div className="mx-auto mt-5 h-px w-2/3 bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
            </div>
          </Reveal>

          {/* countdown — Egress style DD : HH : MM : SS */}
          <Reveal delay={400}>
            <div className="mt-14">
              <p className="micro-label flex items-center justify-center gap-2 text-slate-500">
                <CalendarDays className="h-3.5 w-3.5 text-accent" />
                Kickoff in — {fmtDate(KICKOFF)} • 9:00 AM
              </p>
              <div className="mt-5 flex items-start justify-center">
                {units.map((u, i) => (
                  <div key={u.label} className="flex items-start">
                    <div className="flex flex-col items-center px-2 sm:px-4">
                      <span className="font-mono text-5xl font-bold tabular-nums tracking-tight text-white sm:text-7xl">
                        {u.value}
                      </span>
                      <span className="micro-label mt-3 text-slate-500">{u.label}</span>
                    </div>
                    {i < units.length - 1 && (
                      <span className="mt-1 font-mono text-4xl font-bold text-slate-700 sm:mt-2 sm:text-6xl">
                        :
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          {/* seat availability — urgency bar + live activity (no counts shown) */}
          <Reveal delay={480}>
            <div className="mt-12 w-full max-w-md">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-brand/40 bg-brand/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand animate-blink" />
                  Filling Fast
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Limited spots
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10 shadow-[0_0_18px_rgba(255,179,0,0.25)]">
                <div
                  className="bar-stripes h-full rounded-full bg-brand transition-all duration-1000 ease-out"
                  style={{ width: `${(claimed / TOTAL_TEAMS) * 100}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs text-slate-400">
                Only a <span className="font-bold text-brand">few team spots left</span> —
                kits are allocated first-come, first-served.
              </p>
              <LiveTicker />
            </div>
          </Reveal>

          {/* CTAs */}
          <Reveal delay={560}>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              {team ? (
                <a
                  href="#register"
                  className="group inline-flex items-center gap-2 rounded-full border border-accent/60 px-7 py-4 text-[15px] font-extrabold text-accent transition hover:-translate-y-0.5 hover:bg-accent/10"
                >
                  <Ticket className="h-4.5 w-4.5" />
                  View My Team Pass — {team.teamName}
                </a>
              ) : (
                <a
                  href="#register"
                  className="btn-shine group inline-flex items-center gap-2 rounded-full bg-brand px-7 py-4 text-[15px] font-extrabold text-obsidian transition hover:-translate-y-0.5 hover:bg-brand-soft"
                >
                  Register Your Team (₹600 for 4)
                  <ArrowRight className="h-4.5 w-4.5 transition-transform group-hover:translate-x-1" />
                </a>
              )}
              <a
                href="#roadmap"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 px-7 py-4 text-[15px] font-bold text-white transition hover:border-accent/60 hover:text-accent"
              >
                Explore the 3-Day Build
              </a>
            </div>
          </Reveal>

          {/* trust strip */}
          <Reveal delay={640}>
            <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              {TRUST.map((t, i) => (
                <li key={t} className="flex items-center gap-3">
                  {i > 0 && <span className="h-1 w-1 rounded-full bg-slate-700" />}
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>

          {/* live viewers + social proof */}
          <Reveal delay={720}>
            <div className="mt-8 flex flex-col items-center gap-3">
              <LiveViewers />
              <p className="inline-flex items-center gap-2 text-sm text-slate-400">
                <Users className="h-4 w-4 text-accent" />
                In collaboration with e-Yantra, IIT Bombay — trusted by{" "}
                <span className="font-bold text-white">6,000+ teams</span> across{" "}
                <span className="font-bold text-white">100+ countries</span>
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

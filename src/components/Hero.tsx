import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Ticket,
  Trophy,
  Zap,
} from "lucide-react";
import { gsap } from "gsap";
import { animate } from "animejs";
import { COMMUNITY_WHATSAPP_URL, KICKOFF, TOTAL_TEAMS, fmtDate } from "../data/workshop";
import { useCountdown, useSeats } from "../hooks";
import { useTeamPassRecord } from "../context/TeamPassProvider";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { safeCommunityUrl, useRegistrationWindow } from "../lib/registrationWindow";

const pad = (n: number) => String(n).padStart(2, "0");

const TRUST = [
  "Zero Prerequisites",
  "Take-Home RC Car & 12+ Parts",
  "Snacks Across the Workshop",
  "Mystery Box Trophies",
];

export default function Hero() {
  const { days, hours, mins, secs } = useCountdown(KICKOFF);
  const { claimed } = useSeats();
  const { record: team } = useTeamPassRecord();
  const reduced = useReducedMotion();
  const regWindow = useRegistrationWindow();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const communityLink = safeCommunityUrl(regWindow.communityUrl || COMMUNITY_WHATSAPP_URL);

  useEffect(() => {
    if (!regWindow.closed || !regWindow.opensAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [regWindow.closed, regWindow.opensAt]);

  const openTargetMs = regWindow.opensAt ? new Date(regWindow.opensAt).getTime() : NaN;
  const openRemaining =
    regWindow.closed && Number.isFinite(openTargetMs) && openTargetMs > nowMs
      ? openTargetMs - nowMs
      : 0;
  const openUnits = [
    { value: pad(Math.floor(openRemaining / 86400000)), label: "Days" },
    { value: pad(Math.floor((openRemaining % 86400000) / 3600000)), label: "Hours" },
    { value: pad(Math.floor((openRemaining % 3600000) / 60000)), label: "Mins" },
    { value: pad(Math.floor((openRemaining % 60000) / 1000)), label: "Secs" },
  ];

  /* GSAP timeline entrance for the hero column (above-the-fold content). */
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reduced || !contentRef.current) return;
    const children = Array.from(contentRef.current.children).filter(
      (node): node is HTMLElement => node instanceof HTMLElement
    );
    children.forEach((c) => {
      c.style.opacity = "0";
      c.style.transform = "translateY(40px)";
    });
    const tl = gsap.timeline();
    tl.to(children, {
      opacity: 1,
      y: 0,
      duration: 0.8,
      stagger: 0.18,
      ease: "power3.out",
    });
    return () => {
      tl.kill();
    };
  }, [reduced]);

  /* interactive 3D tilt — echoes the floating hero visual */
  const tiltRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const onMove = (e: React.MouseEvent) => {
    const r = tiltRef.current?.getBoundingClientRect();
    if (!r) return;
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: -py * 9, y: px * 13 });
  };

  /* GSAP scroll parallax on the hero visual */
  useEffect(() => {
    if (reduced || !tiltRef.current) return;
    const ctx = gsap.context(() => {
      gsap.to(tiltRef.current, {
        y: 60,
        ease: "none",
        scrollTrigger: {
          trigger: "#overview",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
    });
    return () => ctx.revert();
  }, [reduced]);

  const units = [
    { value: pad(days), label: "Days" },
    { value: pad(hours), label: "Hours" },
    { value: pad(mins), label: "Mins" },
    { value: pad(secs), label: "Secs" },
  ];

  const revealStyle = { opacity: reduced ? 1 : 0 };

  return (
    <section id="overview" className="relative scroll-mt-24 overflow-hidden pt-32 sm:pt-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div ref={contentRef} className="flex flex-col items-center text-center">
          {/* organizer line — compact, balanced, legible */}
          <div style={revealStyle}>
            <div className="flex flex-col items-center gap-1.5 text-center">
              <p className="flex items-center justify-center gap-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-leaf sm:text-xs">
                <span className="hidden h-px w-8 bg-leaf/35 sm:block" />
                <span>Elite Club • Dept. of ECS</span>
                <span className="hidden h-px w-8 bg-leaf/35 sm:block" />
              </p>
              <p className="max-w-md text-balance text-xs font-semibold tracking-[0.04em] text-ink/75 sm:max-w-none sm:text-[13px]">
                Anjuman-I-Islam’s Kalsekar Technical Campus
              </p>
            </div>
          </div>

          {/* announcement pill */}
          <div style={revealStyle}>
            <span className="mt-6 inline-flex items-center gap-2 -rotate-1 sticker px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#0B1020]">
              <Zap className="h-3.5 w-3.5 fill-[#0B1020] text-[#0B1020]" />
              Limited Batch • Engineer Mode 2.0 Certificate Included
            </span>
          </div>

          {/* headline with serif-italic accent */}
          <div style={revealStyle}>
            <h1 className="balance mt-8 max-w-4xl font-display text-4xl font-black leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-7xl">
              <span className="serif-accent bg-gradient-to-r from-[#F5C518] via-[#22D3EE] to-[#A78BFA] bg-clip-text text-transparent">
                Engineer Mode 2.0
              </span>
            </h1>
          </div>

          <div style={revealStyle}>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink/60 sm:text-lg">
              Learn to build • Build to create
            </p>
          </div>

          {/* event meta strip */}
          <div style={revealStyle}>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-semibold text-ink/60">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-leaf" />
                {fmtDate(KICKOFF)} — 3 Days
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock className="h-4 w-4 text-leaf" />
                9:00 AM – 5:00 PM
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-leaf" />
                Anjuman-I-Islam’s Kalsekar Technical Campus
              </span>
            </div>
          </div>

          {/* floating visual with 3D tilt */}
          <div style={revealStyle} className="mt-12 w-full max-w-2xl">
            <div
              ref={tiltRef}
              onMouseMove={onMove}
              onMouseLeave={() => setTilt({ x: 0, y: 0 })}
              className="relative [perspective:1200px]"
            >
              <div
                className="pointer-events-none absolute inset-0 -z-10 scale-95 rounded-full"
                style={{
                  background:
                    "radial-gradient(closest-side, rgba(34, 211, 238, 0.28), rgba(167, 139, 250, 0.18) 50%, rgba(245, 197, 24, 0.10) 75%, transparent)",
                }}
              />
              <div
                className="card-elevate relative overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#050811] transition-transform duration-200 ease-out will-change-transform"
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
                <div className="absolute inset-0 bg-gradient-to-t from-ink/30 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
                  <span className="sticker -rotate-1 px-3 py-1.5 text-[11px] font-extrabold uppercase text-ink">
                    ESP32 • Soldered by you
                  </span>
                  <span className="sticker -rotate-1 px-3 py-1.5 text-[11px] font-extrabold uppercase text-ink">
                    RC Car — Yours to keep
                  </span>
                </div>
              </div>

              {/* floating chips */}
              <div className="sticker -rotate-1 animate-float absolute -left-2 top-6 hidden items-center gap-2 px-3.5 py-2.5 sm:flex">
                <span className="font-display text-lg font-black text-ink">12+</span>
                <span className="text-[10px] font-extrabold uppercase leading-tight tracking-wider text-ink/60">
                  Components
                  <br />
                  in every kit
                </span>
              </div>
              <div
                className="sticker -rotate-1 animate-float absolute -right-2 bottom-14 hidden items-center gap-2 px-3.5 py-2.5 sm:flex"
                style={{ animationDelay: "1.4s" }}
              >
                <Trophy className="h-5 w-5 fill-sun stroke-ink stroke-[1.5px]" />
                <span className="text-[10px] font-extrabold uppercase leading-tight tracking-wider text-ink/60">
                  Mystery Box
                  <br />
                  trophies
                </span>
              </div>

              {/* pedestal shadow line */}
              <div className="mx-auto mt-5 h-px w-2/3 bg-gradient-to-r from-transparent via-leaf/40 to-transparent" />
            </div>
          </div>

          {/* theme line */}
          <div style={revealStyle}>
            <div className="mt-8 text-center">
              <h2 className="font-display text-2xl font-black leading-[1.03] tracking-tight text-ink sm:text-3xl">
                <span className="serif-accent bg-gradient-to-r from-[#F5C518] via-[#22D3EE] to-[#A78BFA] bg-clip-text text-transparent">
                  Theme: Mechatronics
                </span>
              </h2>
              <p className="mt-2 text-sm text-ink/60 sm:text-base">
                Build and compete — design, wire and program a real robot.
              </p>
            </div>
          </div>

          {/* countdown — Registration Opens In (when Hype Mode + target set) OR Workshop Kickoff */}
          <div style={revealStyle}>
            <div className="mt-14">
              {openRemaining > 0 ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0B1020] bg-[#FF5D5D] px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#0B1020] shadow-[2px_2px_0_#050811]">
                    <Lock className="h-3 w-3" />
                    Registrations Open In
                  </span>
                  <p className="micro-label mt-3 flex items-center justify-center gap-2 text-[#22D3EE]">
                    <Clock className="h-3.5 w-3.5 text-[#22D3EE]" />
                    {new Date(regWindow.opensAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    })}{" "}
                    IST
                  </p>
                  <div className="mt-4 flex items-start justify-center">
                    {openUnits.map((u, i) => (
                      <div key={u.label} className="flex items-start">
                        <div className="flex flex-col items-center px-2 sm:px-4">
                          <span className="font-mono text-4xl font-black tabular-nums tracking-tight text-[#F5C518] sm:text-7xl">
                            {u.value}
                          </span>
                          <span className="micro-label mt-3 text-ink/60">{u.label}</span>
                        </div>
                        {i < openUnits.length - 1 && (
                          <span className="mt-1 font-mono text-3xl font-black text-[#22D3EE] sm:mt-2 sm:text-6xl">
                            :
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p className="micro-label flex items-center justify-center gap-2 text-ink/50">
                    <CalendarDays className="h-3.5 w-3.5 text-leaf" />
                    Kickoff in — {fmtDate(KICKOFF)} • 9:00 AM IST (UTC+05:30)
                  </p>
                  <div className="mt-5 flex items-start justify-center">
                    {units.map((u, i) => (
                      <div key={u.label} className="flex items-start">
                        <div className="flex flex-col items-center px-2 sm:px-4">
                          <span className="font-mono text-4xl font-black tabular-nums tracking-tight text-ink sm:text-7xl">
                            {u.value}
                          </span>
                          <span className="micro-label mt-3 text-ink/50">{u.label}</span>
                        </div>
                        {i < units.length - 1 && (
                          <span className="mt-1 font-mono text-3xl font-black text-pink sm:mt-2 sm:text-6xl">
                            :
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* seat availability — urgency bar + live activity (no counts shown) */}
          <div style={revealStyle}>
            <div className="mt-12 w-full max-w-md">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 -rotate-1 sticker px-3 py-1.5 text-[11px] font-extrabold uppercase text-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf animate-blink" />
                  Filling Fast
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-ink/50">
                  Limited spots
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border-2 border-ink bg-ink/10 shadow-[3px_3px_0_#050811]">
                <div
                  className="bar-stripes h-full rounded-full bg-pink"
                  style={{ width: `${(claimed / TOTAL_TEAMS) * 100}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs text-ink/50">
                Only a <span className="font-extrabold text-[#FF5D5D]">few team spots left</span> —
                kits are allocated first-come, first-served.
              </p>
            </div>
          </div>

          {/* CTAs */}
          <div style={revealStyle}>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              {team ? (
                <a
                  href="#team-pass"
                  className="inline-flex items-center gap-2 border-2 border-ink bg-cream px-7 py-4 text-[15px] font-extrabold text-ink shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
                >
                  <Ticket className="h-4.5 w-4.5 fill-ink" />
                  View My Team Pass — {team.teamName}
                </a>
              ) : (
                <a
                  href="#register"
                  onMouseEnter={(e) => {
                    const icon = e.currentTarget.querySelector("svg");
                    if (icon) animate(icon, { translateX: 4, duration: 250 });
                  }}
                  onMouseLeave={(e) => {
                    const icon = e.currentTarget.querySelector("svg");
                    if (icon) animate(icon, { translateX: 0, duration: 250 });
                  }}
                  className="btn-shine group inline-flex items-center gap-2 rounded-full bg-pink border-2 border-ink px-7 py-4 text-[15px] font-extrabold text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
                >
                  Register Your Team (₹600 for 4)
                  <ArrowRight className="h-4.5 w-4.5 fill-ink" />
                </a>
              )}
              <a
                href="#roadmap"
                className="inline-flex items-center gap-2 border-2 border-ink bg-cream px-7 py-4 text-[15px] font-bold text-ink transition hover:border-pink hover:text-pink"
              >
                Explore the 3-Day Build
              </a>
              {communityLink && (
                <a
                  href={communityLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[54px] items-center gap-2 rounded-full border-2 border-ink bg-[#25D366] px-6 py-3.5 text-[15px] font-extrabold text-[#062b16] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:brightness-110 hover:shadow-[8px_8px_0_#050811]"
                >
                  <MessageCircle className="h-5 w-5 shrink-0" />
                  Join Community
                </a>
              )}
            </div>
          </div>

          {/* trust strip */}
          <div style={revealStyle}>
            <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-ink/50">
              {TRUST.map((t, i) => (
                <li key={t} className="flex items-center gap-3">
                  {i > 0 && <span className="h-1 w-1 rounded-full bg-ink/40" />}
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Highlights: 2-Hour Team Allotment + WhatsApp Group vs Community */}
          <div style={revealStyle} className="mt-8 w-full max-w-3xl">
            <div className="grid grid-cols-1 gap-4 text-left sm:grid-cols-2">
              <div className="rounded-2xl border-2 border-[#22D3EE] bg-[#102436]/95 p-4 shadow-[4px_4px_0_#050811] sm:p-5">
                <span className="inline-flex items-center rounded-full bg-[#22D3EE] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0B1020]">
                  Solo? We Got You
                </span>
                <p className="mt-2.5 text-sm font-extrabold text-[#FFF8E7]">
                  2-Hour Admin Team Allotment
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#FFF8E7]/85">
                  Can&apos;t find teammates within <span className="font-bold text-[#22D3EE]">2 hours</span>?
                  Our admin or working team will contact you to ask if you want to stay solo or join a formed team. Say yes, and your assigned team appears right on your <span className="font-bold text-[#FFF8E7]">Team Pass</span>.
                </p>
              </div>

              <div className="rounded-2xl border-2 border-[#F5C518] bg-[#241E0A]/95 p-4 shadow-[4px_4px_0_#050811] sm:p-5">
                <span className="inline-flex items-center rounded-full bg-[#F5C518] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0B1020]">
                  WhatsApp Groups
                </span>
                <p className="mt-2.5 text-sm font-extrabold text-[#FFF8E7]">
                  Official Group Unlocks on Approval
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#FFF8E7]/85">
                  Your <span className="font-bold text-[#F5C518]">official workshop group link</span>{" "}
                  will be available directly with your <span className="font-bold text-[#FFF8E7]">Team Pass</span>{" "}
                  once admin approves your team. Visitors can join the open community for all updates!
                </p>
              </div>
            </div>
          </div>

          {/* organizer line */}
          <div style={revealStyle}>
            <div className="mt-8 flex flex-col items-center gap-2 text-sm font-medium text-ink/70">
              <p>
                Elite Club • Electronics & Computer Science Engineering • Anjuman-I-Islam’s Kalsekar Technical Campus
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <a
                  href="#visit"
                  className="inline-flex items-center gap-1.5 font-extrabold text-leaf hover:text-pink transition"
                >
                  Plan Your Visit →
                </a>
                <span className="h-1 w-1 rounded-full bg-ink/30" />
                <a
                  href="https://soet.aiktc.ac.in/school-of-engineering/electronics-and-computer-science/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-ink/60 hover:text-leaf transition"
                >
                  Department Info →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

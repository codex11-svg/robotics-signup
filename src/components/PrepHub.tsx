import { useState } from "react";
import { useSpring, animated } from "@react-spring/web";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import {
  BadgeCheck,
  Check,
  ClipboardCheck,
  ExternalLink,
  MessageCircle,
  PartyPopper,
  RefreshCw,
  Share2,
  Users,
} from "lucide-react";
import { CHECKLIST } from "../data/workshop";
import { useLocalStorage } from "../hooks";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { cn } from "../utils/cn";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const WHY_BACK = [
  {
    icon: BadgeCheck,
    title: "Your pass lives here",
    desc: "Your Team Event Pass is saved on this device — come back anytime to view, copy or share it.",
  },
  {
    icon: ClipboardCheck,
    title: "Track your readiness",
    desc: "Tick off the prep list as you go. Progress is saved automatically between visits.",
  },
  {
    icon: Share2,
    title: "Invite in one tap",
    desc: "Share your secure invite link on WhatsApp so friends can claim a seat on your team.",
  },
];

function ChecklistCheck({
  checked,
  reduced,
}: {
  checked: boolean;
  reduced: boolean;
}) {
  const spring = useSpring({
    scale: checked ? 1 : 0,
    config: { tension: 320, friction: 16 },
  });
  if (reduced) {
    return checked ? <Check className="h-3.5 w-3.5 fill-ink" strokeWidth={3.5} /> : null;
  }
  return (
    <animated.span
      style={{ display: "inline-flex", transform: spring.scale.to((s: number) => `scale(${s})`) }}
    >
      <Check className="h-3.5 w-3.5 fill-ink" strokeWidth={3.5} />
    </animated.span>
  );
}

export default function PrepHub() {
  const [done, setDone] = useLocalStorage<string[]>("eyw-checklist", []);
  const [saveNote, setSaveNote] = useState<string | null>("Progress saves automatically");
  const total = CHECKLIST.length;
  const pct = Math.round((done.length / total) * 100);
  const complete = done.length === total;
  const reduced = useReducedMotion();
  const [autoAnimateParent] = useAutoAnimate();

  const toggle = (id: string) => {
    const checked = done.includes(id);
    setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setSaveNote(checked ? "Removed — saved automatically" : "Saved automatically");
    window.setTimeout(() => setSaveNote("Progress saves automatically"), 2200);
  };

  return (
    <section id="prep" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 06 · Student Prep Hub"
          title="Pre-Workshop Readiness Checklist"
          sub="Complete these readiness items before Day 1 and walk in ready to build."
        />

        <div className="mt-14 grid gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          {/* checklist */}
          <Reveal>
            <div ref={autoAnimateParent}>
              <div className="flex items-end justify-between gap-4">
                <p className="font-display font-black text-ink">
                  {done.length}
                  <span className="text-xl text-ink/40">/{total}</span>
                </p>
                <div className="text-right">
                  <p className={cn("micro-label", complete ? "text-pink" : "text-leaf")}>
                    {pct}% Ready for Day 1
                  </p>
                  <p aria-live="polite" className="mt-1 text-[11px] font-extrabold text-ink/50">
                    {saveNote}
                  </p>
                </div>
              </div>
              <div className="mt-4 h-1 w-full bg-ink/10">
                <div
                  className={cn(
                    "h-full transition-all duration-700 ease-out bar-stripes bg-pink border-2 border-ink shadow-[3px_3px_0_#050811]",
                    complete ? "" : ""
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <ul className="mt-4">
                {CHECKLIST.map((item) => {
                  const checked = done.includes(item.id);
                  return (
                    <li key={item.id} className="border-b-2 border-b-ink/20">
                      <button
                        onClick={() => toggle(item.id)}
                        aria-pressed={checked}
                        className="group flex w-full items-center gap-4 py-4 text-left"
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border-2 transition-all duration-300",
                            checked
                              ? "border-leaf bg-leaf text-[#0B1020]"
                              : "border-ink/40 text-transparent group-hover:border-ink"
                          )}
                        >
                          <ChecklistCheck checked={checked} reduced={reduced} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block text-[15px] font-extrabold transition-colors",
                              checked ? "text-ink/40 line-through" : "text-ink"
                            )}
                          >
                            {item.label}
                          </span>
                          {item.hint && (
                            <span className="block text-xs text-ink/40">{item.hint}</span>
                          )}
                        </span>
                        {item.href && (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 p-1 text-ink/40 transition hover:text-pink"
                            aria-label={`Open ${item.label}`}
                          >
                            <ExternalLink className="h-4 w-4 fill-ink" />
                          </a>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {complete && (
                <div className="mt-6 flex animate-pop items-center gap-3 border-t-2 border-t-pink pt-5 bg-ink/5 p-4 rounded-xl shadow-[3px_3px_0_#050811]">
                  <PartyPopper className="h-7 w-7 shrink-0 text-pink" />
                  <div>
                    <p className="font-display font-bold text-ink">You&apos;re Day-1 ready!</p>
                    <p className="text-sm text-ink/50">
                      Checklist complete — see you at the soldering station.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Reveal>

          {/* side column */}
          <div className="flex flex-col gap-10">
            <Reveal delay={120}>
              <div className="border-t-2 border-t-pink pt-7">
                <Users className="h-5 w-5 text-leaf" />
                <h3 className="mt-4 font-display font-black leading-[1.03] text-ink">
                  Need Teammates?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">
                  Form a team of exactly 4. Register the team, then invite teammates with
                  your secure team pass. You approve every teammate before they join.
                </p>
                <a
                  href="#register"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-pink border-2 border-ink px-5 py-3 text-[13px] font-extrabold uppercase tracking-wider text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
                >
                  Register a Team of 4
                </a>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="border-t-2 border-t-ink pt-7">
                <h3 className="flex items-center gap-2 font-display font-black leading-[1.03] text-ink">
                  <MessageCircle className="h-4.5 w-4.5 text-[#25D366]" />
                  Workshop Updates
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">
                  Join the WhatsApp group for schedule changes, kit alerts and
                  teammate coordination.
                </p>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    "Hello! I'd like to join the Engineer Mode 2.0 workshop updates."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 border-2 border-ink bg-cream px-4 py-2.5 text-[13px] font-bold text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-pink hover:text-[#0B1020]"
                >
                  Open WhatsApp Updates
                  <ExternalLink className="h-3.5 w-3.5 fill-ink" />
                </a>
              </div>
            </Reveal>

            <Reveal delay={220}>
              <div className="border-t-2 border-t-ink pt-7">
                <h3 className="flex items-center gap-2 font-display font-black leading-[1.03] text-ink">
                  <RefreshCw className="h-4.5 w-4.5 text-leaf" />
                  Why come back?
                </h3>
                <ul className="mt-6 space-y-6">
                  {WHY_BACK.map((w) => (
                    <li key={w.title} className="flex gap-4">
                      <w.icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-leaf" />
                      <span>
                        <span className="block text-[15px] font-extrabold text-ink">{w.title}</span>
                        <span className="mt-1 block text-sm leading-snug text-ink/60">
                          {w.desc}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

import { useState } from "react";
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

export default function PrepHub() {
  const [done, setDone] = useLocalStorage<string[]>("eyw-checklist", []);
  const [saveNote, setSaveNote] = useState<string | null>("Progress saves automatically");
  const total = CHECKLIST.length;
  const pct = Math.round((done.length / total) * 100);
  const complete = done.length === total;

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
          eyebrow="Student Prep Hub"
          title="Pre-Workshop Readiness Checklist"
          sub="Complete these readiness items before Day 1 and walk in ready to build."
        />

        <div className="mt-14 grid gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          {/* checklist */}
          <Reveal>
            <div>
              <div className="flex items-end justify-between gap-4">
                <p className="font-display text-4xl font-bold text-white">
                  {done.length}
                  <span className="text-xl text-slate-600">/{total}</span>
                </p>
                <div className="text-right">
                  <p className={cn("micro-label", complete ? "text-brand" : "text-accent")}>
                    {pct}% Ready for Day 1
                  </p>
                  <p aria-live="polite" className="mt-1 text-[11px] font-semibold text-slate-500">
                    {saveNote}
                  </p>
                </div>
              </div>
              <div className="mt-4 h-px w-full bg-white/12">
                <div
                  className={cn(
                    "h-px transition-all duration-700 ease-out",
                    complete ? "bg-brand" : "bg-accent"
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <ul className="mt-4">
                {CHECKLIST.map((item) => {
                  const checked = done.includes(item.id);
                  return (
                    <li key={item.id} className="border-b border-white/8">
                      <button
                        onClick={() => toggle(item.id)}
                        aria-pressed={checked}
                        className="group flex w-full items-center gap-4 py-4 text-left"
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-all duration-300",
                            checked
                              ? "border-accent bg-accent text-obsidian"
                              : "border-slate-600 text-transparent group-hover:border-slate-400"
                          )}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block text-[15px] font-semibold transition-colors",
                              checked ? "text-slate-500 line-through" : "text-slate-100"
                            )}
                          >
                            {item.label}
                          </span>
                          {item.hint && (
                            <span className="block text-xs text-slate-500">{item.hint}</span>
                          )}
                        </span>
                        {item.href && (
                          <a
                            href={item.href}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 p-1 text-slate-600 transition hover:text-accent"
                            aria-label={`Open ${item.label}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {complete && (
                <div className="mt-6 flex animate-pop items-center gap-3 border-t border-brand/40 pt-5">
                  <PartyPopper className="h-7 w-7 shrink-0 text-brand" />
                  <div>
                    <p className="font-display font-bold text-white">You&apos;re Day-1 ready!</p>
                    <p className="text-sm text-slate-400">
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
              <div className="border-t border-brand/40 pt-7">
                <Users className="h-5 w-5 text-brand" />
                <h3 className="mt-4 font-display text-xl font-bold text-white">
                  Need Teammates?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Form a team of exactly 4. Register the team, then invite teammates with
                  your secure team pass. You approve every teammate before they join.
                </p>
                <a
                  href="#register"
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-[13px] font-extrabold uppercase tracking-wider text-obsidian transition hover:bg-brand-soft"
                >
                  Register a Team of 4
                </a>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="border-t border-white/12 pt-7">
                <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <MessageCircle className="h-4.5 w-4.5 text-[#25D366]" />
                  Workshop Updates
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Join the WhatsApp group for schedule changes, kit alerts and
                  teammate coordination.
                </p>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    "Hello! I'd like to join the Engineer Mode 2.0 workshop updates."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition hover:border-[#25D366]/60 hover:text-[#25D366]"
                >
                  Open WhatsApp Updates
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </Reveal>

            <Reveal delay={220}>
              <div className="border-t border-white/12 pt-7">
                <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <RefreshCw className="h-4.5 w-4.5 text-accent" />
                  Why come back?
                </h3>
                <ul className="mt-6 space-y-6">
                  {WHY_BACK.map((w) => (
                    <li key={w.title} className="flex gap-4">
                      <w.icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                      <span>
                        <span className="block text-[15px] font-bold text-white">{w.title}</span>
                        <span className="mt-1 block text-sm leading-snug text-slate-400">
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

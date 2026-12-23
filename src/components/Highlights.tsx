import {
  BadgeCheck,
  Car,
  Cpu,
  Cuboid,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const HIGHLIGHTS = [
  {
    icon: BadgeCheck,
    title: "Workshop Certificate",
    desc: "Certificate recognition for completing the Engineer Mode 2.0 build workshop.",
    accent: "text-accent",
  },
  {
    icon: Trophy,
    title: "Compete & Win",
    desc: "Skill-based Mystery Box challenge with trophies — built around what you learn during the workshop.",
    accent: "text-brand",
  },
  {
    icon: Cpu,
    title: "12+ Components",
    desc: "Hands-on sensor fusion kit included in every team box.",
    accent: "text-accent",
  },
  {
    icon: Cuboid,
    title: "Onshape CAD",
    desc: "Learn the fastest growing cloud 3D CAD software — free for students.",
    accent: "text-accent",
  },
  {
    icon: Car,
    title: "Take-Home RC Car & Kit",
    desc: "Keep every single component you build with. The car is yours.",
    accent: "text-brand",
  },
  {
    icon: Sparkles,
    title: "Hardware Prompting",
    desc: "Use AI to create hardware and interface components with confidence.",
    accent: "text-accent",
  },
];

export default function Highlights() {
  const uspList: [LucideIcon, string][] = [
    [Car, "Build and take home a complete RC car"],
    [BadgeCheck, "Receive an Eyantra Lab (IITB Initiative) certificate"],
    [Cuboid, "Learn 3D modelling on Onshape, a leading industry CAD platform"],
    [Trophy, "Compete for trophies and certificates"],
    [Cpu, "Use hardware prompting to create and interface components with AI"],
  ];

  return (
    <section id="kit" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Value Stacking"
          title="What's in your kit"
          sub="Your fixed ₹600 team fee covers the Engineer Mode 2.0 experience for 4 members."
        />

        <Reveal delay={120}>
          <div className="mt-14 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
            <article className="relative h-64 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border border-white/10">
              <img
                src="/images/hero-rc-car.webp"
                alt="RC car built during the workshop"
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-transparent to-transparent" />
              <p className="absolute bottom-5 left-5 font-display text-xl font-bold text-white">Build and take home an RC car</p>
            </article>

            <article className="relative h-64 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border border-white/10">
              <img src="/images/hero-rc-car.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" loading="lazy" decoding="async" />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/70 to-obsidian/40" />
              <div className="relative z-10 flex h-full flex-col justify-between p-6">
                <BadgeCheck className="h-9 w-9 text-accent" />
                <div>
                  <p className="micro-label text-accent">Eyantra Lab</p>
                  <p className="mt-3 font-display text-2xl font-bold text-white">IITB Initiative Certificate</p>
                </div>
              </div>
            </article>

            <article className="relative h-64 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border border-brand/20">
              <img src="/images/soldering.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" loading="lazy" decoding="async" />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/70 to-obsidian/40" />
              <div className="relative z-10 flex h-full flex-col justify-between p-6">
                <Cuboid className="h-9 w-9 text-brand" />
                <div>
                  <p className="font-display text-2xl font-bold text-white">Learn 3D Modelling with Onshape</p>
                  <p className="mt-2 text-sm text-slate-400">Fastest growing CAD platform among industries</p>
                </div>
              </div>
            </article>

            <article className="relative h-64 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border border-white/10">
              <img src="/images/hero-rc-car.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" loading="lazy" decoding="async" />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/70 to-obsidian/40" />
              <div className="relative z-10 flex h-full flex-col justify-between p-6">
                <Trophy className="h-9 w-9 text-brand" />
                <div>
                  <p className="font-display text-2xl font-bold text-white">Compete and Win Trophies and Certificates</p>
                </div>
              </div>
            </article>

            <article className="relative h-64 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border border-accent/20">
              <img src="/images/soldering.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" loading="lazy" decoding="async" />
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/70 to-obsidian/40" />
              <div className="relative z-10 flex h-full flex-col justify-between p-6">
                <Cpu className="h-9 w-9 text-accent" />
                <div>
                  <p className="font-display text-2xl font-bold text-white">Hardware Prompting</p>
                  <p className="mt-2 text-sm text-slate-400">Use AI to design and interface real hardware.</p>
                </div>
              </div>
            </article>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map((h, i) => (
            <Reveal key={h.title} delay={(i % 3) * 100}>
              <div className="group border-t border-white/12 pt-6">
                <h.icon className={`h-5 w-5 ${h.accent}`} />
                <h3 className="mt-4 font-display text-lg font-bold text-white">{h.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{h.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={180}>
          <ul className="mt-12 divide-y divide-white/8 border-y border-white/10">
            {uspList.map(([Icon, detail]) => (
              <li key={detail} className="flex items-center gap-4 py-4">
                <Icon className="h-5 w-5 shrink-0 text-accent" />
                <span className="text-sm font-semibold text-slate-200">{detail}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

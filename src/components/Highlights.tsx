import {
  BadgeCheck,
  Car,
  Coffee,
  Cpu,
  Cuboid,
  Trophy,
} from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const HIGHLIGHTS = [
  {
    icon: BadgeCheck,
    title: "AIKTC Certificate",
    desc: "Official certificate from SOET, AIKTC in collaboration with e-Yantra, IIT Bombay — boost your resume & LinkedIn.",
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
    icon: Coffee,
    title: "Zero Stress, All Energy",
    desc: "Zero prerequisites required, beginner-friendly mentors, and refreshments included across all 3 days.",
    accent: "text-accent",
  },
];

export default function Highlights() {
  return (
    <section id="kit" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Value Stacking"
          title="What's in your kit"
          sub="Everything below is included in your ₹150 registration. No hidden costs, no rental returns — it all goes home with you."
        />

        <Reveal delay={120}>
          <div className="mt-14 overflow-hidden rounded-[1.75rem] border border-white/10">
            <img
              src="/images/soldering.webp"
              alt="Hands soldering a circuit board during the workshop"
              className="h-52 w-full object-cover sm:h-64"
              width={1400}
              height={560}
              loading="lazy"
              decoding="async"
            />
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
      </div>
    </section>
  );
}

import { BadgeCheck, Car, Cpu, Cuboid, Trophy } from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const KIT_CARDS = [
  {
    icon: Car,
    image: "/images/hero-rc-car.webp",
    alt: "RC car built during the workshop",
    title: "Take-Home RC Car",
    desc: "Build it, drive it, and take every component home.",
    accent: "text-brand",
  },
  {
    icon: BadgeCheck,
    image: "/images/hero-rc-car.webp",
    alt: "Certificate recognition for workshop completion",
    title: "IITB e-Yantra Lab Initiative Certificate",
    desc: "Verified recognition for completing the Engineer Mode 2.0 build.",
    accent: "text-accent",
  },
  {
    icon: Cuboid,
    image: "/images/soldering.webp",
    alt: "3D modelling session in progress",
    title: "Onshape CAD Modelling",
    desc: "Design your RC car chassis in industry-leading cloud CAD.",
    accent: "text-accent",
  },
  {
    icon: Trophy,
    image: "/images/hero-rc-car.webp",
    alt: "Teams competing in the Mystery Box challenge",
    title: "Mystery Box Trophies",
    desc: "Compete for podium recognition at the Test & Challenge.",
    accent: "text-brand",
  },
  {
    icon: Cpu,
    image: "/images/soldering.webp",
    alt: "Hardware prompting with AI components",
    title: "Hardware Prompting",
    desc: "Use AI to design and interface real hardware components.",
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
          sub="Your fixed ₹600 team fee covers the Engineer Mode 2.0 experience for 4 members."
        />

        <Reveal delay={120}>
          <div className="mt-14 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
            {KIT_CARDS.map((item, i) => (
              <article
                key={item.title}
                className="relative h-72 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border border-white/10"
              >
                <img
                  src={item.image}
                  alt={item.alt}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/75 to-obsidian/30" />
                <div className="relative z-10 flex h-full flex-col justify-between p-6">
                  <item.icon className={`h-9 w-9 ${item.accent}`} />
                  <div>
                    <p className="micro-label text-accent">Kit {i + 1} of 5</p>
                    <h3 className="mt-2 font-display text-2xl font-bold leading-tight text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-300">{item.desc}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
import { BadgeCheck, Car, Cpu, Cuboid, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import SectionHeading from "./SectionHeading";
import { cardMotionProps } from "../lib/motionHelpers";
import { cn } from "../utils/cn";
import { IMG } from "../assets/images";

/* Color rotation matching theme palette: Green, Tangerine, Yellow, Green, Tangerine */
const KIT_CARDS = [
  {
    icon: Car,
    image: IMG.arena,
    alt: "RC car racing arena during the workshop",
    title: "Take-Home RC Car",
    desc: "Build it, drive it, and take every component home.",
    tone: "green" as const,
  },
  {
    icon: BadgeCheck,
    image: IMG.mentor,
    alt: "Mentors guiding teams for certified workshop completion",
    title: "IITB e-Yantra Lab Initiative Certificate",
    desc: "Verified recognition for completing the Engineer Mode 2.0 build.",
    tone: "accent" as const,
  },
  {
    icon: Cuboid,
    image: IMG.multimeter,
    alt: "Electronics testing and circuit benchwork in progress",
    title: "Onshape CAD Modelling",
    desc: "Design your RC car chassis in industry-leading cloud CAD.",
    tone: "sun" as const,
  },
  {
    icon: Trophy,
    image: IMG.trophy,
    alt: "Trophies for teams competing in the Mystery Box challenge",
    title: "Mystery Box Trophies",
    desc: "Compete for podium recognition at the Test & Challenge.",
    tone: "coral" as const,
  },
  {
    icon: Cpu,
    image: IMG.robotArm,
    alt: "Hardware prompting with AI and robotic arm components",
    title: "Hardware Prompting",
    desc: "Use AI to design and interface real hardware components.",
    tone: "violet" as const,
  },
];

const CARD_STYLES = {
  green: {
    article: "bg-[#10B981] text-[#0B1020] shadow-[6px_6px_0_#050811]",
    gradient: "from-[#10B981]/45",
    badge: "bg-[#0B1020] text-[#10B981]",
    title: "text-[#0B1020]",
    desc: "text-[#0B1020]/85",
  },
  accent: {
    article: "bg-[#F5C518] text-[#0B1020] shadow-[6px_6px_0_#050811]",
    gradient: "from-[#F5C518]/45",
    badge: "bg-[#0B1020] text-[#F5C518]",
    title: "text-[#0B1020]",
    desc: "text-[#0B1020]/85",
  },
  sun: {
    article: "bg-[#22D3EE] text-[#0B1020] shadow-[6px_6px_0_#050811]",
    gradient: "from-[#22D3EE]/45",
    badge: "bg-[#0B1020] text-[#22D3EE]",
    title: "text-[#0B1020]",
    desc: "text-[#0B1020]/85",
  },
  coral: {
    article: "bg-[#FF5D5D] text-[#0B1020] shadow-[6px_6px_0_#050811]",
    gradient: "from-[#FF5D5D]/45",
    badge: "bg-[#0B1020] text-[#FFF8E7]",
    title: "text-[#0B1020]",
    desc: "text-[#0B1020]/90",
  },
  violet: {
    article: "bg-[#A78BFA] text-[#0B1020] shadow-[6px_6px_0_#050811]",
    gradient: "from-[#A78BFA]/45",
    badge: "bg-[#0B1020] text-[#FFF8E7]",
    title: "text-[#0B1020]",
    desc: "text-[#0B1020]/90",
  },
} as const;

export default function Highlights() {
  return (
    <section id="kit" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 03 · Value Stacking"
          title="What's in your kit"
          sub="Your fixed ₹600 team fee covers the Engineer Mode 2.0 experience for 4 members."
        />

        <div className="mt-14 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
          {KIT_CARDS.map((item, i) => {
            const s = CARD_STYLES[item.tone];
            return (
              <motion.article
                key={item.title}
                {...cardMotionProps()}
                className={cn(
                  "group relative flex w-[82vw] max-w-[340px] shrink-0 snap-start flex-col overflow-hidden rounded-[1.75rem] border-2 border-ink card-elevate",
                  s.article
                )}
              >
                <div className="relative h-44 w-full overflow-hidden border-b-2 border-ink">
                  <img
                    src={item.image}
                    alt={item.alt}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                  <div
                    className={cn(
                      "pointer-events-none absolute inset-0 bg-gradient-to-t to-transparent",
                      s.gradient
                    )}
                  />
                  <div
                    className={cn(
                      "absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl border-2 border-ink shadow-[3px_3px_0_#050811] icon-square",
                      s.badge
                    )}
                  >
                    <item.icon className="h-6 w-6" />
                  </div>
                  <span
                    className={cn(
                      "absolute bottom-3 right-3 rounded-full border-2 border-ink px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.2em] shadow-[2px_2px_0_#050811]",
                      s.badge
                    )}
                  >
                    Kit {i + 1} of 5
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <h3 className={cn("font-display text-xl font-black leading-[1.08]", s.title)}>
                    {item.title}
                  </h3>
                  <p className={cn("mt-2 text-sm leading-relaxed", s.desc)}>
                    {item.desc}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

import { BadgeCheck, Car, Cpu, Cuboid, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import SectionHeading from "./SectionHeading";
import { cardMotionProps } from "../lib/motionHelpers";
import { cn } from "../utils/cn";

const KIT_CARDS = [
  {
    icon: Car,
    image: "/images/hero-rc-car.webp",
    alt: "RC car built during the workshop",
    title: "Take-Home RC Car",
    desc: "Build it, drive it, and take every component home.",
    accent: "text-leaf",
  },
  {
    icon: BadgeCheck,
    image: "/images/hero-rc-car.webp",
    alt: "Certificate recognition for workshop completion",
    title: "IITB e-Yantra Lab Initiative Certificate",
    desc: "Verified recognition for completing the Engineer Mode 2.0 build.",
    accent: "text-pink",
  },
  {
    icon: Cuboid,
    image: "/images/soldering.webp",
    alt: "3D modelling session in progress",
    title: "Onshape CAD Modelling",
    desc: "Design your RC car chassis in industry-leading cloud CAD.",
    accent: "text-pink",
  },
  {
    icon: Trophy,
    image: "/images/hero-rc-car.webp",
    alt: "Teams competing in the Mystery Box challenge",
    title: "Mystery Box Trophies",
    desc: "Compete for podium recognition at the Test & Challenge.",
    accent: "text-leaf",
  },
  {
    icon: Cpu,
    image: "/images/soldering.webp",
    alt: "Hardware prompting with AI components",
    title: "Hardware Prompting",
    desc: "Use AI to design and interface real hardware components.",
    accent: "text-pink",
  },
];

export default function Highlights() {
  return (
    <section id="kit" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 03 · Value Stacking"
          title="What's in your kit"
          sub="Your fixed ₹600 team fee covers the Engineer Mode 2.0 experience for 4 members."
        />

        <div className="mt-14 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
          {KIT_CARDS.map((item, i) => (
            <motion.article
              key={item.title}
              {...cardMotionProps()}
              className="relative h-72 w-[82vw] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#0c2b1b] card-elevate"
            >
              <img
                src={item.image}
                alt={item.alt}
                className="absolute inset-0 h-full w-full object-cover opacity-40"
                loading="lazy"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-cream via-cream/60 to-cream/0" />
              <div className="relative z-10 flex h-full flex-col justify-between p-6">
                <div className={cn(
                  "p-2 rounded-lg border-2 border-ink shadow-[2px_2px_0_#0c2b1b] text-ink icon-square",
                  item.accent === "text-leaf" ? "bg-leaf" : "bg-pink"
                )}>
                  <item.icon className="h-9 w-9" />
                </div>
                <div>
                  <p className="micro-label text-leaf">Kit {i + 1} of 5</p>
                  <h3 className="mt-2 font-display font-black leading-[1.03] text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-ink/60">{item.desc}</p>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

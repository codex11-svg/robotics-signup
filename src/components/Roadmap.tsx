import { CircuitBoard, Cuboid, Trophy } from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const STEPS = [
  {
    num: "01",
    icon: CircuitBoard,
    title: "Electronics Core",
    level: "Beginner",
    desc: "Soldering, serial protocols, sensor fusion",
    detail:
      "You start with a blank PCB and end Day 1 with a working ESP board you soldered yourself.",
  },
  {
    num: "02",
    icon: Cuboid,
    title: "Mechanical Core",
    level: "Builder",
    desc: "Onshape 3D CAD, inverse kinematics",
    detail:
      "Design your machine in the cloud, then teach it to move with real motion math.",
  },
  {
    num: "03",
    icon: Trophy,
    title: "Test & Challenge",
    level: "Competing Engineer",
    desc: "Custom RC car build, Mystery Box arena, trophies",
    detail: "Assemble, drive, and compete — then take the car and the trophy home.",
  },
];

export default function Roadmap() {
  return (
    <section id="roadmap" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 01 · The Build Journey"
          title="From beginner to competing engineer in 3 days"
          sub="A deliberate progression — every day builds on the last, and every skill lands in the final arena."
        />

        <div className="mt-16 grid gap-12 md:grid-cols-3 md:gap-10">
          {STEPS.map((s, i) => (
            <Reveal key={s.num} delay={i * 120}>
              <article className="group border-t-2 border-t-ink pt-8">
                <div className="flex items-center justify-between">
                  <span className="font-display font-black text-ink/10 transition-colors duration-300 group-hover:text-pink/30">
                    {s.num}
                  </span>
                  <div className="p-1.5 rounded-md bg-leaf border-2 border-ink shadow-[2px_2px_0_#0c2b1b] text-leaf icon-square hover:-rotate-6">
                    <s.icon className="h-5 w-5" />
                  </div>
                </div>
                <p className="micro-label mt-6 text-leaf">{s.level}</p>
                <h3 className="mt-2 font-display font-black leading-[1.03] text-ink">{s.title}</h3>
                <p className="mt-2 text-sm font-extrabold text-pink">{s.desc}</p>
                <p className="mt-3 text-sm leading-relaxed text-ink/60">{s.detail}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

import {
  ExternalLink,
  Handshake,
  Cpu,
  Wrench,
} from "lucide-react";
import { motion } from "framer-motion";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { cardMotionProps } from "../lib/motionHelpers";

const PILLARS = [
  {
    icon: Cpu,
    title: "Mechatronics Community",
    desc: "Elite Club brings robotics, electronics and intelligent hardware together through hands-on engineering.",
  },
  {
    icon: Wrench,
    title: "Build-First Learning",
    desc: "The workshop emphasizes practical lab skills, rapid prototyping and real team challenges.",
  },
  {
    icon: Handshake,
    title: "Elite Club (ECS, AIKTC)",
    desc: "Organized by Elite Club at the Electronics & Computer Science Engineering Department, Anjuman-I-Islam’s Kalsekar Technical Campus, for students who want to learn, build and create.",
  },
];

export default function Organizer() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 04 · About the Organizers"
          title={
            <>
              Organized by{" "}
              <span className="serif-accent bg-gradient-to-r from-leaf to-pink bg-clip-text text-transparent">
                Elite Club (ECS, AIKTC)
              </span>
            </>
          }
          sub="Elite Club (ECS, AIKTC) is a mechatronics and robotics community focused on learning through real hardware, CAD, embedded systems and competitive builds."
        />

        <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
          {PILLARS.map((p) => (
            <motion.div key={p.title} {...cardMotionProps()}>
              <div className="group border-t-2 border-t-ink pt-7">
                <div className="p-1.5 rounded-md bg-leaf border-2 border-ink shadow-[2px_2px_0_#050811] text-leaf icon-square">
                  <p.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display font-black leading-[1.03] text-ink">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/60">{p.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mt-14 flex flex-col items-center justify-between gap-5 border-t-2 border-t-ink pt-8 lg:flex-row">
            <p className="flex items-center gap-2.5 text-sm text-ink/50">
              <Handshake className="h-4.5 w-4.5 shrink-0 text-leaf" />
              <span>
                <span className="serif-accent text-base text-ink">
                  “Learn to build • Build to create”
                </span>
              </span>
            </p>
            <a
              href="#register"
              className="inline-flex shrink-0 items-center gap-2 border-2 border-ink bg-cream px-5 py-2.5 text-[12px] font-extrabold uppercase tracking-[0.16em] text-ink shadow-[3px_3px_0_#050811] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811] hover:bg-pink hover:text-[#0B1020]"
            >
              Register for Engineer Mode
              <ExternalLink className="h-3.5 w-3.5 fill-ink" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

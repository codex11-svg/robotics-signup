import {
  ExternalLink,
  Handshake,
  Cpu,
  Wrench,
} from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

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
      title: "Elite Club • Electronics & Computer Science Engineering",
      desc: "Organized by Elite Club at the Electronics & Computer Science Engineering Department, Anjuman Islam Kalsekar Technical Campus, for students who want to learn, build and create.",
    },
];

export default function Organizer() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="About the Organizers"
          title={
            <>
              Organized by{" "}
              <span className="serif-accent bg-gradient-to-r from-accent to-brand bg-clip-text text-transparent">
                Elite Club (SoET)
              </span>
            </>
          }
          sub="Elite Club • Electronics & Computer Science Engineering • Anjuman Islam Kalsekar Technical Campus is a mechatronics and robotics community focused on learning through real hardware, CAD, embedded systems and competitive builds."
        />

        <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} delay={i * 120}>
              <div className="group border-t border-white/12 pt-7">
                <p.icon className="h-6 w-6 text-accent transition-transform duration-300 group-hover:-translate-y-1" />
                <h3 className="mt-4 font-display text-lg font-bold text-white">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{p.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mt-14 flex flex-col items-center justify-between gap-5 border-t border-white/10 pt-8 lg:flex-row">
            <p className="flex items-center gap-2.5 text-sm text-slate-400">
              <Handshake className="h-4.5 w-4.5 shrink-0 text-accent" />
              <span>
                <span className="serif-accent text-base text-slate-200">
                  “Learn to build - Build to create”
                </span>
              </span>
            </p>
            <a
              href="#register"
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-accent/60 hover:text-accent"
            >
              Register for Engineer Mode
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

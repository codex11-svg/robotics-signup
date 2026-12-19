import {
  Award,
  ExternalLink,
  GraduationCap,
  Handshake,
  Lightbulb,
} from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const STATS = [
  { value: "2011", label: "Established" },
  { value: "630+", label: "Students" },
  { value: "10+", label: "Programmes (UG + PG)" },
  { value: "150", label: "Years of Anjuman-I-Islam Trust" },
];

const PILLARS = [
  {
    icon: Lightbulb,
    title: "Industry-Ready Graduates",
    desc: "Learner-centric academics with modern infrastructure, well-equipped labs and research-oriented activities.",
  },
  {
    icon: Award,
    title: "Certificates by AIKTC",
    desc: "Official certificates issued by SOET, AIKTC in collaboration with e-Yantra, IIT Bombay — co-branded for your resume.",
  },
  {
    icon: GraduationCap,
    title: "Mentored by e-Yantra",
    desc: "Project-Based Learning mentored by e-Yantra, IIT Bombay experts in embedded systems, robotics and CAD.",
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
                SOET, AIKTC
              </span>
            </>
          }
          sub="The School of Engineering and Technology, Anjuman-I-Islam's Kalsekar Technical Campus — an autonomous institute in New Panvel, Navi Mumbai, approved by AICTE and affiliated with the University of Mumbai, under the 150-year-old Anjuman-I-Islam Trust."
        />

        <Reveal delay={120}>
          <div className="mt-14 grid grid-cols-2 gap-x-8 gap-y-10 lg:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="border-t border-white/12 pt-6">
                <p className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
                  {s.value}
                </p>
                <p className="micro-label mt-3 text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </Reveal>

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
                  “Learn while you compete — compete while you learn.”
                </span>{" "}
                — in collaboration with e-Yantra, IIT Bombay
              </span>
            </p>
            <a
              href="https://soet.aiktc.ac.in"
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:border-accent/60 hover:text-accent"
            >
              soet.aiktc.ac.in
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

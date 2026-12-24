import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { IMG } from "../assets/images";

const PATHS = [
  {
    num: "01",
    kind: "Teams",
    img: IMG.mentor,
    imgAlt: "Mentor guiding students at a workbench",
    title: "Form your team.",
    desc: "Register with your team of 4. One form, one pass, one kit — everyone builds together.",
    cta: "Register a team",
  },
  {
    num: "02",
    kind: "Solo",
    img: IMG.esp,
    imgAlt: "ESP32 electronics kit",
    title: "Fly solo, invite later.",
    desc: "Register alone today, share your secure invite link, and approve every teammate yourself.",
    cta: "Register solo",
  },
  {
    num: "03",
    kind: "Invited",
    img: IMG.cad,
    imgAlt: "3D CAD design",
    title: "Claim your seat.",
    desc: "Received an invite link from a teammate? Enter your details and send your join request.",
    cta: "I have an invite",
  },
];

export default function JoinPaths() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Three ways to join"
          title={
            <>
              Pick your <span className="serif-accent text-leaf">path.</span>
            </>
          }
          sub="However you arrive, the build is the same. Choose the path that fits you — you can switch gears anytime before Day 1."
        />

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {PATHS.map((p, i) => (
            <Reveal key={p.num} delay={i * 120}>
              <article className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream shadow-[6px_6px_0_#0C2B1B] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[9px_9px_0_#0C2B1B]">
                <div className="overflow-hidden border-b-2 border-ink">
                  <img
                    src={p.img}
                    alt={p.imgAlt}
                    className="h-44 w-full object-cover transition-transform duration-700 group-hover:scale-110"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="flex flex-1 flex-col p-7">
                  <p className="micro-label text-leaf">▼ {p.num} / {p.kind}</p>
                  <h3 className="mt-3 font-display text-2xl font-black leading-tight text-ink">
                    {p.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm font-medium leading-relaxed text-ink/60">
                    {p.desc}
                  </p>
                  <a
                    href="#register"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.14em] text-ink transition-colors hover:text-leaf"
                  >
                    {p.cta}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </a>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

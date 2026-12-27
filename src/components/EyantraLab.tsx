import { Award, ShieldCheck, Star } from "lucide-react";
import { motion } from "framer-motion";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { cardMotionProps } from "../lib/motionHelpers";
import { cn } from "../utils/cn";

const CERT_CARDS = [
  {
    icon: Award,
    title: "IITB e-Yantra Lab Initiative",
    desc: "Certificate issued under the IITB e-Yantra Lab Initiative for robotics and embedded systems education.",
    surface: "bg-[#F5C518] text-[#0B1020]",
    descColor: "text-[#0B1020]/85",
    iconBox: "bg-[#0B1020] text-[#F5C518]",
    tag: "Official Credential",
    tagClass: "bg-[#0B1020] text-[#FFF8E7]",
  },
  {
    icon: ShieldCheck,
    title: "Elite Club (ECS, AIKTC)",
    desc: "Co-signed by Elite Club (ECS, AIKTC), School of Engineering & Technology — verifying your hands-on participation.",
    surface: "bg-[#22D3EE] text-[#0B1020]",
    descColor: "text-[#0B1020]/85",
    iconBox: "bg-[#0B1020] text-[#22D3EE]",
    tag: "Co-Signed",
    tagClass: "bg-[#0B1020] text-[#FFF8E7]",
  },
  {
    icon: Star,
    title: "Mystery Box Recognition",
    desc: "Top-performing teams receive special recognition certificates from the IITB e-Yantra Lab Initiative jury.",
    surface: "bg-[#A78BFA] text-[#0B1020]",
    descColor: "text-[#0B1020]/85",
    iconBox: "bg-[#0B1020] text-[#FFF8E7]",
    tag: "Jury Honors",
    tagClass: "bg-[#0B1020] text-[#FFF8E7]",
  },
];

export default function EyantraLab() {
  return (
    <section
      id="eyantra"
      className="relative overflow-hidden border-y-2 border-[#F5C518]/30 bg-[#0E1428] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Certification"
          title="IITB e-Yantra Lab Initiative Certificate"
          sub="Earn a certificate from the IITB e-Yantra Lab Initiative, in collaboration with Elite Club (ECS, AIKTC), Anjuman-I-Islam’s Kalsekar Technical Campus."
        />

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {CERT_CARDS.map((c) => (
            <motion.div key={c.title} {...cardMotionProps()}>
              <div
                className={cn(
                  "flex h-full flex-col rounded-[1.75rem] border-2 border-ink p-7 shadow-[6px_6px_0_#050811] card-elevate",
                  c.surface
                )}
              >
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-xl border-2 border-ink shadow-[3px_3px_0_#050811] icon-square",
                      c.iconBox
                    )}
                  >
                    <c.icon className="h-6 w-6" />
                  </div>
                  <span
                    className={cn(
                      "rounded-full border-2 border-ink px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em]",
                      c.tagClass
                    )}
                  >
                    {c.tag}
                  </span>
                </div>
                <h3 className="font-display text-xl font-black leading-tight mb-2">
                  {c.title}
                </h3>
                <p className={cn("text-sm leading-relaxed", c.descColor)}>{c.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <Reveal delay={180}>
          <div className="mt-10 rounded-[2rem] border-2 border-[#F5C518] bg-gradient-to-br from-[#141B34] via-[#1E1844] to-[#0D2938] p-8 text-center text-[#FFF8E7] shadow-[8px_8px_0_#050811] sm:p-10">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#0B1020] bg-[#F5C518] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#0B1020] shadow-[3px_3px_0_#050811]">
              Verified Workshop Credential
            </span>
            <h3 className="mt-5 font-display text-2xl font-black leading-tight text-[#FFF8E7] sm:text-3xl">
              Certified by IITB e-Yantra Lab Initiative • Elite Club (ECS, AIKTC)
            </h3>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#FFF8E7]/85 sm:text-base">
              Every participant who completes Engineer Mode 2.0 receives a verifiable
              certificate under the IITB e-Yantra Lab Initiative, co-signed by Elite Club
              at the Electronics &amp; Computer Science Engineering Department, AIKTC.
            </p>
            <a
              href="#register"
              className="btn-shine mt-7 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-[#0B1020] bg-[#F5C518] px-8 py-3.5 text-[13px] font-extrabold uppercase tracking-wider text-[#0B1020] shadow-[4px_4px_0_#050811] transition hover:-translate-y-0.5 hover:bg-[#F9D448]"
            >
              Register to Earn Your Certificate
              <Star className="h-4 w-4 fill-[#0B1020] text-[#0B1020]" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

import { Certificate, Star, ShieldCheck, Award } from "lucide-react";
import { motion } from "framer-motion";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { cardMotionProps } from "../lib/motionHelpers";

export default function EyantraLab() {
  return (
    <section id="eyantra" className="relative py-20 sm:py-28 overflow-hidden">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Certification"
          title="IITB e-Yantra Lab Initiative Certificate"
          sub="Earn a certificate from the IITB e-Yantra Lab Initiative, in collaboration with Elite Club (ECS, AIKTC), Anjuman Islam Kalsekar Technical Campus."
        />

        <div className="mt-16 grid gap-8 md:grid-cols-3">
          {[
            {
              icon: Certificate,
              title: "IITB e-Yantra Lab Initiative",
              desc: "Certificate issued under the IITB e-Yantra Lab Initiative for robotics and embedded systems education.",
            },
            {
              icon: ShieldCheck,
              title: "Elite Club (ECS, AIKTC)",
              desc: "Co-signed by Elite Club (ECS, AIKTC), School of Engineering & Technology — verifying your participation.",
            },
            {
              icon: Award,
              title: "Mystery Box Recognition",
              desc: "Top-performing teams receive special recognition certificates from the IITB e-Yantra Lab Initiative jury.",
            },
          ].map((c) => (
            <motion.div key={c.title} {...cardMotionProps()}>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 hover:border-accent/50 transition-colors">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent mb-4">
                  <c.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-white mb-2">{c.title}</h3>
                <p className="text-sm leading-relaxed text-slate-400">{c.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mt-12 rounded-2xl border border-brand/40 bg-brand/10 p-8 text-center">
            <h3 className="font-display text-xl font-bold text-white mb-3">
              Certified by IITB e-Yantra Lab Initiative • Elite Club (ECS, AIKTC)
            </h3>
            <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
              Every participant who completes Engineer Mode 2.0 receives a verifiable
              certificate under the IITB e-Yantra Lab Initiative, co-signed by Elite Club
              at the Electronics & Computer Science Engineering Department, AIKTC.
            </p>
            <a
              href="#register"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-accent/60 px-7 py-3 text-[13px] font-extrabold uppercase tracking-wider text-accent transition hover:bg-accent/10"
            >
              Register to Earn Your Certificate
              <Star className="h-4 w-4 fill-brand" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

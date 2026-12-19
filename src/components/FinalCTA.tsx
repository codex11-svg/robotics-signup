import { ArrowRight, Zap } from "lucide-react";
import Reveal from "./Reveal";

export default function FinalCTA() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 px-6 py-14 text-center sm:px-12 sm:py-20">
            {/* ambient glows */}
            <div className="absolute -top-24 left-1/2 h-64 w-[560px] -translate-x-1/2 rounded-full bg-accent/12 blur-[100px]" />
            <div className="absolute -bottom-24 right-0 h-48 w-48 rounded-full bg-brand/10 blur-[80px]" />

            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-brand">
                <Zap className="h-3.5 w-3.5 fill-brand" />
                Limited Batch — Filling Fast
              </span>

              <h2 className="balance mx-auto mt-6 max-w-2xl font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
                Your{" "}
                <span className="serif-accent bg-gradient-to-r from-accent to-brand bg-clip-text text-transparent">
                  RC car
                </span>{" "}
                is waiting.
              </h2>

              <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-slate-400">
                3 days. 12+ components. One unforgettable build. Lock in your team today —
                kits are allocated first-come, first-served.
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <a
                  href="#register"
                  className="btn-shine group inline-flex items-center gap-2 rounded-full bg-brand px-8 py-4 text-[15px] font-extrabold text-obsidian transition hover:-translate-y-0.5 hover:bg-brand-soft"
                >
                  Register Your Team (₹600 for 4)
                  <ArrowRight className="h-4.5 w-4.5 transition-transform group-hover:translate-x-1" />
                </a>
                <a
                  href="#schedule"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-8 py-4 text-[15px] font-bold text-white transition hover:border-accent/60 hover:text-accent"
                >
                  View the Schedule
                </a>
              </div>

              <p className="mt-6 text-xs text-slate-500">
                ₹150 per head • Teams of 1–4 • Official AIKTC certificate included
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

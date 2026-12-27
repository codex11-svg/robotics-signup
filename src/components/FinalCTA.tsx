import { ArrowRight, Zap } from "lucide-react";
import { animate } from "animejs";
import Reveal from "./Reveal";

export default function FinalCTA() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border-2 border-ink bg-cream px-6 py-14 text-center sm:px-12 sm:py-20 shadow-[5px_5px_0_#050811]">
            {/* ambient glows */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(460px 260px at 50% -40px, rgba(245, 197, 24, 0.14), transparent 70%), radial-gradient(320px 240px at 100% 100%, rgba(245, 197, 24, 0.12), transparent 70%)",
              }}
            />

            <div className="relative">
              <span className="inline-flex items-center gap-2 -rotate-1 sticker px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-ink">
                <Zap className="h-3.5 w-3.5 fill-ink" />
                Limited Batch — Filling Fast
              </span>

              <h2 className="balance mx-auto mt-6 max-w-2xl font-display font-black leading-tight tracking-tight text-ink sm:text-5xl">
                Your{" "}
                <span className="serif-accent bg-gradient-to-r from-leaf to-pink bg-clip-text text-transparent">
                  RC car
                </span>{" "}
                is waiting.
              </h2>

              <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-ink/60">
                3 days. 12+ components. One unforgettable build. Lock in your team today —
                kits are allocated first-come, first-served.
              </p>

              <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <a
                  href="#register"
                  onMouseEnter={(e) => {
                    const icon = e.currentTarget.querySelector("svg");
                    if (icon) animate(icon, { translateX: 4, duration: 250 });
                  }}
                  onMouseLeave={(e) => {
                    const icon = e.currentTarget.querySelector("svg");
                    if (icon) animate(icon, { translateX: 0, duration: 250 });
                  }}
                  className="btn-shine group inline-flex items-center gap-2 rounded-full bg-pink border-2 border-ink px-8 py-4 text-[15px] font-extrabold text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
                >
                  Register Your Team (₹600 for 4)
                  <ArrowRight className="h-4.5 w-4.5 fill-ink" />
                </a>
                <a
                  href="#schedule"
                  className="inline-flex items-center gap-2 border-2 border-ink bg-cream px-8 py-4 text-[15px] font-bold text-ink transition hover:border-pink hover:text-pink"
                >
                  View the Schedule
                </a>
              </div>

              <p className="mt-6 text-xs text-ink/50">
                ₹150 per head • Teams of exactly 4 • ₹600 per team
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

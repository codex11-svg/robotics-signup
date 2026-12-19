import { ArrowRight, Check } from "lucide-react";
import { PRICE_PER_HEAD } from "../data/workshop";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const INCLUDED = [
  "Full kit + take-home DIY RC car",
  "Official AIKTC certificate (with e-Yantra)",
  "3-day refreshments",
  "Mystery Box competition entry",
];

export default function Pricing() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Pricing"
          title="Less than a weekend movie — walk away with a car"
        />

        <Reveal delay={120}>
          <div className="mx-auto mt-14 max-w-2xl text-center">
            <div className="flex flex-wrap items-end justify-center gap-x-4 gap-y-2">
              <span className="font-display text-7xl font-bold leading-none tracking-tight text-white sm:text-8xl">
                ₹{PRICE_PER_HEAD}
              </span>
              <span className="pb-2 text-lg font-semibold text-slate-400">/ per head</span>
            </div>
            <p className="micro-label mt-4 text-brand">₹600 max per team of 4</p>

            <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-slate-400">
              Less than a weekend movie &amp; snacks — walk away with a real RC car, 12+
              components, 3 days of refreshments, and an official AIKTC certificate.
            </p>

            {/* comparison */}
            <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 text-left sm:grid-cols-2">
              <div className="bg-obsidian p-5">
                <p className="text-[15px] font-bold text-slate-300">Movie + snacks for 4</p>
                <p className="mt-1 text-sm text-slate-500">
                  ≈ ₹800–1,000 • 3 hours • nothing to keep
                </p>
              </div>
              <div className="bg-obsidian p-5">
                <p className="text-[15px] font-bold text-white">This workshop for 4</p>
                <p className="mt-1 text-sm text-slate-400">
                  ₹600 • 3 days • RC car + certificate to keep
                </p>
              </div>
            </div>

            <ul className="mx-auto mt-10 grid max-w-lg gap-x-8 gap-y-3.5 text-left sm:grid-cols-2">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" strokeWidth={3} />
                  <span className="text-sm font-medium text-slate-200">{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-12">
              <a
                href="#register"
                className="group inline-flex items-center gap-2 rounded-full bg-brand px-8 py-4 text-[15px] font-extrabold text-obsidian transition hover:-translate-y-0.5 hover:bg-brand-soft"
              >
                Claim Your Team Spot
                <ArrowRight className="h-4.5 w-4.5 transition-transform group-hover:translate-x-1" />
              </a>
              <p className="mt-4 text-xs text-slate-500">
                Teams of 1–4 • ₹150 per head • Kits allocated first-come, first-served
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

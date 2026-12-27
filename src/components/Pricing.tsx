import { ArrowRight, Check } from "lucide-react";
import { PRICE_PER_HEAD } from "../data/workshop";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import SnacksBadge from "./SnacksBadge";

const INCLUDED = [
  "Full kit + take-home DIY RC car",
  "Engineer Mode 2.0 workshop certificate",
  "Workshop snacks (no lunch)",
  "Mystery Box competition entry",
];

export default function Pricing() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 05 · Pricing"
          title="Less than a weekend movie — walk away with a car"
        />

        <Reveal delay={120}>
          <div className="mx-auto mt-14 max-w-2xl text-center">
            <div className="flex flex-wrap items-end justify-center gap-x-4 gap-y-2">
              <span className="font-display font-black leading-none tracking-tight text-leaf sm:text-8xl">
                ₹{PRICE_PER_HEAD}
              </span>
              <span className="pb-2 text-lg font-extrabold text-ink/60">/ per head</span>
            </div>
            <p className="micro-label mt-4 text-pink">₹600 per team of 4 members</p>

            <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-ink/60">
              One fixed team fee: ₹600 for 4 members — ₹150 per head. Build a real RC car,
              learn practical engineering skills, and receive an official workshop certificate.
            </p>

            {/* comparison */}
            <div className="mt-10 grid gap-y-2 overflow-hidden rounded-[1.75rem] border-2 border-ink bg-cream shadow-[5px_5px_0_#050811] text-left sm:grid-cols-2">
              <div className="p-5">
                <p className="text-[15px] font-extrabold text-ink">Movie + snacks for 4</p>
                <p className="mt-1 text-sm text-ink/50">
                  ≈ ₹800–1,000 • 3 hours • nothing to keep
                </p>
              </div>
              <div className="p-5">
                <p className="text-[15px] font-extrabold text-pink">This workshop for 4</p>
                <p className="mt-1 text-sm text-ink/50">
                  ₹600 • 3 days • RC car + certificate to keep
                </p>
              </div>
            </div>

            <ul className="mx-auto mt-10 grid max-w-lg gap-x-8 gap-y-3.5 text-left sm:grid-cols-2">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4.5 w-4.5 shrink-0 text-leaf" strokeWidth={3} />
                  <span className="text-sm font-extrabold text-ink">{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex justify-center">
              <SnacksBadge />
            </div>

            <div className="mt-10">
              <a
                href="#register"
                className="group inline-flex items-center gap-2 rounded-full bg-pink border-2 border-ink px-8 py-4 text-[15px] font-extrabold text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
              >
                Claim Your Team Spot
                <ArrowRight className="h-4.5 w-4.5 fill-ink transition-transform group-hover:translate-x-1" />
              </a>
              <p className="mt-4 text-xs text-ink/50">
                Teams of exactly 4 • ₹150 per head • ₹600 per team
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

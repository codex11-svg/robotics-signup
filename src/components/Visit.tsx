import {
  Backpack,
  Camera,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Users,
  X,
} from "lucide-react";
import { DAY_DATES, fmtDate, fmtShort } from "../data/workshop";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import SnacksBadge from "./SnacksBadge";
import { IMG } from "../assets/images";

const MAPS_URL = "https://maps.app.goo.gl/uwhhQGL16otySf6W9";

const ROUTES = [
  {
    name: "Khandeshwar Station",
    detail: "5 min walk",
    note: "Harbour Line — closest station",
  },
  {
    name: "Panvel Bus Depot",
    detail: "8 min walk",
    note: "MSRTC buses from Mumbai & Pune",
  },
  {
    name: "Mumbai–Pune Expressway",
    detail: "10 min drive",
    note: "Exit at Panvel, then local roads",
  },
];

const FACTS = [
  { icon: Clock, label: "Timing", value: "9 AM – 5 PM", note: "All 3 days" },
  { icon: Users, label: "Who can come", value: "All students", note: "Any college, any year" },
  { icon: Camera, label: "Photos", value: "Snap away", note: "Tag your team" },
  { icon: Backpack, label: "Bring", value: "Travel light", note: "Laptop + charger + ID" },
];

const DONT_BRING = [
  "Outside snacks — light snacks are provided (no lunch; plan your own lunch)",
  "Anything you can't carry home — the kit is yours",
  "Laptops without chargers — you'll need them",
];

export default function Visit() {
  return (
    <section id="visit" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Plan your visit"
          title={
            <>
              Three days. One campus.{" "}
              <span className="serif-accent text-leaf">Zero excuses.</span>
            </>
          }
          sub="Everything you need to get here, get in, and get building — in one place."
        />

        {/* find us */}
        <div className="mt-14 grid gap-8 lg:grid-cols-2">
          <Reveal>
            <div className="group relative overflow-hidden rounded-[1.75rem] border-2 border-ink shadow-[6px_6px_0_#050811]">
              <img
                src={IMG.campus}
                alt="SOET, AIKTC campus in New Panvel"
                className="h-72 w-full object-cover transition-transform duration-700 group-hover:scale-105 sm:h-80"
                loading="lazy"
                decoding="async"
              />
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-pink px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#0B1020] shadow-[3px_3px_0_#050811] transition hover:-translate-y-0.5"
              >
                <Navigation className="h-3.5 w-3.5" />
                Get directions
              </a>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div>
              <p className="micro-label text-leaf">▼ Find us</p>
              <h3 className="mt-3 font-display text-3xl font-black leading-tight text-ink">
                SOET, AIKTC Campus
              </h3>
              <p className="mt-2 text-[15px] font-semibold text-ink/60">
                Anjuman-I-Islam&apos;s Kalsekar Technical Campus, New Panvel, Navi Mumbai.
                <br />
                {fmtDate(DAY_DATES[0])} – {fmtDate(DAY_DATES[2])} • 9:00 AM – 5:00 PM
              </p>
              <a
                href="https://soet.aiktc.ac.in"
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold text-leaf transition hover:text-ink"
              >
                soet.aiktc.ac.in
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <div className="mt-7 space-y-0 border-t-2 border-ink/10">
                {ROUTES.map((r, i) => (
                  <a
                    key={r.name}
                    href={MAPS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-4 border-b-2 border-ink/10 py-4"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-pink font-display text-sm font-black text-[#0B1020]">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-extrabold text-ink transition-colors group-hover:text-leaf">
                        {r.name}
                      </span>
                      <span className="block text-xs font-semibold text-ink/50">{r.note}</span>
                    </span>
                    <span className="shrink-0 rounded-full border-2 border-ink bg-cream px-2.5 py-1 text-[11px] font-extrabold text-ink">
                      {r.detail}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </Reveal>
        </div>

        {/* before you come */}
        <Reveal delay={120}>
          <div className="mt-16 border-t-2 border-ink/10 pt-10">
            <p className="micro-label text-leaf">▼ Before you come</p>
            <div className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {FACTS.map((f) => (
                <div key={f.label}>
                  <f.icon className="h-5 w-5 text-leaf" />
                  <p className="micro-label mt-3 text-ink/50">{f.label}</p>
                  <p className="mt-1.5 font-display text-xl font-black text-ink">{f.value}</p>
                  <p className="mt-1 text-sm font-semibold text-ink/55">{f.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex justify-start">
              <SnacksBadge />
            </div>

            <div className="mt-6 rounded-[1.5rem] border-2 border-ink/15 bg-cream/60 p-5">
              <p className="flex items-center gap-2 text-sm font-extrabold text-ink">
                <X className="h-4 w-4 text-pink" />
                Don&apos;t bring
              </p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                {DONT_BRING.map((d) => (
                  <li key={d} className="flex items-start gap-2 text-sm font-semibold text-ink/60">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rotate-45 bg-pink" />
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>

        {/* made for everyone */}
        <Reveal delay={160}>
          <div className="mt-12 rounded-[1.75rem] border-2 border-ink bg-leaf p-7 shadow-[6px_6px_0_#050811] sm:p-8">
            <p className="micro-label text-[#FFF8E7]/60">▼ Made for everyone</p>
            <h3 className="mt-3 font-display text-2xl font-black text-[#FFF8E7]">
              Built to welcome every builder.
            </h3>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                "Wheelchair access throughout the campus.",
                "Beginner-friendly mentors at every station.",
                "Zero prerequisites — bring curiosity, leave with a car.",
                "Need help in another language? Let us know before Day 1.",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm font-semibold text-[#FFF8E7]/85">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rotate-45 bg-pink" />
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-6 flex flex-wrap items-center gap-2 text-xs font-bold text-[#FFF8E7]/60">
              <MapPin className="h-3.5 w-3.5 text-pink" />
              {fmtShort(DAY_DATES[0])} – {fmtShort(DAY_DATES[2])} • SOET, AIKTC Campus, New Panvel
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

import { useState } from "react";
import { CalendarPlus, Clock, MapPin } from "lucide-react";
import { DAY_DATES, SCHEDULE, buildICS, fmtDate, fmtShort } from "../data/workshop";
import { downloadText } from "../hooks";
import { cn } from "../utils/cn";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

export default function Schedule() {
  const [day, setDay] = useState(0);
  const plan = SCHEDULE[day];

  const addToCalendar = () => {
    downloadText("robotics-workshop-3-days.ics", buildICS(), "text/calendar");
  };

  return (
    <section id="schedule" className="relative scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="▼ 02 · Detailed Schedule"
          title="Your 3 days, hour by hour"
          sub="Two focused sessions a day, with refreshments and mentor support between them. Lock the dates in now — future you will thank present you."
        />

        <Reveal delay={120}>
          {/* minimal underline tabs */}
          <div className="mt-14 flex flex-col items-center gap-8">
            <div className="flex flex-wrap justify-center gap-x-8 gap-y-3 border-b-2 border-b-ink" role="tablist" aria-label="Workshop days">
              {SCHEDULE.map((d, i) => {
                const selected = day === i;
                return (
                  <button
                    key={d.title}
                    role="tab"
                    id={`schedule-tab-${i}`}
                    aria-selected={selected}
                    aria-controls={`schedule-panel-${i}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setDay(i)}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "Home" && event.key !== "End") return;
                      event.preventDefault();
                      const next =
                        event.key === "ArrowRight"
                          ? (i + 1) % SCHEDULE.length
                          : event.key === "ArrowLeft"
                            ? (i - 1 + SCHEDULE.length) % SCHEDULE.length
                            : event.key === "Home"
                              ? 0
                              : SCHEDULE.length - 1;
                      setDay(next);
                      document.getElementById(`schedule-tab-${next}`)?.focus();
                    }}
                    className={cn(
                      "relative pb-3.5 text-left transition-colors duration-300",
                      selected ? "text-ink font-extrabold" : "text-ink/50 hover:text-ink"
                    )}
                  >
                    <span className="micro-label block">
                      Day {i + 1} • {fmtShort(DAY_DATES[i])}
                    </span>
                    <span className="mt-1 block font-display font-bold text-base sm:text-lg">
                      {d.title}
                    </span>
                    <span
                      className={cn(
                        "absolute inset-x-0 -bottom-[2px] h-[2px] bg-pink transition-transform duration-300",
                        selected ? "scale-x-100" : "scale-x-0"
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <button
              onClick={addToCalendar}
              className="inline-flex items-center gap-2 border-2 border-ink bg-cream px-5 py-2.5 text-[12px] font-extrabold uppercase tracking-[0.18em] text-ink shadow-[3px_3px_0_#0c2b1b] transition hover:-translate-y-1 hover:shadow-[5px_5px_0_#0c2b1b]"
            >
              <CalendarPlus className="h-4 w-4 fill-ink" />
              Add to Calendar (.ics)
            </button>
          </div>

          {/* panel */}
          <div
            key={day}
            role="tabpanel"
            id={`schedule-panel-${day}`}
            aria-labelledby={`schedule-tab-${day}`}
            tabIndex={0}
            className="mx-auto mt-12 max-w-4xl animate-slide-in outline-none"
          >
            <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-b-ink pb-7">
              <div>
                <h3 className="font-display font-black leading-[1.03] text-ink sm:text-3xl">
                  Day {day + 1} — {plan.title}
                </h3>
                <p className="mt-1.5 text-sm text-ink/60">{plan.tagline}</p>
              </div>
              <div className="flex flex-col items-start gap-1.5 text-xs font-extrabold text-ink/50 sm:items-end">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-leaf" /> 9:00 AM – 5:00 PM
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-leaf" /> {fmtDate(DAY_DATES[day])}
                </span>
              </div>
            </div>

            <div className="grid gap-x-12 md:grid-cols-2">
              {plan.sessions.map((s) => (
                <div key={s.name} className="border-b-2 border-b-ink/20 py-7">
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="font-display font-bold leading-[1.03] text-ink">{s.name}</h4>
                    <span className="shrink-0 font-mono text-[11px] font-bold text-leaf">
                      {s.time}
                    </span>
                  </div>
                  <ul className="mt-5 space-y-4">
                    {s.items.map((item) => (
                      <li key={item.title} className="flex gap-3">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-pink" />
                        <span>
                          <span className="block flex flex-wrap items-baseline justify-between gap-x-3">
                            <span className="block text-[15px] font-extrabold text-ink">
                              {item.title}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-bold text-leaf">
                              {item.time}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-sm leading-snug text-ink/60">
                            {item.desc}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

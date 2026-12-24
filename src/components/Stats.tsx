import { useEffect, useRef, useState } from "react";
import ScrollReveal from "./ScrollReveal";

function Counter({
  to,
  prefix = "",
  suffix = "",
}: {
  to: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        obs.disconnect();
        const start = performance.now();
        const duration = 1300;
        const tick = (t: number) => {
          const p = Math.min(1, (t - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setVal(Math.round(eased * to));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {val}
      {suffix}
    </span>
  );
}

const STATS = [
  { to: 3, suffix: "", label: "Days of Intense Building" },
  { to: 6, suffix: "", label: "Core Hands-On Sessions" },
  { to: 12, suffix: "+", label: "Components in Every Kit" },
  { to: 150, prefix: "₹", suffix: "", label: "Per Head — ₹600 Per Team of 4" },
];

export default function Stats() {
  return (
    <section className="relative py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <ScrollReveal>
          <div className="grid grid-cols-2 gap-x-8 gap-y-10 lg:grid-cols-4">
            {STATS.map((s, i) => (
              <div key={s.label} className="border-t-2 border-t-ink pt-6">
                <div
                  className={`font-display font-black tracking-tight sm:text-6xl ${
                    i === 3 ? "text-pink" : "text-ink"
                  }`}
                >
                  <Counter to={s.to} prefix={s.prefix ?? ""} suffix={s.suffix} />
                </div>
                <p className="micro-label mt-3 text-ink/50">{s.label}</p>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

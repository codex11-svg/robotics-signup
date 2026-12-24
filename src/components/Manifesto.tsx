import { useEffect, useRef, useState } from "react";
import Reveal from "./Reveal";

const TEXT =
  "Most engineering is taught from slides. We believe building is the better teacher. In this workshop, you solder real boards, design real machines, and drive home the RC car you built. No passive lectures. Just pure hands-on engineering.";

/* Scroll-scrubbed word reveal — words light up one by one as you scroll. */
export default function Manifesto() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = (vh - rect.top) / (vh + rect.height);
      setProgress(Math.min(1, Math.max(0, p)));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const words = TEXT.split(" ");

  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <Reveal>
          <p className="micro-label text-center text-leaf">▼ The Idea</p>
          <p
            ref={ref}
            className="balance mt-8 text-center font-display text-3xl font-black leading-[1.25] tracking-tight sm:text-4xl lg:text-[2.75rem]"
          >
            {words.map((w, i) => {
              const threshold = i / words.length;
              const active = progress > threshold;
              return (
                <span
                  key={i}
                  className="transition-opacity duration-300"
                  style={{ opacity: active ? 1 : 0.14 }}
                >
                  {w}{" "}
                </span>
              );
            })}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

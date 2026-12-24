import { useEffect, useState } from "react";
import logo from "../assets/logo.png";

/* TAM-style circular opening: an iris circle expands from the center
   wordmark, wiping the deep-green overlay away to reveal the page. */
export default function CircleReveal() {
  const [gone, setGone] = useState(false);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setGone(true);
      return;
    }
    if (window.scrollY > 60) {
      setGone(true);
      return;
    }
    const t1 = window.setTimeout(() => setOpening(true), 700);
    const t2 = window.setTimeout(() => setGone(true), 700 + 1550);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center bg-ink"
      style={{
        clipPath: opening ? "circle(0% at 50% 50%)" : "circle(100% at 50% 50%)",
        transition: "clip-path 1.5s cubic-bezier(0.65, 0, 0.35, 1)",
      }}
    >
      {/* center wordmark */}
      <div
        className="flex flex-col items-center gap-5 transition-opacity duration-300"
        style={{ opacity: opening ? 0 : 1 }}
      >
        <span className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-ink bg-pink shadow-[5px_5px_0_rgba(0,0,0,0.35)]">
          <img src={logo} alt="e-Yantra Lab logo" className="h-12 w-12 object-contain" />
          {/* aperture rings */}
          <span
            className="absolute inset-0 rounded-full border-2 border-pink/70 transition-all duration-[1400ms] ease-out"
            style={{ transform: opening ? "scale(2.6)" : "scale(1)", opacity: opening ? 0 : 1 }}
          />
          <span
            className="absolute inset-0 rounded-full border-2 border-pink/40 transition-all duration-[1400ms] ease-out"
            style={{ transform: opening ? "scale(3.6)" : "scale(1)", opacity: opening ? 0 : 1 }}
          />
        </span>
        <p className="font-display text-3xl font-black tracking-wide text-cream sm:text-4xl">
          EYANTRA <span className="text-pink">LAB</span>
        </p>
        <p className="micro-label text-cream/50">SOET • AIKTC</p>
      </div>
    </div>
  );
}

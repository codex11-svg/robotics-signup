import { useEffect, useState } from "react";
import { cn } from "../utils/cn";

/* Trailing ring cursor — grows over interactive elements (desktop only). */
export default function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [ring, setRing] = useState({ x: -100, y: -100 });
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    setEnabled(true);

    let tx = -100;
    let ty = -100;
    let rx = -100;
    let ry = -100;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      const t = e.target as HTMLElement | null;
      setHovering(!!t?.closest("a, button, input, textarea, select, label, [data-cursor]"));
    };

    const loop = () => {
      rx += (tx - rx) * 0.16;
      ry += (ty - ry) * 0.16;
      setRing({ x: rx, y: ry });
      raf = requestAnimationFrame(loop);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed left-0 top-0 z-[95] rounded-full border-2 transition-[width,height,background-color,border-color] duration-200 ease-out",
        hovering
          ? "h-14 w-14 border-pink bg-pink/20"
          : "h-8 w-8 border-ink/50 bg-transparent"
      )}
      style={{ transform: `translate(${ring.x}px, ${ring.y}px) translate(-50%, -50%)` }}
    />
  );
}

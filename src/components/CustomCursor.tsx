import { useEffect, useRef, useState } from "react";
import { cn } from "../utils/cn";

/* Trailing ring cursor — GPU-composited via ref, zero React re-renders per frame (desktop only). */
export default function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [hovering, setHovering] = useState(false);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setEnabled(true);

    let tx = -100;
    let ty = -100;
    let rx = -100;
    let ry = -100;
    let raf = 0;
    let running = false;
    let lastHover = false;

    const tick = () => {
      const dx = tx - rx;
      const dy = ty - ry;
      rx += dx * 0.2;
      ry += dy * 0.2;

      const el = ringRef.current;
      if (el) {
        el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      }

      if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
        raf = requestAnimationFrame(tick);
      } else {
        rx = tx;
        ry = ty;
        if (el) {
          el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
        }
        running = false;
      }
    };

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      const t = e.target as HTMLElement | null;
      const isInteractive = !!t?.closest("a, button, input, textarea, select, label, [data-cursor]");
      if (isInteractive !== lastHover) {
        lastHover = isInteractive;
        setHovering(isInteractive);
      }
      if (!running) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed left-0 top-0 z-[95] rounded-full border-2 will-change-transform transition-[width,height,background-color,border-color] duration-200 ease-out",
        hovering
          ? "h-14 w-14 border-pink bg-pink/20"
          : "h-8 w-8 border-ink/50 bg-transparent"
      )}
      style={{ transform: "translate3d(-100px, -100px, 0) translate(-50%, -50%)" }}
    />
  );
}

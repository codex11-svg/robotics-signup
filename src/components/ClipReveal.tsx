import { useEffect, useRef, useState, type ReactNode } from "react";

/* Clip-path curtain reveal when the element scrolls into view. */
export default function ClipReveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    /* fail-safe: images must never stay clipped */
    const fallback = window.setTimeout(() => setVisible(true), 2500);
    return () => {
      obs.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        clipPath: visible ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)",
        transition: `clip-path 1.1s cubic-bezier(0.65, 0, 0.35, 1) ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { IMG } from "../assets/images";

const IMAGES = [IMG.arena, IMG.multimeter, IMG.trophy, IMG.robotArm, IMG.mentor];

interface TrailItem {
  id: number;
  x: number;
  y: number;
  rot: number;
  img: string;
  size: number;
}

/* Mouse-following image trail — the Champions4Good signature effect. */
export default function ImageTrail() {
  const [items, setItems] = useState<TrailItem[]>([]);
  const [enabled, setEnabled] = useState(false);
  const last = useRef({ x: -100, y: -100 });
  const counter = useRef(0);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    setEnabled(fine);
    if (!fine) return;

    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - last.current.x;
      const dy = e.clientY - last.current.y;
      if (Math.hypot(dx, dy) < 70) return;
      last.current = { x: e.clientX, y: e.clientY };

      const id = ++counter.current;
      const item: TrailItem = {
        id,
        x: e.clientX,
        y: e.clientY,
        rot: Math.round((Math.random() - 0.5) * 24),
        img: IMAGES[id % IMAGES.length],
        size: 110 + Math.round(Math.random() * 50),
      };
      setItems((prev) => [...prev.slice(-5), item]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((i) => i.id !== id));
      }, 980);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  if (!enabled) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 hidden md:block" aria-hidden="true">
      {items.map((item) => (
        <img
          key={item.id}
          src={item.img}
          alt=""
          className="animate-trail-pop absolute rounded-2xl border-2 border-ink object-cover shadow-[5px_5px_0_#0C2B1B]"
          style={
            {
              left: item.x,
              top: item.y,
              width: item.size,
              height: item.size * 0.78,
              "--rot": `${item.rot}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* Playful SVG sticker decorations — starbursts + geometric shapes. */

export function Starburst({ className }: { className?: string }) {
  const points = Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * Math.PI * 2;
    const r = i % 2 === 0 ? 50 : 37;
    return `${50 + r * Math.cos(angle)},${50 + r * Math.sin(angle)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon points={points} stroke="#0C2B1B" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function Pentagon({ className }: { className?: string }) {
  const points = Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
    return `${50 + 46 * Math.cos(angle)},${50 + 46 * Math.sin(angle)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon points={points} stroke="#0C2B1B" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function Diamond({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon points="50,4 96,50 50,96 4,50" stroke="#0C2B1B" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function Hexagon({ className }: { className?: string }) {
  const points = Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * Math.PI * 2;
    return `${50 + 46 * Math.cos(angle)},${50 + 46 * Math.sin(angle)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <polygon points={points} stroke="#0C2B1B" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

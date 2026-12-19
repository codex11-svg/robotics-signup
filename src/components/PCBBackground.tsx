/* Fixed, very subtle circuit backdrop — refined and minimal like Egress. */
export default function PCBBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* base */}
      <div className="absolute inset-0 bg-obsidian" />

      {/* faint circuit grid, masked to the top */}
      <div className="pcb-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_80%_55%_at_50%_0%,black_20%,transparent_100%)]" />

      {/* soft ambient glows */}
      <div className="absolute -top-48 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-accent/8 blur-[140px]" />
      <div className="absolute bottom-[-180px] right-[-120px] h-[340px] w-[340px] rounded-full bg-brand/5 blur-[120px]" />

      {/* whisper-quiet circuit traces */}
      <svg
        className="absolute inset-0 h-full w-full opacity-35"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <g stroke="#00E5FF" strokeWidth="1" strokeOpacity="0.14">
          <path d="M-40 140 H240 L320 220 H640" className="animate-dash" strokeDasharray="7 12" />
          <path d="M1480 90 H1180 L1100 170 H860" className="animate-dash" strokeDasharray="7 12" />
          <path d="M-40 640 H300 L380 560 H700" className="animate-dash" strokeDasharray="7 12" />
          <path d="M1480 760 H1120 L1040 680 H760" className="animate-dash" strokeDasharray="7 12" />
        </g>
        <g fill="#00E5FF" fillOpacity="0.35">
          <circle cx="240" cy="140" r="3" className="animate-blink" />
          <circle cx="640" cy="220" r="3" className="animate-blink" />
          <circle cx="1180" cy="90" r="3" className="animate-blink" />
          <circle cx="860" cy="170" r="3" className="animate-blink" />
          <circle cx="300" cy="640" r="3" className="animate-blink" />
          <circle cx="700" cy="560" r="3" className="animate-blink" />
        </g>
      </svg>

      {/* film-grain noise for a refined, textured finish */}
      <div className="noise absolute inset-0 opacity-[0.05]" />
    </div>
  );
}

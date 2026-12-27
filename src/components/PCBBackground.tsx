/* Lightweight ambient background: faint circuit grid + pure CSS radial glows
   (zero expensive blur-[140px] or feTurbulence filters for smooth 60fps on all devices). */
export default function PCBBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* faint circuit grid on paper */}
      <div className="pcb-grid absolute inset-0 opacity-70" />

      {/* soft ambient glows using GPU-free radial gradients */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(620px 360px at 50% -80px, rgba(245, 197, 24, 0.11), transparent 70%), radial-gradient(420px 380px at 100% 100%, rgba(245, 197, 24, 0.11), transparent 70%), radial-gradient(360px 340px at 0% 0%, rgba(3, 74, 35, 0.08), transparent 70%)",
        }}
      />

      {/* static subtle circuit traces (no continuous repaint on low-end GPUs) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-45"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <g stroke="#F5C518" strokeWidth="1.2" strokeOpacity="0.5">
          <path d="M-40 140 H240 L320 220 H640" strokeDasharray="7 12" />
          <path d="M1480 90 H1180 L1100 170 H860" strokeDasharray="7 12" />
          <path d="M-40 640 H300 L380 560 H700" strokeDasharray="7 12" />
          <path d="M1480 760 H1120 L1040 680 H760" strokeDasharray="7 12" />
        </g>
        <g fill="#F5C518" fillOpacity="0.55">
          <circle cx="240" cy="140" r="3" />
          <circle cx="640" cy="220" r="3" />
          <circle cx="1180" cy="90" r="3" />
          <circle cx="860" cy="170" r="3" />
          <circle cx="300" cy="640" r="3" />
          <circle cx="700" cy="560" r="3" />
        </g>
      </svg>
    </div>
  );
}

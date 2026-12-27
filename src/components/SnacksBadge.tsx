import { Cookie, Info } from "lucide-react";

interface SnacksBadgeProps {
  className?: string;
}

export default function SnacksBadge({ className = "" }: SnacksBadgeProps) {
  return (
    <div
      role="note"
      className={`inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-ink bg-sun px-5 py-3 text-left text-ink shadow-[5px_5px_0_#050811] ${className}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-pink text-[#0B1020] shadow-[2px_2px_0_#050811]">
        <Cookie className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="flex items-center gap-1.5 text-sm font-black uppercase tracking-[0.12em] text-ink">
          Snacks Provided • No Lunch
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-ink/80">
          <Info className="h-3.5 w-3.5 shrink-0" />
          Light refreshments included; please arrange your own lunch.
        </span>
      </span>
    </div>
  );
}

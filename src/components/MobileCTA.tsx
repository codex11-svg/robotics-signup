import { useEffect, useState } from "react";
import { Ticket, Zap } from "lucide-react";
import { useJoinedTeam, useTeamPass } from "../hooks";
import { cn } from "../utils/cn";

/* Sticky bottom CTA for mobile — hides while the registration form is on screen. */
export default function MobileCTA() {
  const [hide, setHide] = useState(false);
  const pass = useTeamPass<{ id: string }>();
  const joined = useJoinedTeam();
  const teamId = pass?.id ?? joined?.tid ?? null;

  useEffect(() => {
    const el = document.getElementById("register");
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setHide(entry.isIntersecting),
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 md:hidden",
        hide ? "translate-y-full" : "translate-y-0"
      )}
    >
      <div className="border-t-2 border-t-ink bg-cream px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_12px_rgba(5, 8, 17,0.12)]">
        <div className="flex items-center justify-between gap-3">
          <div className="leading-tight">
            {teamId ? (
              <>
                <p className="font-display text-lg font-bold text-ink">You&apos;re in!</p>
                <p className="flex items-center gap-1 font-mono text-[11px] font-bold text-leaf">
                  {teamId}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-lg font-bold text-ink">
                  ₹600<span className="text-sm font-semibold text-ink/65">/team</span>
                </p>
                <p className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-pink">
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf animate-blink" />
                  Limited Seats
                </p>
              </>
            )}
          </div>
          <a
            href="#register"
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-3 text-sm font-extrabold transition active:scale-95",
              teamId
                ? "border-2 border-ink text-ink bg-cream shadow-[3px_3px_0_#050811] hover:-translate-y-1 hover:shadow-[5px_5px_0_#050811]"
                : "bg-pink border-2 border-ink text-[#0B1020] shadow-[5px_5px_0_#050811] hover:-translate-y-1 hover:shadow-[8px_8px_0_#050811]"
            )}
          >
            {teamId ? (
              <>
                <Ticket className="h-4 w-4 text-ink" />
                View My Pass
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 text-ink" />
                Claim Your Spot
              </>
            )}
          </a>
        </div>
      </div>
    </div>
  );
}

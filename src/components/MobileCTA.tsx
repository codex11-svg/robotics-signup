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
      <div className="border-t border-white/10 bg-obsidian/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="leading-tight">
            {teamId ? (
              <>
                <p className="font-display text-lg font-bold text-white">You&apos;re in!</p>
                <p className="flex items-center gap-1 font-mono text-[11px] font-bold text-accent">
                  {teamId}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-lg font-bold text-white">
                  ₹150<span className="text-sm font-semibold text-slate-400">/head</span>
                </p>
                <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-brand">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand animate-blink" />
                  Limited Seats
                </p>
              </>
            )}
          </div>
          <a
            href="#register"
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-sm font-extrabold transition active:scale-95",
              teamId
                ? "border border-accent/60 text-accent"
                : "bg-brand text-obsidian shadow-[0_8px_28px_rgba(255,179,0,0.45)]"
            )}
          >
            {teamId ? (
              <>
                <Ticket className="h-4 w-4" />
                View My Pass
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 fill-obsidian" />
                Claim Your Spot
              </>
            )}
          </a>
        </div>
      </div>
    </div>
  );
}

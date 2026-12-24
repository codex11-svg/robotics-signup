import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, CheckCircle2, Ticket, Users, X, Zap } from "lucide-react";
import { useJoinedTeam, useTeamPass } from "../hooks";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import logo from "../assets/logo.png";

const Registration = lazy(() => import("./Registration"));

export default function RegistrationLauncher() {
  const [open, setOpen] = useState(false);
  const pass = useTeamPass<{ id: string }>();
  const joined = useJoinedTeam();
  const hasTeam = !!pass || !!joined;

  /* Open modal automatically when any #register link is clicked anywhere on the site */
  useEffect(() => {
    const openIfHash = () => {
      if (window.location.hash === "#register") {
        setOpen(true);
      }
    };
    openIfHash();
    window.addEventListener("hashchange", openIfHash);

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href="#register"]');
      if (!anchor) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener("click", onClick);

    return () => {
      window.removeEventListener("hashchange", openIfHash);
      document.removeEventListener("click", onClick);
    };
  }, []);

  /* Lock background scroll and allow Escape to close */
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const closeModal = () => {
    setOpen(false);
    if (window.location.hash === "#register") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  };

  return (
    <>
      <section id="register" className="relative scroll-mt-24 py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-8">
          <SectionHeading
            eyebrow="▼ Registration"
            title={
              hasTeam ? (
                <>
                  You&apos;re in. View your{" "}
                  <span className="serif-accent text-leaf">Team Pass.</span>
                </>
              ) : (
                <>
                  Ready to build your{" "}
                  <span className="serif-accent text-leaf">RC car?</span>
                </>
              )
            }
            sub={
              hasTeam
                ? "Open your pass anytime to check team details, share your invite link, or verify your QR entry code."
                : "Tap below to open the registration form, lock in your team of 4, and get your instant QR Team Pass."
            }
          />

          <Reveal delay={120}>
            <div className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-[2rem] border-2 border-ink bg-leaf p-6 text-center text-cream shadow-[8px_8px_0_#0c2b1b] sm:mt-12 sm:p-12">
              <div className="mb-5 flex flex-col items-center justify-center gap-2">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-ink bg-cream p-1.5 shadow-[4px_4px_0_#0c2b1b]">
                  <img src={logo} alt="Elite Club logo" className="h-full w-full object-contain" />
                </span>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-cream/90">
                  Elite Club • ECS, AIKTC
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  "₹600 per team (₹150 / head)",
                  "Team of 4 or solo + invite",
                  "Instant QR Team Pass",
                ].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-cream px-3 py-1 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#0c2b1b]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-leaf" />
                    {label}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setOpen(true)}
                className="btn-shine group mt-7 inline-flex w-full items-center justify-center gap-2.5 rounded-full border-2 border-ink bg-pink px-7 py-4 text-sm font-extrabold uppercase tracking-wider text-ink shadow-[5px_5px_0_#0c2b1b] transition hover:-translate-y-1 hover:bg-pink-soft hover:shadow-[8px_8px_0_#0c2b1b] sm:mt-8 sm:w-auto sm:px-9 sm:text-[15px]"
              >
                {hasTeam ? (
                  <>
                    <Ticket className="h-5 w-5 shrink-0" />
                    Open My Team Pass
                  </>
                ) : (
                  <>
                    <Zap className="h-5 w-5 shrink-0 fill-ink" />
                    Open Registration Form
                    <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>

              <p className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-cream/85">
                <Users className="h-3.5 w-3.5 shrink-0 text-pink" />
                Takes about 2 minutes • Kits allocated first-come, first-served
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-registration-modal
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label={hasTeam ? "Team Pass" : "Workshop Registration Form"}
            className="fixed inset-0 z-[100] flex flex-col items-stretch justify-end bg-ink/80 sm:items-center sm:justify-center sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div className="relative flex h-full max-h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-paper sm:h-auto sm:max-h-[90dvh] sm:rounded-[2rem] sm:border-2 sm:border-ink sm:shadow-[10px_10px_0_#0c2b1b]">
              {/* Sticky modal header with iOS/Android safe-area inset */}
              <div className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink bg-cream px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-cream p-1 shadow-[2px_2px_0_#0c2b1b]">
                    <img src={logo} alt="Elite Club logo" className="h-full w-full object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-black leading-none text-ink sm:text-lg">
                      {hasTeam ? "Your Team Pass" : "Team Registration"}
                    </p>
                    <p className="mt-0.5 hidden truncate text-[11px] font-bold uppercase tracking-[0.14em] text-ink/55 sm:block">
                      Engineer Mode 2.0 • Press Esc to close
                    </p>
                    <p className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.12em] text-ink/55 sm:hidden">
                      Engineer Mode 2.0
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeModal();
                  }}
                  aria-label="Close registration form"
                  className="inline-flex h-11 min-w-[44px] shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold uppercase tracking-wider text-ink shadow-[2px_2px_0_#0c2b1b] transition hover:-translate-y-0.5 hover:bg-pink active:translate-y-0 active:bg-pink"
                >
                  <span>Close</span>
                  <X className="h-5 w-5 shrink-0" strokeWidth={2.5} />
                </button>
              </div>

              {/* Single scrollable body with Lenis scroll isolation and safe-area bottom padding */}
              <div
                data-lenis-prevent
                className="flex-1 overflow-y-auto overscroll-contain px-2 pt-2 sm:px-4 [&>section]:!py-6 sm:[&>section]:!py-8"
                style={{
                  WebkitOverflowScrolling: "touch",
                  paddingBottom: "max(2.5rem, env(safe-area-inset-bottom))",
                }}
              >
                <Suspense
                  fallback={
                    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-8 text-center">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-ink/20 border-t-leaf" />
                      <p className="text-sm font-bold text-ink/70">
                        Loading registration form…
                      </p>
                    </div>
                  }
                >
                  <Registration />
                </Suspense>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

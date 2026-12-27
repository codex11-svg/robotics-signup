import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, CheckCircle2, Clock, Lock, MessageCircle, ShieldCheck, Ticket, Users, X, Zap } from "lucide-react";
import { useJoinedTeam, useTeamPass } from "../hooks";
import { safeCommunityUrl, useRegistrationWindow } from "../lib/registrationWindow";
import { COMMUNITY_WHATSAPP_URL } from "../data/workshop";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import logo from "../assets/logo.png";

const Registration = lazy(() => import("./Registration"));

export default function RegistrationLauncher() {
  const [open, setOpen] = useState(false);
  const regWindow = useRegistrationWindow();
  const communityLink = safeCommunityUrl(regWindow.communityUrl || COMMUNITY_WHATSAPP_URL);
  const [now, setNow] = useState(() => Date.now());
  const pass = useTeamPass<{ id: string }>();

  useEffect(() => {
    if (!regWindow.closed || !regWindow.opensAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [regWindow.closed, regWindow.opensAt]);

  const targetMs = regWindow.opensAt ? new Date(regWindow.opensAt).getTime() : NaN;
  const remaining = Number.isFinite(targetMs) && targetMs > now ? targetMs - now : 0;
  const cdDays = Math.floor(remaining / 86400000);
  const cdHrs = Math.floor((remaining % 86400000) / 3600000);
  const cdMins = Math.floor((remaining % 3600000) / 60000);
  const cdSecs = Math.floor((remaining % 60000) / 1000);
  const pad2 = (n: number) => String(n).padStart(2, "0");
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
            <div className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-[2rem] border-2 border-[#22D3EE] bg-gradient-to-br from-[#141B34] via-[#1B1945] to-[#0E2836] p-6 text-center text-[#FFF8E7] shadow-[8px_8px_0_#050811] sm:mt-12 sm:p-12">
              <div className="mb-5 flex flex-col items-center justify-center gap-2">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#0B1020] bg-[#FFF8E7] p-1.5 shadow-[4px_4px_0_#050811]">
                  <img src={logo} alt="Elite Club logo" className="h-full w-full object-contain" />
                </span>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#FFF8E7]/90">
                  Elite Club • ECS, AIKTC
                </p>
              </div>
              {regWindow.closed && !hasTeam && (
                <div className="mb-5 rounded-2xl border-2 border-[#FF5D5D] bg-[#0B1020]/70 p-4 shadow-[4px_4px_0_#050811]">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5D5D] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#0B1020]">
                    <Lock className="h-3 w-3" />
                    Hype Mode • Drops Soon
                  </span>
                  <h3 className="mt-2.5 bg-gradient-to-r from-[#F5C518] via-[#22D3EE] to-[#A78BFA] bg-clip-text font-display text-2xl font-black text-transparent sm:text-3xl">
                    {regWindow.headline}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#FFF8E7]/85 sm:text-sm">
                    {regWindow.subtext}
                  </p>
                  {remaining > 0 && (
                    <div className="mt-4 grid grid-cols-4 gap-2 sm:mx-auto sm:max-w-xs">
                      {[
                        [pad2(cdDays), "Days"],
                        [pad2(cdHrs), "Hrs"],
                        [pad2(cdMins), "Min"],
                        [pad2(cdSecs), "Sec"],
                      ].map(([val, lbl]) => (
                        <div
                          key={lbl}
                          className="rounded-xl border border-[#22D3EE]/50 bg-[#141B34] py-2 text-center"
                        >
                          <p className="font-mono text-lg font-black text-[#F5C518] tabular-nums">
                            {val}
                          </p>
                          <p className="text-[9px] font-bold uppercase tracking-wider text-[#FFF8E7]/65">
                            {lbl}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  "₹600 per team (₹150 / head)",
                  "Team of 4 or solo + invite",
                  "Instant QR Team Pass",
                ].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-cream px-3 py-1 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#050811]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-leaf" />
                    {label}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setOpen(true)}
                className="btn-shine group mt-7 inline-flex w-full items-center justify-center gap-2.5 rounded-full border-2 border-ink bg-pink px-7 py-4 text-sm font-extrabold uppercase tracking-wider text-[#0B1020] shadow-[5px_5px_0_#050811] transition hover:-translate-y-1 hover:bg-pink-soft hover:shadow-[8px_8px_0_#050811] sm:mt-8 sm:w-auto sm:px-9 sm:text-[15px]"
              >
                {hasTeam ? (
                  <>
                    <Ticket className="h-5 w-5 shrink-0" />
                    Open My Team Pass
                  </>
                ) : regWindow.closed ? (
                  <>
                    <Clock className="h-5 w-5 shrink-0" />
                    {remaining > 0 ? "View Drop Countdown" : "Opening Soon • Details"}
                    <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                  </>
                ) : (
                  <>
                    <Zap className="h-5 w-5 shrink-0 fill-ink" />
                    Open Registration Form
                    <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>

              <p className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#FFF8E7]/85">
                <Users className="h-3.5 w-3.5 shrink-0 text-pink" />
                Takes about 2 minutes • Kits allocated first-come, first-served
              </p>

              {/* Highlighted note: 2-Hour Team Formation / Admin Allotment */}
              <div className="mx-auto mt-4 max-w-2xl rounded-2xl border-2 border-[#22D3EE] bg-[#102436]/95 p-4 text-left text-[#FFF8E7] shadow-[4px_4px_0_#050811] sm:p-5">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#22D3EE]">
                  No Team Within 2 Hours? We&apos;ll Allot One
                </p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[#FFF8E7]/85">
                  If you&apos;re unable to find teammates within <span className="font-extrabold text-[#FFF8E7]">2 hours</span>,
                  our admin or working team will reach out and ask whether you&apos;d like to stay solo or
                  be matched with a team. If you say yes, your admin-formed team will show up directly on your{" "}
                  <span className="font-extrabold text-[#FFF8E7]">Team Pass</span>.
                </p>
              </div>

              {/* Highlighted note: Official Workshop Group vs Open Community */}
              <div className="mx-auto mt-7 max-w-2xl rounded-2xl border-2 border-[#F5C518] bg-[#102436]/90 p-4 text-left text-[#FFF8E7] shadow-[4px_4px_0_#050811] sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-pink text-[#0B1020]">
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F5C518]">
                      Important • WhatsApp Groups
                    </p>
                    <p className="mt-1 text-sm font-medium leading-relaxed text-ink/85">
                      The <span className="font-extrabold text-ink">official workshop group link</span>{" "}
                      will unlock directly on your <span className="font-extrabold text-ink">Team Pass</span>{" "}
                      once the admin approves your team. Visitors can join the open community for
                      all general updates and announcements.
                    </p>
                    {communityLink && (
                      <a
                        href={communityLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-ink bg-[#25D366] px-4 py-2 text-xs font-extrabold text-[#062b16] shadow-[2px_2px_0_#050811] transition hover:brightness-110"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Join WhatsApp Community for Updates
                      </a>
                    )}
                  </div>
                </div>
              </div>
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
            <div className="relative flex h-full max-h-[100dvh] w-full max-w-4xl flex-col overflow-hidden bg-paper sm:h-auto sm:max-h-[90dvh] sm:rounded-[2rem] sm:border-2 sm:border-ink sm:shadow-[10px_10px_0_#050811]">
              {/* Sticky modal header with iOS/Android safe-area inset */}
              <div className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink bg-cream px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#0B1020] bg-[#FFF8E7] p-1 shadow-[2px_2px_0_#050811]">
                    <img src={logo} alt="Elite Club logo" className="h-full w-full object-contain" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-black leading-none text-ink sm:text-lg">
                      {hasTeam ? "Your Team Pass" : regWindow.closed ? "Registrations Opening Soon" : "Team Registration"}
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
                  className="inline-flex h-11 min-w-[44px] shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold uppercase tracking-wider text-ink shadow-[2px_2px_0_#050811] transition hover:-translate-y-0.5 hover:bg-pink hover:text-[#0B1020] active:translate-y-0 active:bg-pink active:text-[#0B1020]"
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
                {regWindow.closed && !hasTeam ? (
                  <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-5 py-14 text-center sm:py-20">
                    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0B1020] bg-[#FF5D5D] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#0B1020] shadow-[3px_3px_0_#050811]">
                      <Lock className="h-3.5 w-3.5" />
                      Registration Window Closed
                    </span>
                    <h3 className="mt-5 bg-gradient-to-r from-[#F5C518] via-[#22D3EE] to-[#A78BFA] bg-clip-text font-display text-3xl font-black leading-tight text-transparent sm:text-4xl">
                      {regWindow.headline}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#FFF8E7]/85 sm:text-base">
                      {regWindow.subtext}
                    </p>
                    {remaining > 0 && (
                      <div className="mt-6 grid w-full max-w-sm grid-cols-4 gap-2.5">
                        {[
                          [pad2(cdDays), "Days"],
                          [pad2(cdHrs), "Hours"],
                          [pad2(cdMins), "Mins"],
                          [pad2(cdSecs), "Secs"],
                        ].map(([val, lbl]) => (
                          <div
                            key={lbl}
                            className="rounded-2xl border-2 border-[#22D3EE] bg-[#141B34] py-3 shadow-[3px_3px_0_#050811]"
                          >
                            <p className="font-mono text-2xl font-black text-[#F5C518] tabular-nums">
                              {val}
                            </p>
                            <p className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FFF8E7]/70">
                              {lbl}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-7 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
                      {communityLink && (
                        <a
                          href={communityLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#0B1020] bg-[#25D366] px-6 py-3 text-sm font-extrabold text-[#0B1020] shadow-[4px_4px_0_#050811] transition hover:brightness-110 sm:w-auto"
                        >
                          <MessageCircle className="h-4.5 w-4.5" />
                          Join WhatsApp Community for Updates
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={closeModal}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#FFF8E7]/40 bg-[#141B34] px-6 py-3 text-sm font-extrabold text-[#FFF8E7] transition hover:border-[#F5C518] sm:w-auto"
                      >
                        <Clock className="h-4 w-4 text-[#F5C518]" />
                        Back to Workshop Info
                      </button>
                    </div>
                  </div>
                ) : (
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
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

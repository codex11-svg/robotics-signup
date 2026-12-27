import { Code2, ExternalLink, Mail, MapPin, Sparkles, Ticket, Zap } from "lucide-react";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}
import logo from "../assets/logo.png";

const EXPLORE = [
  { label: "Overview", href: "#overview" },
  { label: "Roadmap", href: "#roadmap" },
  { label: "Schedule", href: "#schedule" },
  { label: "Hardware Kit", href: "#kit" },
  { label: "Visit", href: "#visit" },
  { label: "Prep Hub", href: "#prep" },
  { label: "Register", href: "#register" },
  { label: "FAQ", href: "#faq" },
  { label: "Admin", href: "#admin" },
];

const ORGANIZER = [
  { label: "Elite Club • Electronics & Computer Science Engineering • Anjuman-I-Islam's Kalsekar Technical Campus", href: "#overview" },
];

const SOCIALS = [
  { icon: Ticket, label: "Register / My Pass", href: "#register", aria: "Register or view your team pass" },
  { icon: InstagramIcon, label: "Instagram", href: "https://www.instagram.com/eliteclub_aiktc/", aria: "Follow Elite Club on Instagram", external: true },
  { icon: MapPin, label: "Visit Campus", href: "#visit", aria: "Campus directions and visit details" },
  { icon: Mail, label: "Email", href: "mailto:engineermode@aiktc.ac.in", aria: "Email the organizing team" },
];

export default function Footer() {
  return (
    <footer className="relative bg-[#080C18] border-t-2 border-t-[#FFF8E7]/20 pt-16 pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.3fr_0.7fr_0.9fr_1fr]">
          {/* brand */}
          <div>
            <a href="#overview" className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#0B1020] bg-[#FFF8E7] p-1 shadow-[2px_2px_0_#F5C518]">
                <img src={logo} alt="e-Yantra Lab logo" className="h-full w-full object-contain" />
              </span>
              <span className="leading-tight">
                <span className="block text-[13px] font-bold tracking-[0.18em] text-[#FFF8E7]">
                  Elite <span className="text-pink">Club</span>
                </span>
                <span className="block text-[9px] font-extrabold uppercase tracking-[0.24em] text-[#FFF8E7]/70">
                  Electronics &amp; Computer Science Engineering
                </span>
              </span>
            </a>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#FFF8E7]/80">
              Engineer Mode 2.0 is a 3-day hands-on robotics &amp; mechatronics workshop
              hosted by Elite Club, Department of Electronics &amp; Computer Science
              Engineering, Anjuman-I-Islam&apos;s Kalsekar Technical Campus.
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFF8E7]/80">
              <Zap className="h-3.5 w-3.5 text-pink" />
              Learn to build. Build to compete. Zero prerequisites.
            </p>
          </div>

          {/* explore */}
          <nav>
            <p className="micro-label text-[#FFF8E7]/60">Explore</p>
            <ul className="mt-4 space-y-2.5">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="text-sm text-[#FFF8E7]/70 transition hover:text-pink">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* organizer */}
          <nav>
            <p className="micro-label text-[#FFF8E7]/60">Organizer</p>
            <ul className="mt-4 space-y-2.5">
              {ORGANIZER.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className="group inline-flex items-center gap-1.5 text-sm text-[#FFF8E7]/70 transition hover:text-pink"
                  >
                    {l.label}
                    <ExternalLink className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* contact */}
          <div>
            <p className="micro-label text-[#FFF8E7]/60">Any Questions?</p>
            <p className="mt-4 max-w-[240px] text-sm leading-relaxed text-[#FFF8E7]/80">
              Reach out to the organizing team — we usually reply within a few hours.
            </p>
            <div className="mt-5 flex gap-2.5">
              {SOCIALS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target={s.external || s.href.startsWith("http") ? "_blank" : undefined}
                  rel={s.external || s.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  aria-label={s.aria}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/10 text-[#FFF8E7] transition hover:border-pink hover:text-pink"
                >
                  <s.icon className="h-4.5 w-4.5" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* creator credit */}
        <div className="mt-14 flex justify-center">
          <div className="relative w-full max-w-2xl overflow-hidden rounded-[1.75rem] border-2 border-cream bg-paper px-6 py-6 text-center text-ink shadow-[6px_6px_0_#F5C518] sm:px-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-pink px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#0B1020] shadow-[2px_2px_0_#050811]">
              <Code2 className="h-3.5 w-3.5" />
              Website Created By
              <Sparkles className="h-3 w-3" />
            </span>
            <p className="mt-3 font-display text-2xl font-black tracking-tight text-ink sm:text-3xl">
              Nihal Asif <span className="serif-accent text-leaf">Mujawar</span>
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full border-2 border-ink bg-sun px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-ink shadow-[2px_2px_0_#050811]">
                3rd Year
              </span>
              <span className="rounded-full border-2 border-ink bg-cream px-3 py-1 text-[11px] font-extrabold text-ink shadow-[2px_2px_0_#050811]">
                Student, AIKTC ECS Department
              </span>
              <span className="rounded-full border-2 border-ink bg-leaf px-3 py-1 text-[11px] font-extrabold text-[#0B1020] shadow-[2px_2px_0_#050811]">
                Technical Head, Elite Club
              </span>
            </div>
          </div>
        </div>

        {/* bottom row */}
        <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t-2 border-t-white/10 pt-6 text-center text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#FFF8E7]/60 sm:flex-row sm:text-left">
          <p>© 2026–2027 Engineer Mode 2.0 • Elite Club • Electronics &amp; Computer Science Engineering • Anjuman-I-Islam's Kalsekar Technical Campus</p>
          <p>Learn to build • Build to create</p>
        </div>
      </div>
    </footer>
  );
}

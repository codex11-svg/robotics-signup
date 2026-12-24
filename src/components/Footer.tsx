import { Cpu, ExternalLink, Mail, MapPin, MessageCircle, Ticket, Zap } from "lucide-react";

const EXPLORE = [
  { label: "Overview", href: "#overview" },
  { label: "Roadmap", href: "#roadmap" },
  { label: "Schedule", href: "#schedule" },
  { label: "Hardware Kit", href: "#kit" },
  { label: "Prep Hub", href: "#prep" },
  { label: "Register", href: "#register" },
  { label: "FAQ", href: "#faq" },
  { label: "Admin", href: "#admin" },
];

const ORGANIZER = [
  { label: "Elite Club • Electronics & Computer Science Engineering • Anjuman Islam Kalsekar Technical Campus", href: "#overview" },
];

const SOCIALS = [
  { icon: Ticket, label: "Register / My Pass", href: "#register", aria: "Register or view your team pass" },
  { icon: MessageCircle, label: "WhatsApp Support", href: "https://wa.me/?text=Engineer%20Mode%202.0%20support", aria: "WhatsApp support", external: true },
  { icon: MapPin, label: "Location / Overview", href: "#overview", aria: "Location and overview" },
  { icon: Mail, label: "Email", href: "mailto:engineermode@aiktc.ac.in", aria: "Email the organizing team" },
];

export default function Footer() {
  return (
    <footer className="relative bg-ink border-t-2 border-t-white/10 pt-16 pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.3fr_0.7fr_0.9fr_1fr]">
          {/* brand */}
          <div>
            <a href="#overview" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-leaf/20 ring-1 ring-leaf/40">
                <Cpu className="h-5 w-5 text-leaf" />
              </span>
              <span className="leading-tight">
                <span className="block text-[13px] font-bold tracking-[0.18em] text-cream">
                  Elite <span className="text-pink">Club</span>
                </span>
                <span className="block text-[9px] font-extrabold uppercase tracking-[0.24em] text-cream/70">
                  Electronics &amp; Computer Science Engineering
                </span>
              </span>
            </a>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/80">
              Engineer Mode 2.0 is the hands-on mechatronics community of Elite Club •
              Electronics & Computer Science Engineering • Anjuman Islam Kalsekar Technical
              Campus for learning, building and creating real hardware.
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-cream/70">
              <Zap className="h-3.5 w-3.5 text-pink" />
              Built for builders. Zero prerequisites.
            </p>
          </div>

          {/* explore */}
          <nav>
            <p className="micro-label text-cream/60">Explore</p>
            <ul className="mt-4 space-y-2.5">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="text-sm text-cream/70 transition hover:text-pink">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* organizer */}
          <nav>
            <p className="micro-label text-cream/60">Organizer</p>
            <ul className="mt-4 space-y-2.5">
              {ORGANIZER.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className="group inline-flex items-center gap-1.5 text-sm text-cream/70 transition hover:text-pink"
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
            <p className="micro-label text-cream/60">Any Questions?</p>
            <p className="mt-4 max-w-[240px] text-sm leading-relaxed text-cream/80">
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
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/10 text-cream transition hover:border-pink hover:text-pink"
                >
                  <s.icon className="h-4.5 w-4.5" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* bottom row */}
        <div className="mt-14 flex flex-col items-center justify-between gap-3 border-t-2 border-t-white/10 pt-6 text-[11px] font-extrabold uppercase tracking-[0.18em] text-cream/60 sm:flex-row">
          <p>© 2026–2027 Engineer Mode 2.0 • Elite Club • Electronics &amp; Computer Science Engineering • Anjuman Islam Kalsekar Technical Campus</p>
          <p>Learn to build - Build to create</p>
        </div>
      </div>
    </footer>
  );
}

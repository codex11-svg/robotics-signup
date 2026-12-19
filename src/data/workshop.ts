/* ------------------------------------------------------------------ */
/*  Workshop configuration — tweak dates / content here                */
/* ------------------------------------------------------------------ */

export const PRICE_PER_HEAD = 150;
export const MAX_TEAM_SIZE = 4;
export const TOTAL_TEAMS = 15;
export const INITIAL_TEAMS = 11;

/** Recent registrations shown in the live activity ticker (social proof). */
export const RECENT_TEAMS: { team: string; action: string; mins: number }[] = [
  { team: "Circuit Breakers", action: "just locked in their kit", mins: 1 },
  { team: "Voltage", action: "claimed a team spot", mins: 3 },
  { team: "RoboX", action: "registered 4 members", mins: 6 },
  { team: "Pixel Bots", action: "just registered", mins: 9 },
  { team: "Tech Titans", action: "secured their RC car kit", mins: 12 },
  { team: "Byte Squad", action: "joined the batch", mins: 15 },
  { team: "Spark Minds", action: "claimed a team spot", mins: 18 },
  { team: "Gear Heads", action: "just registered", mins: 22 },
];

/** Kickoff is always 18 days out so the countdown never goes stale. */
const now = new Date();
export const KICKOFF = new Date(
  now.getFullYear(),
  now.getMonth(),
  now.getDate() + 18,
  9,
  0,
  0,
  0
);

export const DAY_DATES: Date[] = [0, 1, 2].map((i) => {
  const d = new Date(KICKOFF);
  d.setDate(d.getDate() + i);
  return d;
});

export const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const fmtShort = (d: Date) =>
  d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/* ------------------------------------------------------------------ */
/*  Schedule                                                           */
/* ------------------------------------------------------------------ */

export interface SessionItem {
  title: string;
  desc: string;
}

export interface Session {
  name: string;
  time: string;
  items: SessionItem[];
}

export interface DayPlan {
  title: string;
  tagline: string;
  sessions: Session[];
}

export const SCHEDULE: DayPlan[] = [
  {
    title: "Electronics Core",
    tagline: "Electronics soldering and circuit board testing",
    sessions: [
      {
        name: "Session 1: Basic Electronics",
        time: "9:00 AM – 12:30 PM",
        items: [
          { title: "Inauguration", desc: "Kickoff briefing, team intros & safety walkthrough" },
          { title: "Soldering", desc: "Solder ESP header pins like a pro" },
          { title: "Multimeter", desc: "Check solder bridges, resistance, voltage, continuity & more" },
        ],
      },
      {
        name: "Session 2: Systems & Sensors",
        time: "1:30 PM – 5:00 PM",
        items: [
          { title: "Protocols", desc: "Serial communication basics — how boards talk" },
          { title: "Sensor Fusion", desc: "Combining sensor inputs for smarter decisions" },
          { title: "Datasheets", desc: "Component pinout reading, decoded" },
        ],
      },
    ],
  },
  {
    title: "Mechanical Core",
    tagline: "Design the machine before you build it",
    sessions: [
      {
        name: "Session 1: 3D Modelling",
        time: "9:00 AM – 12:30 PM",
        items: [
          { title: "Onshape CAD", desc: "Learn Onshape — the fastest growing 3D CAD software" },
          { title: "Sketch & Extrude", desc: "Design your RC car chassis from a blank canvas" },
          { title: "Assemble", desc: "Mate parts, add constraints, export for build" },
        ],
      },
      {
        name: "Session 2: Inverse Kinematics",
        time: "1:30 PM – 5:00 PM",
        items: [
          { title: "Joint Angles", desc: "Calculate joint angles for robotic motion control" },
          { title: "Servo Mapping", desc: "Translate math into real servo movement" },
          { title: "Calibration", desc: "Tune your mechanism until it moves true" },
        ],
      },
    ],
  },
  {
    title: "Test & Challenge",
    tagline: "Build it. Drive it. Win it.",
    sessions: [
      {
        name: "Session 1: RC Car Build",
        time: "9:00 AM – 12:30 PM",
        items: [
          { title: "Assembly", desc: "Assemble your custom RC car from your own CAD design" },
          { title: "Wiring", desc: "Motor, battery & controller — wired by your team" },
          { title: "Test Drive", desc: "First drive of the machine you engineered" },
        ],
      },
      {
        name: "Session 2: Mystery Box & Valedictory",
        time: "1:30 PM – 5:00 PM",
        items: [
          { title: "Mystery Box", desc: "Skill-based competition built around what you learned" },
          { title: "Trophies", desc: "Podium finishes for the top engineering teams" },
          { title: "Certificates", desc: "Official AIKTC certificate (with e-Yantra, IIT Bombay) for every participant" },
        ],
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Prep checklist                                                     */
/* ------------------------------------------------------------------ */

export interface ChecklistItem {
  id: string;
  label: string;
  hint?: string;
  href?: string;
}

export const CHECKLIST: ChecklistItem[] = [
  { id: "onshape", label: "Create your free Onshape account", hint: "onshape.com — takes 2 minutes", href: "https://www.onshape.com" },
  { id: "team", label: "Form your team of up to 4", hint: "Solo? Register now, team up later" },
  { id: "laptop", label: "Charge your laptop & pack the charger", hint: "You'll be CAD-ing all of Day 2" },
  { id: "regid", label: "Save your Team Registration ID", hint: "Screenshot it or copy it below" },
  { id: "app", label: "Install the Onshape mobile app", hint: "Handy for quick design checks" },
  { id: "idcard", label: "Bring your college ID card", hint: "Needed for kit checkout" },
  { id: "whatsapp", label: "Join the workshop WhatsApp group", hint: "Live updates & teammate coordination" },
  { id: "video", label: "Watch the 5-min soldering safety video", hint: "So Day 1 starts at full speed" },
];

/* ------------------------------------------------------------------ */
/*  FAQ                                                                */
/* ------------------------------------------------------------------ */

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Do I need prior coding or robotics experience?",
    a: "No — zero prerequisites! The workshop is designed for complete beginners. Mentors walk you through every step, from your first solder joint to your first test drive.",
  },
  {
    q: "Can I register alone without a team of 4?",
    a: "Yes! Teams can be 1 to 4 members at ₹150 per head. Register solo, then share your secure invite link so friends can join your team — you review and confirm each request yourself.",
  },
  {
    q: "Can I choose who is on my team?",
    a: "Absolutely — you are in full control. Your team only grows through your invite link, and every join request needs your confirmation before the person is added. You can decline anyone, and solo registrations are never auto-assigned to a team.",
  },
  {
    q: "I registered solo — how do I add a friend to my team?",
    a: "From your Team Pass, generate a secure invite link (it expires in 72 hours and can be revoked anytime). Share it with your friend — they claim a seat with their own details and send you a join receipt. You review and confirm it on your device, and they're added to your team instantly. Your Registration ID and personal details are never shared in the link.",
  },
  {
    q: "Do we really get to keep the RC car and kit?",
    a: "Yes — take home every single component. Your RC car, the full 12+ part sensor kit, and everything you built with is yours to keep forever.",
  },
  {
    q: "Are certificates officially recognized?",
    a: "Yes. Every participant receives an official certificate from SOET, AIKTC in collaboration with e-Yantra, IIT Bombay — a real credential you can add to your resume and LinkedIn profile.",
  },
  {
    q: "Is food / refreshments covered?",
    a: "Yes! Refreshments are included on all 3 days, so you can focus purely on building. Zero stress, all energy.",
  },
];

/* ------------------------------------------------------------------ */
/*  Add-to-calendar (.ics)                                             */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, "0");
const icsDate = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

export function buildICS(): string {
  const events = DAY_DATES.map((d, i) => {
    const start = new Date(d);
    start.setHours(9, 0, 0, 0);
    const end = new Date(d);
    end.setHours(17, 0, 0, 0);
    return [
      "BEGIN:VEVENT",
      `UID:soet-aiktc-workshop-day${i + 1}@aiktc.ac.in`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(start)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:Robotics & Electronics Workshop — Day ${i + 1}: ${SCHEDULE[i].title}`,
      `DESCRIPTION:${SCHEDULE[i].tagline}. Bring your laptop, charger and Registration ID.`,
      "LOCATION:SOET, AIKTC Campus, New Panvel, Navi Mumbai",
      "END:VEVENT",
    ].join("\r\n");
  }).join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SOET AIKTC//Workshop//EN",
    "CALSCALE:GREGORIAN",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
}

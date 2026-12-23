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
          { title: "Soldering and Multimeter", desc: "Start from basics with hands-on lab equipment — practice soldering and measure circuits with a multimeter." },
          { title: "Hardware Prompting", desc: "Use AI to create hardware and interface components using AI." },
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
          { title: "Certificates", desc: "Engineer Mode 2.0 certificate for every participant" },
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
  { id: "team", label: "Form your team of 4 members", hint: "Registration is ₹600 per team" },
  { id: "laptop", label: "Charge your laptop & pack the charger", hint: "You'll be CAD-ing all of Day 2" },
  { id: "regid", label: "Save your Team Registration ID", hint: "Screenshot it or copy it below" },
  { id: "arduino", label: "Install Arduino IDE", hint: "Required for the hardware sessions" },
  { id: "idcard", label: "Bring your college ID card", hint: "Needed for kit checkout" },
  { id: "whatsapp", label: "Join the workshop WhatsApp group", hint: "Live updates & teammate coordination" },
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
    a: "Yes. You can register solo and pay the full team fee of ₹600 (which covers all 4 seats), then add up to 3 teammates later through your Team Pass. The fee works out to ₹150 per head once the team is complete.",
  },
  {
    q: "Can I choose who is on my team?",
    a: "Yes. Your team should contain exactly 4 members, and you control who joins through the team invitation process.",
  },
  {
    q: "How do I complete my team of 4?",
    a: "From your Team Pass, generate a secure invite link and share it with up to 3 teammates. Each teammate claims a seat with their details, which you confirm from the pass.",
  },
  {
    q: "Do we really get to keep the RC car and kit?",
    a: "Yes — take home every single component. Your RC car, the full 12+ part sensor kit, and everything you built with is yours to keep forever.",
  },
  {
    q: "Are certificates officially recognized?",
    a: "Yes. Every participant receives an Engineer Mode 2.0 workshop certificate officially recognized by eYantra, along with the eYantra logo.",
  },
  {
    q: "Is food / refreshments covered?",
    a: "Snacks are provided during the workshop. Lunch is not included.",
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
      "LOCATION:Anjuman Islam Kalsekar Technical Campus",
      "END:VEVENT",
    ].join("\r\n");
  }).join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Engineer Mode 2.0 Elite Club//Workshop//EN",
    "CALSCALE:GREGORIAN",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
}

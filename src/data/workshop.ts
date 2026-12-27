/* ------------------------------------------------------------------ */
/*  Workshop configuration — tweak dates / content here                */
/* ------------------------------------------------------------------ */

export const PRICE_PER_HEAD = 150;
export const MAX_TEAM_SIZE = 4;
export const TOTAL_TEAMS = 15;
export const INITIAL_TEAMS = 11;

/** Optional public WhatsApp Community link for visitors & general updates.
 *  Set VITE_COMMUNITY_WHATSAPP_URL in .env / Vercel env vars. */
export const COMMUNITY_WHATSAPP_URL =
  import.meta.env.VITE_COMMUNITY_WHATSAPP_URL ?? "";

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

/* Kickoff is anchored to Asia/Kolkata (IST, UTC+05:30) — Tue, 19 Jan 2027,
 * 9:00 AM IST. Dates never drift based on the viewer's timezone. */
const IST_OFFSET_MINUTES = 5 * 60 + 30;

function istDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0
): Date {
  return new Date(
    Date.UTC(year, month, day, hour, minute - IST_OFFSET_MINUTES)
  );
}

export const KICKOFF = istDate(2027, 0, 19, 9, 0);
export const WORKSHOP_DATES = [0, 1, 2].map((i) => istDate(2027, 0, 19 + i));
export const DAY_DATES = WORKSHOP_DATES;

export const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export const fmtShort = (d: Date) =>
  d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });

/* ------------------------------------------------------------------ */
/*  Schedule                                                           */
/* ------------------------------------------------------------------ */

export interface SessionItem {
  title: string;
  desc: string;
  time: string;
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
          { title: "Inauguration", desc: "Kickoff briefing, team intros & safety walkthrough.", time: "9:00 – 9:20 AM" },
          { title: "Soldering and Multimeter", desc: "Start from basics with hands-on lab equipment — practice soldering and measure circuits with a multimeter.", time: "9:20 – 10:30 AM" },
          { title: "Break", desc: "Refreshments and mentor floor hours.", time: "10:30 – 10:45 AM" },
          { title: "Hardware Prompting", desc: "Use AI to create hardware and interface components with AI.", time: "10:45 AM – 12:00 PM" },
          { title: "Mini Build Check", desc: "Teams troubleshoot their first circuit with a mentor.", time: "12:00 – 12:30 PM" },
        ],
      },
      {
        name: "Session 2: Systems & Sensors",
        time: "1:30 PM – 5:00 PM",
        items: [
          { title: "Protocols", desc: "Serial communication basics — how boards talk.", time: "1:30 – 2:15 PM" },
          { title: "Sensor Fusion", desc: "Combining sensor inputs for smarter decisions.", time: "2:15 – 3:15 PM" },
          { title: "Break", desc: "Refreshments and mentor floor hours.", time: "3:15 – 3:30 PM" },
          { title: "Datasheets & Bench Exercise", desc: "Component pinout reading, decoded, then a guided bench exercise.", time: "3:30 – 4:30 PM" },
          { title: "Day 1 Recap & Cleanup", desc: "Share results, log learnings and reset the lab for Day 2.", time: "4:30 – 5:00 PM" },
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
          { title: "Onshape CAD", desc: "Learn Onshape — the fastest growing 3D CAD software.", time: "9:00 – 10:15 AM" },
          { title: "Sketch & Extrude", desc: "Design your RC car chassis from a blank canvas.", time: "10:15 – 11:15 AM" },
          { title: "Break", desc: "Refreshments and mentor floor hours.", time: "11:15 – 11:30 AM" },
          { title: "Assemble", desc: "Mate parts, add constraints, export for build.", time: "11:30 AM – 12:30 PM" },
        ],
      },
      {
        name: "Session 2: Inverse Kinematics",
        time: "1:30 PM – 5:00 PM",
        items: [
          { title: "Joint Angles", desc: "Calculate joint angles for robotic motion control.", time: "1:30 – 2:30 PM" },
          { title: "Servo Mapping", desc: "Translate math into real servo movement.", time: "2:30 – 3:30 PM" },
          { title: "Break", desc: "Refreshments and mentor floor hours.", time: "3:30 – 3:45 PM" },
          { title: "Calibration", desc: "Tune your mechanism until it moves true.", time: "3:45 – 4:40 PM" },
          { title: "Day 2 Recap & Cleanup", desc: "Review models, log learnings and reset the lab for Day 3.", time: "4:40 – 5:00 PM" },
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
          { title: "Assembly", desc: "Assemble your custom RC car from your own CAD design.", time: "9:00 – 10:30 AM" },
          { title: "Wiring", desc: "Motor, battery & controller — wired by your team.", time: "10:30 – 11:30 AM" },
          { title: "Break", desc: "Refreshments and mentor floor hours.", time: "11:30 – 11:45 AM" },
          { title: "Test Drive", desc: "First drive of the machine you engineered.", time: "11:45 AM – 12:30 PM" },
        ],
      },
      {
        name: "Session 2: Mystery Box & Valedictory",
        time: "1:30 PM – 5:00 PM",
        items: [
          { title: "Mystery Box", desc: "Skill-based competition built around what you learned.", time: "1:30 – 3:00 PM" },
          { title: "Break", desc: "Refreshments and judge consultations.", time: "3:00 – 3:15 PM" },
          { title: "Trophies", desc: "Podium finishes for the top engineering teams.", time: "3:15 – 4:00 PM" },
          { title: "Certificates", desc: "IITB e-Yantra Lab Initiative certificate for every participant.", time: "4:00 – 4:40 PM" },
          { title: "Valedictory & Cleanup", desc: "Closing remarks, group photo and lab reset.", time: "4:40 – 5:00 PM" },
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
    a: "Yes. Every participant receives an Engineer Mode 2.0 workshop certificate under the IITB e-Yantra Lab Initiative, co-signed by Elite Club (ECS, AIKTC) at Anjuman-I-Islam’s Kalsekar Technical Campus.",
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
const IST_MS = 5.5 * 60 * 60 * 1000;

/** Format a Date as its Asia/Kolkata wall-clock time (for TZID=Asia/Kolkata). */
const istWallDate = (d: Date) => {
  const ist = new Date(d.getTime() + IST_MS);
  return `${ist.getUTCFullYear()}${pad(ist.getUTCMonth() + 1)}${pad(ist.getUTCDate())}T${pad(
    ist.getUTCHours()
  )}${pad(ist.getUTCMinutes())}00`;
};

const icsStamp = () =>
  `${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;

export function buildICS(): string {
  const events = WORKSHOP_DATES.map((_, i) => {
    const start = istDate(2027, 0, 19 + i, 9, 0);
    const end = istDate(2027, 0, 19 + i, 17, 0);
    return [
      "BEGIN:VEVENT",
      `UID:engineer-mode-2-day${i + 1}@aiktc.ac.in`,
      `DTSTAMP:${icsStamp()}`,
      `DTSTART;TZID=Asia/Kolkata:${istWallDate(start)}`,
      `DTEND;TZID=Asia/Kolkata:${istWallDate(end)}`,
      `SUMMARY:Engineer Mode 2.0 — Day ${i + 1}: ${SCHEDULE[i].title}`,
      `DESCRIPTION:${SCHEDULE[i].tagline}. Bring your laptop, charger and Registration ID.`,
      "LOCATION:Anjuman-I-Islam’s Kalsekar Technical Campus",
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

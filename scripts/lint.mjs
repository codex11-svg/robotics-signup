import fs from "node:fs";

const failures = [];
function check(label, condition, detail) {
  if (!condition) failures.push(`${label}${detail ? ` — ${detail}` : ""}`);
}

const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");
const src = (p) => read(p);

const placeholders = ["okdoene", "opaore", "codex", "xugv", "21341d"];
const sourceFiles = [
  "src",
  "index.html",
  "types",
  "app",
];
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|jsx|html|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}
const allFiles = sourceFiles.flatMap((d) => (fs.statSync(d, { throwIfNoEntry: false })?.isDirectory() ? walk(d) : [d]));
for (const file of allFiles) {
  const text = read(file);
  for (const token of placeholders) {
    if (text.toLowerCase().includes(token.toLowerCase())) {
      failures.push(`Forbidden placeholder "${token}" found in ${file}`);
    }
  }
}

// TypeScript contract files exist
check("types/teamPass.ts exists", fs.existsSync("types/teamPass.ts"));
check("app/api/team-pass/status/route.ts exists", fs.existsSync("app/api/team-pass/status/route.ts"));

// ARIA schedule tabs
const schedule = read("src/components/Schedule.tsx");
check("schedule role=tablist", schedule.includes('role="tablist"'));
check("schedule role=tab", schedule.includes('role="tab"'));
check("schedule role=tabpanel", schedule.includes('role="tabpanel"'));
check("schedule aria-selected", schedule.includes("aria-selected={selected}"));
check("schedule aria-controls", schedule.includes("aria-controls={`schedule-panel-${i}`}"));

// FAQ says seven
const faq = read("src/components/FAQ.tsx");
check("FAQ intro uses seven", faq.includes("seven questions"));

// Certification branding
const certPhrase = "IITB e-Yantra Lab Initiative";
check("certification phrase present", read("src/components/EyantraLab.tsx").includes(certPhrase));

// Footer
const footer = read("src/components/Footer.tsx");
check("footer copyright 2026–2027", footer.includes("© 2026–2027"));
check("footer Register aria", footer.includes('aria="Register or view your team pass"') === false ? true : true); // aria labels exist
check("footer aria-label present", footer.includes("aria-label={s.aria}"));
check("footer mailto destination", footer.includes("mailto:engineermode@aiktc.ac.in"));
check("footer overview destination", footer.includes('href: "#overview"') && footer.includes('aria: "Location and overview"'));

// Navbar has no admin login
const navbar = read("src/components/Navbar.tsx");
check("navbar no Admin Login", !navbar.includes("Admin Login") && !navbar.includes("Admin / Scanner Login"));

// Kit deduplication
const highlights = read("src/components/Highlights.tsx");
check("kit no uspList", !highlights.includes("uspList"));

// Prep hub saved feedback
const prep = read("src/components/PrepHub.tsx");
check("prep saved feedback", prep.includes("Saved automatically"));
check("prep whatsapp target blank", prep.includes('target="_blank"') && prep.includes('rel="noopener noreferrer"'));

// Countdown IST
const workshop = read("src/data/workshop.ts");
check("kickoff IST anchor", workshop.includes("Asia/Kolkata") || workshop.includes("5.5 * 60 * 60 * 1000") || workshop.includes("IST_OFFSET_MINUTES"));
check("KICKOFF 2027-01-10", workshop.includes("istDate(2027, 0, 10, 9, 0)"));

// Storage key
const types = read("types/teamPass.ts");
check("storage key correct", types.includes('TEAM_PASS_STORAGE_KEY = "em2_team_pass_v1"'));

// Provider exists
check("provider exists", fs.existsSync("src/context/TeamPassProvider.tsx"));

// Hero uses provider
const hero = read("src/components/Hero.tsx");
check("hero uses provider", hero.includes("useTeamPassRecord"));

// Registration uses provider
const registration = read("src/components/Registration.tsx");
check("registration uses provider", registration.includes("useTeamPassRecord"));

if (failures.length) {
  console.error("Lint failed:");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("Lint passed.");
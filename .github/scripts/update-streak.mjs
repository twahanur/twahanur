// Updates the "last 30 days" coding card at the top of README.md
// using GitHub's contribution calendar. Runs in GitHub Actions (Node 20+, no dependencies).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const USER = process.env.GH_USERNAME || "twahanur";
const TOKEN = process.env.GH_TOKEN;
const README = process.env.README_PATH || "README.md";
const CARD = "assets/last-30-days.svg";
const HERO = "assets/hero.svg";
const CAREER_START = new Date("2022-01-01T00:00:00+06:00"); // started programming professionally
const START = "<!--START_SECTION:streak-->";
const END = "<!--END_SECTION:streak-->";

async function fetchDays() {
  const query = `query($login:String!){ user(login:$login){ contributionsCollection{ contributionCalendar{ weeks{ contributionDays{ date contributionCount } } } } } }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login: USER } }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.user.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function computeStats(days) {
  // Current streak: count back from today; if today has no contributions yet, start from yesterday.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let current = 0;
  for (; i >= 0 && days[i].count > 0; i--) current++;

  let longest = 0, run = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; longest = Math.max(longest, run); }

  const last30 = days.slice(-30);
  const active30 = last30.filter((d) => d.count > 0).length;
  const total30 = last30.reduce((s, d) => s + d.count, 0);
  return { current, longest, active30, total30, last30 };
}

const plural = (n) => `${n} day${n === 1 ? "" : "s"}`;
const fmt = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function renderCard(s) {
  const W = 840, H = 200, perfect = s.active30 === 30;
  // GitHub's own palette: neutral surface, one green accent
  const levels = ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"];
  const level = (c) => (c === 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4);
  const cell = 18, gap = 5, gx = 462, gy = 78;

  const cells = s.last30.map((d, i) => {
    const x = gx + (i % 15) * (cell + gap), y = gy + Math.floor(i / 15) * (cell + gap);
    return `<rect class="c" style="animation-delay:${(i * 0.03).toFixed(2)}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${levels[level(d.count)]}"><title>${d.date}: ${d.count} contributions</title></rect>`;
  }).join("");

  const label = perfect ? "PERFECT MONTH · CODED EVERY DAY" : "DAYS CODED · LAST 30 DAYS";
  const big = perfect ? `${s.current}` : `${s.active30}`;
  const unit = perfect ? "day streak" : "/ 30 days";
  const range = s.last30.length ? `${fmt(s.last30[0].date)} – ${fmt(s.last30.at(-1).date)}` : "";
  const legendY = gy + 2 * (cell + gap) + 18;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<style>
.c{animation:fade .4s ease backwards}
@keyframes fade{from{opacity:0}}
</style>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="#0d1117" stroke="#30363d"/>
<text x="36" y="50" fill="#8b949e" font-size="12" font-weight="600" letter-spacing="1.5">${label}</text>
<text x="36" y="118" fill="#e6edf3" font-size="60" font-weight="700">${big}<tspan dx="10" fill="#8b949e" font-size="18" font-weight="500">${unit}</tspan></text>
<line x1="36" y1="140" x2="400" y2="140" stroke="#21262d"/>
<text x="36" y="166" fill="#8b949e" font-size="13">Current streak <tspan fill="#e6edf3" font-weight="600">${plural(s.current)}</tspan><tspan dx="22">Longest</tspan> <tspan fill="#e6edf3" font-weight="600">${plural(s.longest)}</tspan><tspan dx="22">Contributions</tspan> <tspan fill="#e6edf3" font-weight="600">${s.total30}</tspan></text>
<text x="${gx}" y="50" fill="#8b949e" font-size="12">${range}</text>
${cells}
<text x="${gx}" y="${legendY + 10}" fill="#6e7681" font-size="11">Less</text>
${levels.map((c, i) => `<rect x="${gx + 30 + i * 15}" y="${legendY}" width="11" height="11" rx="2" fill="${c}"/>`).join("")}
<text x="${gx + 30 + 5 * 15 + 4}" y="${legendY + 10}" fill="#6e7681" font-size="11">More</text>
</svg>`;
}

// Whole years since CAREER_START, shown as "4+", "5+", ...
export function yearsOfExperience(now = new Date()) {
  let y = now.getUTCFullYear() - CAREER_START.getUTCFullYear();
  const anniversary = new Date(CAREER_START); anniversary.setUTCFullYear(CAREER_START.getUTCFullYear() + y);
  if (now < anniversary) y--;
  return `${y}+`;
}

export function render(s) {
  const v = `${s.last30.at(-1)?.date}-${s.active30}-${s.current}-${s.total30}`;
  return [
    START,
    `<p align="center"><img width="100%" src="./${CARD}?v=${v}" alt="${s.active30}/30 days coded in the last 30 days · current streak ${plural(s.current)}" /></p>`,
    END,
  ].join("\n");
}

async function main() {
  const years = yearsOfExperience();
  const stats = computeStats(await fetchDays());
  const svg = renderCard(stats);
  let prev = ""; try { prev = readFileSync(CARD, "utf8"); } catch {}

  const readme = readFileSync(README, "utf8");
  const a = readme.indexOf(START), b = readme.indexOf(END);
  if (a === -1 || b === -1) throw new Error("Streak markers not found in README");
  const next = (readme.slice(0, a) + render(stats) + readme.slice(b + END.length))
    .replace(/<!--YEARS-->.*?<!--\/YEARS-->/g, `<!--YEARS-->${years}<!--/YEARS-->`);

  let hero = "", nextHero = "";
  try { hero = readFileSync(HERO, "utf8"); nextHero = hero.replace(/(id="years">)[^<]*(<)/, `$1${years}$2`); } catch {}

  if (prev === svg && next === readme && nextHero === hero) { console.log("No change — skipping update."); return; }
  mkdirSync("assets", { recursive: true });
  writeFileSync(CARD, svg);
  writeFileSync(README, next);
  if (hero) writeFileSync(HERO, nextHero);
  console.log({ years, ...stats, last30: undefined });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) main().catch((e) => { console.error(e); process.exit(1); });

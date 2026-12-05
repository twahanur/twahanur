// Updates the "Coding Streak" block in README.md using GitHub's contribution calendar.
// Runs in GitHub Actions (Node 20+, no dependencies).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const USER = process.env.GH_USERNAME || "twahanur";
const TOKEN = process.env.GH_TOKEN;
const README = process.env.README_PATH || "README.md";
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
  const best = last30.reduce((m, d) => (d.count > m.count ? d : m), { count: 0, date: "-" });
  return { current, longest, active30, total30, consistency: Math.round((active30 / 30) * 100), last30, best };
}

const badge = (label, value, color, logo) =>
  `<img src="https://img.shields.io/badge/${encodeURIComponent(label)}-${encodeURIComponent(value)}-${color}?style=for-the-badge${logo ? `&logo=${logo}&logoColor=white` : ""}" alt="${label}: ${value}" />`;


export function renderCard(s) {
  const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
  const W = 840, H = 230, perfect = s.active30 === 30;
  const accent = perfect ? "#FF6B35" : "#A78BFA";
  const color = (c) => (c === 0 ? "#21262d" : c < 3 ? "#3b2a6b" : c < 6 ? "#5b3fb0" : c < 10 ? "#7f5af0" : "#b69cff");
  const cell = 19, gap = 5, gx = 448, gy = 92;
  const cells = s.last30.map((d, i) => {
    const x = gx + (i % 15) * (cell + gap), y = gy + Math.floor(i / 15) * (cell + gap);
    const fill = perfect && d.count > 0 ? "#FF6B35" : color(d.count);
    return `<rect class="c" style="animation-delay:${(i * 0.04).toFixed(2)}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${fill}"><title>${d.date}: ${d.count} contributions</title></rect>`;
  }).join("");
  const pct = s.active30 / 30, r = 52, C = 2 * Math.PI * r;
  const big = perfect ? `${s.current}` : `${s.active30}`;
  const bigSub = perfect ? "DAY STREAK" : "/ 30 DAYS";
  const title = perfect ? "PERFECT MONTH — CODED EVERY SINGLE DAY" : "DAYS CODED IN THE LAST 30 DAYS";
  const first = s.last30[0]?.date ?? "", last = s.last30.at(-1)?.date ?? "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI',Ubuntu,'Helvetica Neue',sans-serif">
<style>
.c{animation:pop .45s ease backwards}
@keyframes pop{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.ring{stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - pct)).toFixed(1)};animation:fill 1.4s ease-out .2s backwards}
@keyframes fill{from{stroke-dashoffset:${C.toFixed(1)}}}
.glow{animation:pulse 2s ease-in-out infinite}
@keyframes pulse{50%{opacity:.55}}
</style>
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f0c29"/><stop offset="1" stop-color="#1b1640"/></linearGradient></defs>
<rect width="${W}" height="${H}" rx="18" fill="url(#bg)" stroke="${accent}" stroke-opacity=".45"/>
<text x="32" y="44" fill="${accent}" font-size="15" font-weight="700" letter-spacing="2" class="${perfect ? "glow" : ""}">${title}</text>
<g transform="translate(110,138)">
  <circle r="${r}" fill="none" stroke="#2a2550" stroke-width="12"/>
  <circle class="ring" r="${r}" fill="none" stroke="${accent}" stroke-width="12" stroke-linecap="round" transform="rotate(-90)"/>
  <text y="8" text-anchor="middle" fill="#fff" font-size="30" font-weight="800">${Math.round(pct * 100)}%</text>
</g>
<text x="200" y="138" fill="#fff" font-size="64" font-weight="800">${big}<tspan dx="10" fill="#c9c3ff" font-size="18" font-weight="600">${bigSub}</tspan></text>
<text x="200" y="170" fill="#8b86b8" font-size="14">Current streak: <tspan fill="#fff" font-weight="700">${days(s.current)}</tspan></text>
<text x="200" y="192" fill="#8b86b8" font-size="14">Longest streak: <tspan fill="#fff" font-weight="700">${days(s.longest)}</tspan>   ·   <tspan fill="#fff" font-weight="700">${s.total30}</tspan> contributions</text>
<text x="${gx}" y="80" fill="#8b86b8" font-size="12">${first}  →  ${last}</text>
${cells}
${perfect ? `<text x="${gx}" y="${gy + 2 * (cell + gap) + 22}" fill="#FF6B35" font-size="12" font-weight="700">30 / 30 days — keep the fire going!</text>` : `<text x="${gx}" y="${gy + 2 * (cell + gap) + 22}" fill="#6e6a99" font-size="11">Less</text>
${["#21262d", "#3b2a6b", "#5b3fb0", "#7f5af0", "#b69cff"].map((c, i) => `<rect x="${gx + 32 + i * 16}" y="${gy + 2 * (cell + gap) + 12}" width="12" height="12" rx="3" fill="${c}"/>`).join("")}
<text x="${gx + 32 + 5 * 16 + 4}" y="${gy + 2 * (cell + gap) + 22}" fill="#6e6a99" font-size="11">More</text>`}
</svg>`;
}

export function render(s) {
  const level = (c) => (c === 0 ? "⬛" : c < 3 ? "🟫" : c < 6 ? "🟨" : c < 10 ? "🟧" : "🟩");
  const strip = s.last30.map((d) => level(d.count)).join("");
  const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
  return [
    START,
    `<p align="center"><img width="100%" src="./assets/last-30-days.svg?v=${s.last30.at(-1)?.date}-${s.active30}-${s.current}-${s.total30}" alt="${s.active30}/30 days coded in the last 30 days, current streak ${days(s.current)}" /></p>`,
    ``,
    `<p align="center">`,
    `  ${badge("🔥 Current Streak", days(s.current), "ff6b35")}`,
    `  ${badge("🏅 Longest Streak", days(s.longest), "f7c948")}`,
    `</p>`,
    `<p align="center">`,
    `  ${badge("📅 Last 30 Days", `${s.active30}/30 days coded`, "2ea043")}`,
    `  ${badge("🎯 Consistency", `${s.consistency}%`, "8957e5")}`,
    `  ${badge("⚡ Contributions (30d)", `${s.total30}`, "1f6feb")}`,
    `</p>`,
    ``,
    `<p align="center"><sub>Last 30 days →</sub><br/>${strip}<br/><sub>⬛ none &nbsp; 🟫 1-2 &nbsp; 🟨 3-5 &nbsp; 🟧 6-9 &nbsp; 🟩 10+</sub></p>`,
    END,
  ].join("\n");
}

async function main() {
  const stats = computeStats(await fetchDays());
  const readme = readFileSync(README, "utf8");
  const a = readme.indexOf(START), b = readme.indexOf(END);
  if (a === -1 || b === -1) throw new Error("Streak markers not found in README");
  mkdirSync("assets", { recursive: true });
  const svg = renderCard(stats);
  let prev = ""; try { prev = readFileSync("assets/last-30-days.svg", "utf8"); } catch {}
  if (prev === svg) { console.log("No change in contributions — skipping update."); return; }
  writeFileSync("assets/last-30-days.svg", svg);
  writeFileSync(README, readme.slice(0, a) + render(stats) + readme.slice(b + END.length));
  console.log(stats);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) main().catch((e) => { console.error(e); process.exit(1); });

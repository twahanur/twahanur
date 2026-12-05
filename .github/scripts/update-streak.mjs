// Updates the "Coding Streak" block in README.md using GitHub's contribution calendar.
// Runs in GitHub Actions (Node 20+, no dependencies).
import { readFileSync, writeFileSync } from "node:fs";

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

export function render(s) {
  const level = (c) => (c === 0 ? "⬛" : c < 3 ? "🟫" : c < 6 ? "🟨" : c < 10 ? "🟧" : "🟩");
  const strip = s.last30.map((d) => level(d.count)).join("");
  const now = new Date().toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
  return [
    START,
    `<p align="center">`,
    `  ${badge("🔥 Current Streak", `${s.current} days`, "ff6b35")}`,
    `  ${badge("🏅 Longest Streak", `${s.longest} days`, "f7c948")}`,
    `</p>`,
    `<p align="center">`,
    `  ${badge("📅 Last 30 Days", `${s.active30}/30 days coded`, "2ea043")}`,
    `  ${badge("🎯 Consistency", `${s.consistency}%`, "8957e5")}`,
    `  ${badge("⚡ Contributions (30d)", `${s.total30}`, "1f6feb")}`,
    `</p>`,
    ``,
    `<p align="center"><sub>Last 30 days →</sub><br/>${strip}<br/><sub>⬛ none &nbsp; 🟫 1-2 &nbsp; 🟨 3-5 &nbsp; 🟧 6-9 &nbsp; 🟩 10+ &nbsp;·&nbsp; Auto-updated ${now} (Dhaka)</sub></p>`,
    END,
  ].join("\n");
}

async function main() {
  const stats = computeStats(await fetchDays());
  const readme = readFileSync(README, "utf8");
  const a = readme.indexOf(START), b = readme.indexOf(END);
  if (a === -1 || b === -1) throw new Error("Streak markers not found in README");
  writeFileSync(README, readme.slice(0, a) + render(stats) + readme.slice(b + END.length));
  console.log(stats);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) main().catch((e) => { console.error(e); process.exit(1); });

// Nightly profile update (GitHub Actions, Node 20+, no dependencies):
//  - "last 30 days" coding card   → assets/last-30-days(.light).svg
//  - GitHub-in-numbers stats card → assets/github-stats(.light).svg
//  - years of experience in the hero banners and the README
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const USER = process.env.GH_USERNAME || "twahanur";
const TOKEN = process.env.GH_TOKEN;
const NPM_PACKAGES = (process.env.NPM_PACKAGES || "clickup-flow").split(",").filter(Boolean);
const README = process.env.README_PATH || "README.md";
const CAREER_START = new Date("2022-01-01T00:00:00+06:00"); // started programming professionally
const START = "<!--START_SECTION:streak-->";
const END = "<!--END_SECTION:streak-->";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

export const THEMES = {
  dark: {
    suffix: "", bg: "#0d1117", border: "#30363d", text: "#e6edf3", muted: "#8b949e", dim: "#6e7681", divider: "#21262d",
    levels: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
  light: {
    suffix: "-light", bg: "#ffffff", border: "#d0d7de", text: "#1f2328", muted: "#656d76", dim: "#8c959f", divider: "#eaeef2",
    levels: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  },
};

// ───────────────────────── data ─────────────────────────
async function gql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function fetchProfile() {
  const data = await gql(
    `query($login:String!){ user(login:$login){
       pullRequests{ totalCount }
       publicRepos: repositories(privacy:PUBLIC, ownerAffiliations:OWNER){ totalCount }
       repos: repositories(ownerAffiliations:OWNER, isFork:false, first:100, orderBy:{field:PUSHED_AT, direction:DESC}){
         nodes{ stargazerCount languages(first:8, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name color } } } }
       }
       contributionsCollection{
         totalCommitContributions restrictedContributionsCount
         contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
       }
     } }`,
    { login: USER },
  );
  return data.user;
}

async function fetchNpmDownloads() {
  let total = 0;
  for (const pkg of NPM_PACKAGES) {
    try {
      const r = await fetch(`https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(pkg)}`);
      if (r.ok) total += (await r.json()).downloads || 0;
    } catch { /* npm unreachable: leave it out */ }
  }
  return total;
}

// ───────────────────────── stats ─────────────────────────
export function computeStats(days) {
  let longest = 0, run = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
  const last30 = days.slice(-30);
  const active30 = last30.filter((d) => d.count > 0).length;
  const total30 = last30.reduce((s, d) => s + d.count, 0);
  return { longest, active30, total30, last30 };
}

export function computeProfile(u, npmDownloads) {
  const stars = u.repos.nodes.reduce((s, r) => s + r.stargazerCount, 0);
  const langs = new Map();
  for (const r of u.repos.nodes)
    for (const e of r.languages.edges) {
      const cur = langs.get(e.node.name) || { size: 0, color: e.node.color || "#8b949e" };
      cur.size += e.size; langs.set(e.node.name, cur);
    }
  const sorted = [...langs.entries()].sort((a, b) => b[1].size - a[1].size);
  const total = sorted.reduce((s, [, v]) => s + v.size, 0) || 1;
  const languages = sorted.slice(0, 6).map(([name, v]) => ({ name, color: v.color, pct: (v.size / total) * 100 }));
  const cc = u.contributionsCollection;
  return {
    contributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    prs: u.pullRequests.totalCount,
    stars,
    publicRepos: u.publicRepos.totalCount,
    npmDownloads,
    languages,
  };
}

export function yearsOfExperience(now = new Date()) {
  let y = now.getUTCFullYear() - CAREER_START.getUTCFullYear();
  const anniversary = new Date(CAREER_START); anniversary.setUTCFullYear(CAREER_START.getUTCFullYear() + y);
  if (now < anniversary) y--;
  return `${y}+`;
}

// ───────────────────────── rendering ─────────────────────────
const plural = (n) => `${n} day${n === 1 ? "" : "s"}`;
const fmtDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtNum = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : n.toLocaleString("en-US"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function renderCard(s, t = THEMES.dark) {
  const W = 840, H = 200, perfect = s.active30 === 30;
  const level = (c) => (c === 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4);
  const cell = 18, gap = 5, gx = 462, gy = 78;
  const cells = s.last30.map((d, i) => {
    const x = gx + (i % 15) * (cell + gap), y = gy + Math.floor(i / 15) * (cell + gap);
    return `<rect class="c" style="animation-delay:${(i * 0.03).toFixed(2)}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${t.levels[level(d.count)]}"><title>${d.date}: ${d.count} contributions</title></rect>`;
  }).join("");
  const label = perfect ? "PERFECT MONTH · CODED EVERY DAY" : "DAYS CODED · LAST 30 DAYS";
  const range = s.last30.length ? `${fmtDate(s.last30[0].date)} – ${fmtDate(s.last30.at(-1).date)}` : "";
  const legendY = gy + 2 * (cell + gap) + 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<style>.c{animation:fade .4s ease backwards}@keyframes fade{from{opacity:0}}</style>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
<text x="36" y="50" fill="${t.muted}" font-size="12" font-weight="600" letter-spacing="1.5">${label}</text>
<text x="36" y="118" fill="${t.text}" font-size="60" font-weight="700">${s.active30}<tspan dx="10" fill="${t.muted}" font-size="18" font-weight="500">/ 30 days</tspan></text>
<line x1="36" y1="140" x2="400" y2="140" stroke="${t.divider}"/>
<text x="36" y="166" fill="${t.muted}" font-size="13">Longest streak <tspan fill="${t.text}" font-weight="600">${plural(s.longest)}</tspan><tspan dx="22">Contributions</tspan> <tspan fill="${t.text}" font-weight="600">${s.total30}</tspan></text>
<text x="${gx}" y="50" fill="${t.muted}" font-size="12">${range}</text>
${cells}
<text x="${gx}" y="${legendY + 10}" fill="${t.dim}" font-size="11">Less</text>
${t.levels.map((c, i) => `<rect x="${gx + 30 + i * 15}" y="${legendY}" width="11" height="11" rx="2" fill="${c}"/>`).join("")}
<text x="${gx + 30 + 5 * 15 + 4}" y="${legendY + 10}" fill="${t.dim}" font-size="11">More</text>
</svg>`;
}

export function renderStatsCard(p, t = THEMES.dark) {
  const W = 840, H = 230;
  const items = [
    [fmtNum(p.contributions), "contributions · 1 yr"],
    [fmtNum(p.commits), "commits · 1 yr"],
    [fmtNum(p.prs), "pull requests"],
    [fmtNum(p.stars), "stars earned"],
    [fmtNum(p.publicRepos), "public repos"],
    [p.npmDownloads ? fmtNum(p.npmDownloads) : "—", "npm downloads · 30d"],
  ];
  const grid = items.map(([v, l], i) => {
    const x = 36 + (i % 3) * 132, y = 92 + Math.floor(i / 3) * 70;
    return `<g class="s" style="animation-delay:${(i * 0.08).toFixed(2)}s"><text x="${x}" y="${y}" fill="${t.text}" font-size="26" font-weight="700">${v}</text><text x="${x}" y="${y + 20}" fill="${t.muted}" font-size="11.5">${l}</text></g>`;
  }).join("");

  const bx = 462, bw = 342, by = 82;
  let acc = 0;
  const bar = p.languages.map((l, i) => {
    const w = (l.pct / 100) * bw, x = bx + acc; acc += w;
    return `<rect class="b" style="animation-delay:${(0.3 + i * 0.1).toFixed(2)}s" x="${x.toFixed(1)}" y="${by}" width="${Math.max(w - 2, 1).toFixed(1)}" height="10" rx="2" fill="${l.color}"/>`;
  }).join("");
  const legend = p.languages.map((l, i) => {
    const x = bx + (i % 2) * 175, y = by + 40 + Math.floor(i / 2) * 26;
    return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${l.color}"/><text x="${x + 16}" y="${y}" fill="${t.text}" font-size="12.5">${esc(l.name)} <tspan fill="${t.muted}">${l.pct.toFixed(1)}%</tspan></text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<style>.s{animation:up .5s ease backwards}@keyframes up{from{opacity:0;transform:translateY(6px)}}.b{animation:fade .5s ease backwards}@keyframes fade{from{opacity:0}}</style>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
<text x="36" y="46" fill="${t.muted}" font-size="12" font-weight="600" letter-spacing="1.5">GITHUB IN NUMBERS</text>
${grid}
<line x1="432" y1="36" x2="432" y2="${H - 36}" stroke="${t.divider}"/>
<text x="${bx}" y="46" fill="${t.muted}" font-size="12" font-weight="600" letter-spacing="1.5">MOST USED LANGUAGES</text>
<rect x="${bx}" y="${by}" width="${bw}" height="10" rx="2" fill="${t.divider}"/>
${bar}
${legend}
</svg>`;
}

export function render(s) {
  const v = `${s.last30.at(-1)?.date}-${s.active30}-${s.longest}-${s.total30}`;
  return [
    START,
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="./assets/last-30-days.svg?v=${v}" />`,
    `  <img width="100%" src="./assets/last-30-days-light.svg?v=${v}" alt="${s.active30}/30 days coded in the last 30 days" />`,
    `</picture>`,
    END,
  ].join("\n");
}

// ───────────────────────── main ─────────────────────────
const read = (f) => { try { return readFileSync(f, "utf8"); } catch { return ""; } };
const changed = [];
const put = (f, content) => { if (read(f) !== content) { writeFileSync(f, content); changed.push(f); } };

async function main() {
  mkdirSync("assets", { recursive: true });
  const user = await fetchProfile();
  const days = user.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const streak = computeStats(days);
  const profile = computeProfile(user, await fetchNpmDownloads());
  const years = yearsOfExperience();

  for (const t of Object.values(THEMES)) {
    put(`assets/last-30-days${t.suffix}.svg`, renderCard(streak, t));
    put(`assets/github-stats${t.suffix}.svg`, renderStatsCard(profile, t));
    const hero = read(`assets/hero${t.suffix}.svg`);
    if (hero) put(`assets/hero${t.suffix}.svg`, hero.replace(/(id="years">)[^<]*/, `$1${years}`));
  }

  const readme = read(README);
  const a = readme.indexOf(START), b = readme.indexOf(END);
  if (a === -1 || b === -1) throw new Error("Streak markers not found in README");
  put(README, (readme.slice(0, a) + render(streak) + readme.slice(b + END.length))
    .replace(/<!--YEARS-->.*?<!--\/YEARS-->/g, `<!--YEARS-->${years}<!--/YEARS-->`));

  console.log(changed.length ? `Updated: ${changed.join(", ")}` : "No change — skipping update.");
  console.log({ years, ...streak, last30: undefined, ...profile, languages: profile.languages.map((l) => l.name) });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) main().catch((e) => { console.error(e); process.exit(1); });

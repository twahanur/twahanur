"""Builds the static profile graphics (hero, tool cards, CDM diagram) in dark and light themes.

Run from the repo root:  python3 .github/scripts/build_static_assets.py
The nightly workflow only updates the years-of-experience number inside the heroes.
"""
import html
import os
from datetime import date

OUT = "assets"
FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace"
CAREER_START = date(2022, 1, 1)

THEMES = {
    "dark": dict(bg="#0d1117", border="#30363d", panel="#161b22", text="#e6edf3", muted="#8b949e", dim="#6e7681",
                 divider="#21262d", green="#3fb950", blue="#58a6ff", code_bg="#010409", dots="#21262d",
                 pill_bg="#0f2a17", pill_stroke="#1f6f3a", kw="#ff7b72", prop="#79c0ff", str="#a5d6ff", glow=".16"),
    "light": dict(bg="#ffffff", border="#d0d7de", panel="#f6f8fa", text="#1f2328", muted="#656d76", dim="#8c959f",
                  divider="#eaeef2", green="#1a7f37", blue="#0969da", code_bg="#f6f8fa", dots="#eaeef2",
                  pill_bg="#dafbe1", pill_stroke="#aceebb", kw="#cf222e", prop="#0550ae", str="#0a3069", glow=".10"),
}
SUFFIX = {"dark": "", "light": "-light"}
e = html.escape


def years():
    t = date.today()
    y = t.year - CAREER_START.year - ((t.month, t.day) < (CAREER_START.month, CAREER_START.day))
    return f"{y}+"


def count_up(x, y, final, frames, start, attrs, final_id=None):
    """Number that ticks up through `frames` before settling on `final`.
    Without animation support (static renderers) only the final value is shown."""
    step = 0.09
    out = ""
    for i, f in enumerate(frames):
        out += (f'<text x="{x}" y="{y}" {attrs} opacity="0">{f}'
                f'<set attributeName="opacity" to="1" begin="{start + i*step:.2f}s" dur="{step:.2f}s"/></text>')
    end = start + len(frames) * step
    fid = f' id="{final_id}"' if final_id else ""
    out += (f'<text x="{x}" y="{y}" {attrs}{fid}>{final}'
            f'<animate attributeName="opacity" values="0;0;1" keyTimes="0;{end/(end+0.01):.4f};1" dur="{end+0.01:.2f}s" fill="freeze"/></text>')
    return out


def hero(t):
    W, H = 840, 300
    stats = [(years(), "years shipping", ["0+", "1+", "2+", "3+"], "years"),
             ("30M+", "records managed", ["0", "4M+", "11M+", "19M+", "26M+"], None),
             ("200K+", "requests / day", ["0", "35K+", "80K+", "130K+", "170K+"], None),
             ("3×", "ICPC Asia Dhaka", ["1×", "2×"], None)]
    stat_svg = ""
    for i, (v, label, frames, fid) in enumerate(stats):
        x = 40 + i * 112
        stat_svg += count_up(x, 246, v, frames, 0.5 + i * 0.12, f'fill="{t["text"]}" font-size="22" font-weight="700"', fid)
        stat_svg += f'<text x="{x}" y="266" fill="{t["muted"]}" font-size="11">{label}</text>'

    k, p, s, tx, dm = t["kw"], t["prop"], t["str"], t["text"], t["dim"]
    code = [
        f'<tspan fill="{dm}">// whoami.ts</tspan>',
        f'<tspan fill="{k}">const</tspan> <tspan fill="{tx}">me</tspan> <tspan fill="{k}">=</tspan> <tspan fill="{tx}">{{</tspan>',
        f'  <tspan fill="{p}">role</tspan>: <tspan fill="{s}">"Software Engineer"</tspan>,',
        f'  <tspan fill="{p}">builds</tspan>: [<tspan fill="{s}">"RAG"</tspan>, <tspan fill="{s}">"Agents"</tspan>,',
        f'           <tspan fill="{s}">"Automation"</tspan>],',
        f'  <tspan fill="{p}">ships</tspan>: <tspan fill="{s}">"ideas → production"</tspan>,',
        f'  <tspan fill="{p}">based</tspan>: <tspan fill="{s}">"Khulna, BD"</tspan>,',
        f'<tspan fill="{tx}">}};</tspan>',
    ]
    # Typing effect: each line is revealed by a clip rect that grows left → right, one line after another.
    clips, lines, t0 = "", "", 0.3
    for i, c in enumerate(code):
        y = 92 + i * 21
        dur = 0.35
        begin = t0 + i * dur
        total = begin + dur
        clips += (f'<clipPath id="c{i}"><rect x="508" y="{y-15}" width="290" height="20">'
                  f'<animate attributeName="width" values="0;0;290" keyTimes="0;{begin/total:.4f};1" dur="{total:.2f}s" fill="freeze"/></rect></clipPath>')
        lines += f'<text x="510" y="{y}" clip-path="url(#c{i})" fill="{t["muted"]}" font-size="12.5" font-family="{MONO}" xml:space="preserve">{c}</text>'
    cursor_y = 92 + (len(code) - 1) * 21
    end = t0 + len(code) * 0.35
    cursor = (f'<g opacity="1"><animate attributeName="opacity" values="0;0;1" keyTimes="0;{end/(end+0.01):.4f};1" dur="{end+0.01:.2f}s" fill="freeze"/>'
              f'<text x="530" y="{cursor_y}" class="cur" fill="{t["green"]}" font-size="12.5" font-family="{MONO}">▍</text></g>')

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">
<style>.cur{{animation:b 1.1s steps(1) infinite}}@keyframes b{{50%{{opacity:0}}}}.up{{animation:u .7s ease backwards}}@keyframes u{{from{{opacity:0;transform:translateY(8px)}}}}</style>
<defs>
 <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="{t["dots"]}"/></pattern>
 <radialGradient id="glow" cx="0.12" cy="0.1" r="0.7"><stop offset="0" stop-color="{t["green"]}" stop-opacity="{t["glow"]}"/><stop offset="1" stop-color="{t["green"]}" stop-opacity="0"/></radialGradient>
 {clips}
</defs>
<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="14" fill="{t["bg"]}" stroke="{t["border"]}"/>
<rect x="1" y="1" width="{W-2}" height="{H-2}" rx="14" fill="url(#dots)"/>
<rect x="1" y="1" width="{W-2}" height="{H-2}" rx="14" fill="url(#glow)"/>
<g class="up">
 <rect x="40" y="38" width="172" height="24" rx="12" fill="{t["pill_bg"]}" stroke="{t["pill_stroke"]}"/>
 <circle cx="54" cy="50" r="4" fill="{t["green"]}"><animate attributeName="opacity" values="1;.35;1" dur="2s" repeatCount="indefinite"/></circle>
 <text x="64" y="54.5" fill="{t["green"]}" font-size="11.5" font-weight="600">Open to remote work</text>
 <text x="40" y="108" fill="{t["text"]}" font-size="34" font-weight="700">Twahanur Rahman</text>
 <text x="40" y="138" fill="{t["muted"]}" font-size="16">Software Engineer · AI Automation &amp; Backend</text>
 <text x="40" y="176" fill="{t["muted"]}" font-size="13.5">I build production backends, RAG systems and</text>
 <text x="40" y="196" fill="{t["muted"]}" font-size="13.5">developer tools that run themselves.</text>
 <line x1="40" y1="218" x2="460" y2="218" stroke="{t["divider"]}"/>
</g>
{stat_svg}
<g>
 <rect x="490" y="38" width="310" height="228" rx="10" fill="{t["code_bg"]}" stroke="{t["border"]}"/>
 <circle cx="508" cy="56" r="4.5" fill="#ff5f57"/><circle cx="523" cy="56" r="4.5" fill="#febc2e"/><circle cx="538" cy="56" r="4.5" fill="#28c840"/>
 <line x1="490" y1="72" x2="800" y2="72" stroke="{t["divider"]}"/>
 {lines}
 {cursor}
</g>
</svg>'''


def card(t, label, title, lines, chips, foot, accent):
    W, H = 420, 212
    acc = t[accent]
    chip_svg, x = "", 24
    for c in chips:
        w = 12 + len(c) * 6.6
        chip_svg += (f'<rect x="{x}" y="146" width="{w:.0f}" height="22" rx="11" fill="{t["panel"]}" stroke="{t["border"]}"/>'
                     f'<text x="{x + w/2:.0f}" y="161" text-anchor="middle" fill="{t["muted"]}" font-size="11">{e(c)}</text>')
        x += w + 6
    body = "".join(f'<text x="24" y="{92 + i * 19}" fill="{t["muted"]}" font-size="13">{e(l)}</text>' for i, l in enumerate(lines))
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">
<style>.bar{{animation:g 1s ease .2s backwards}}@keyframes g{{from{{width:0}}}}</style>
<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="12" fill="{t["bg"]}" stroke="{t["border"]}"/>
<rect class="bar" x="24" y="0.5" width="44" height="3" rx="1.5" fill="{acc}"/>
<text x="24" y="38" fill="{acc}" font-size="10.5" font-weight="700" letter-spacing="1.2">{e(label)}</text>
<text x="24" y="64" fill="{t["text"]}" font-size="19" font-weight="700">{e(title)}</text>
<text x="{W-24}" y="64" text-anchor="end" fill="{t["dim"]}" font-size="15">↗</text>
{body}
{chip_svg}
<text x="24" y="194" fill="{t["dim"]}" font-size="11.5">{e(foot)}</text>
</svg>'''


def cdm(t):
    W, H = 840, 400

    def box(x, y, w, h, title, lines, accent=None):
        stroke = t[accent] if accent else t["border"]
        s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{t["panel"]}" stroke="{stroke}"/>'
        s += f'<text x="{x+16}" y="{y+28}" fill="{t["text"]}" font-size="14" font-weight="600">{title}</text>'
        for i, l in enumerate(lines):
            s += f'<text x="{x+16}" y="{y+50+i*18}" fill="{t["muted"]}" font-size="12">{l}</text>'
        return s

    flows = []  # (x1, y1, x2, y2) for moving data dots

    def arrow(x1, y1, x2, y2, label=None, lx=None, ly=None, flow=True):
        s = f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{t["dim"]}" stroke-width="1.5" marker-end="url(#a)"/>'
        if label:
            s += f'<text x="{lx}" y="{ly}" fill="{t["dim"]}" font-size="11" text-anchor="middle">{label}</text>'
        if flow:
            flows.append((x1, y1, x2, y2))
        return s

    s = box(32, 64, 170, 112, "Tenant apps", ["Many organizations", "share one platform,", "each sees only its data"])
    s += arrow(202, 120, 252, 120, "HTTPS", 227, 110)
    s += box(254, 64, 250, 112, "API service", ["Node.js · Express · TypeScript", "JWT auth · RBAC per tenant", "Tenant isolation · rate limiting"], "green")
    s += arrow(504, 120, 572, 120, "Prisma", 538, 110)
    s += box(574, 64, 234, 112, "Relational database", ["Tenant-scoped data model", "30M+ customer records", "Tuned queries &amp; indexes"], "blue")
    s += arrow(379, 176, 379, 222, "heavy work → queue", 452, 204)
    s += box(254, 224, 250, 96, "Redis + BullMQ", ["Queues, retries, scheduling", "keep API responses fast"])
    s += arrow(504, 272, 572, 272)
    s += box(574, 224, 234, 96, "Background workers", ["Async data processing", "Webhooks · cron jobs"])
    s += arrow(691, 224, 691, 178, "writes", 716, 204)
    s += box(32, 224, 170, 96, "Observability", ["Profiling slow paths", "latency down 120–250 ms"])

    # Moving data dots: hidden in static renders, flowing along each arrow in a browser.
    dots = ""
    for i, (x1, y1, x2, y2) in enumerate(flows):
        for j in range(2):
            begin = i * 0.35 + j * 0.8
            dots += (f'<circle r="3.2" fill="{t["green"]}" opacity="0">'
                     f'<animateMotion path="M{x1},{y1} L{x2 - (6 if x2 > x1 else -6 if x2 < x1 else 0)},{y2 - (6 if y2 > y1 else -6 if y2 < y1 else 0)}" dur="1.6s" begin="{begin:.2f}s" repeatCount="indefinite"/>'
                     f'<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.8;1" dur="1.6s" begin="{begin:.2f}s" repeatCount="indefinite"/></circle>')

    metrics = ""
    for i, (v, l) in enumerate([("200K+", "requests per day"), ("30M+", "customer records"), ("30%", "faster API responses")]):
        x = 32 + i * 260
        metrics += f'<text x="{x}" y="368" fill="{t["text"]}" font-size="22" font-weight="700">{v}</text><text x="{x + 18 + len(v)*14}" y="368" fill="{t["muted"]}" font-size="13">{l}</text>'

    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">
<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="{t["dim"]}"/></marker></defs>
<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="12" fill="{t["bg"]}" stroke="{t["border"]}"/>
<text x="32" y="40" fill="{t["muted"]}" font-size="12" font-weight="600" letter-spacing="1.5">CDM · MULTI-TENANT CUSTOMER DATA PLATFORM</text>
{s}
{dots}
<line x1="32" y1="340" x2="{W-32}" y2="340" stroke="{t["divider"]}"/>
{metrics}
</svg>'''


CARDS = {
    "card-clickup-flow": ("CLAUDE CODE PLUGIN · NPM", "clickup-flow",
                          ["ClickUp from your terminal and git. Every commit", "logs itself to the task you're on; Claude Code,", "Cursor & MCP agents keep the board in sync."],
                          ["Node.js", "MCP", "Git hooks", "0 deps"], "npx clickup-flow", "green"),
    "card-stream-clipper": ("CLAUDE CODE SKILL", "Stream Clipper",
                            ["Turns hours of GTA 6 streams & podcasts into", "ready-to-post 9:16 clips: sound-event AI, Whisper", "transcripts, hooks and word-by-word captions."],
                            ["Python", "Whisper", "YAMNet", "ffmpeg"], "1-hour stream → 3 clips in ~13 min", "blue"),
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, t in THEMES.items():
        sfx = SUFFIX[name]
        open(f"{OUT}/hero{sfx}.svg", "w").write(hero(t))
        open(f"{OUT}/cdm-architecture{sfx}.svg", "w").write(cdm(t))
        for fname, args in CARDS.items():
            open(f"{OUT}/{fname}{sfx}.svg", "w").write(card(t, *args))
    print("assets built")

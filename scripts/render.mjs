// Renders every SVG on the profile README, twice: assets/ for GitHub's dark theme, assets/light/ for its light theme.
// Run daily by .github/workflows/profile.yml. From December to February the cards get snow.
// GitHub shows README SVGs as <img> with no outside access, so each SVG embeds a font subset holding only the glyphs it draws.
// Needs: npm ci (opentype.js, for exact text widths) and Python fontTools with brotli (for woff2 subsets).
// Run: GH_TOKEN=... node scripts/render.mjs   (SNOW=1 or SNOW=0 forces snow on or off)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import opentype from "opentype.js";

const LOGIN = "EhsanulHaqueSiam";
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("GH_TOKEN is not set");
// Hobby and mirror repos never count as "last push"
const HOBBY = /^(nuvio-|bd-live-tv|homebrew-tap|macarchy|gradcode-releases|Portfolio_|pretext-demo|Antigravity|claude-skills$|skills$|dev$|EhsanulHaqueSiam$)/;
const QUERY = `query($login:String!){user(login:$login){
  contributionsCollection{totalPullRequestContributions contributionCalendar{totalContributions weeks{contributionDays{contributionCount date}}}}
  pushed:repositories(first:30,orderBy:{field:PUSHED_AT,direction:DESC},privacy:PUBLIC,ownerAffiliations:OWNER){nodes{name pushedAt}}
  owned:repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){totalCount nodes{languages(first:10){edges{size node{name}}}}}}}`;
const res = await fetch("https://api.github.com/graphql", { method: "POST", headers: { authorization: `bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }) });
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors ?? json.message)}`);
const { contributionsCollection: cc, pushed, owned } = json.data.user;
const cal = cc.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays);
const NOW = Date.now();

// ---------- data ----------
const total = cal.totalContributions.toLocaleString("en-US");
let streak = 0;
for (let i = days.length - 1; i >= 0; i--) if (days[i].contributionCount) streak++; else if (i < days.length - 1) break;
const lastPush = pushed.nodes.find((r) => !HOBBY.test(r.name));
if (!lastPush) throw new Error("no recently pushed public repo");
const ago = (iso) => { const h = Math.max(1, Math.round((NOW - Date.parse(iso)) / 36e5)); return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`; };
const langs = (() => {
  const L = {};
  for (const r of owned.nodes) for (const e of r.languages.edges) L[e.node.name] = (L[e.node.name] ?? 0) + e.size;
  const tot = Object.values(L).reduce((a, b) => a + b, 0);
  const top = Object.entries(L).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, s]) => [n === "Jupyter Notebook" ? "Jupyter" : n, (s / tot) * 100]);
  return [...top, ["Other", 100 - top.reduce((a, [, p]) => a + p, 0)]];
})();

// ---------- tokens ----------
// GitHub picks the theme through <picture>: assets/ holds the dark set, assets/light/ the light set
const THEMES = {
  dark: {
    light: false, card: "#0f0f11", line: "rgba(255,255,255,0.08)", inner: "#18181b", innerLine: "rgba(255,255,255,0.06)",
    fg: "#f4f4f5", fg2: "#d4d4d8", mut: "#8e8e96", dim: "#5b5b63", pill: "#232327",
    empty: "rgba(255,255,255,0.06)", ledOff: "rgba(255,255,255,0.05)", other: "#3f3f46", faint: "rgba(255,255,255,0.22)", tagBg: "rgba(24,24,27,0.92)",
    hi: "#ffffff", sphereHi: "#dbeafe", stack: ["#1a1a1d", "#202024"], stackLine: "rgba(255,255,255,0.1)", btn: ["#fafafa", "#09090b"],
    green: "#4ade80", violet: "#a78bfa", violet2: "#7c3aed", blue: "#60a5fa", teal: "#2dd4bf", amber: "#fbbf24", rose: "#fb7185", red: "#f87171",
    snow: "#f3f7fc", snowBody: "#b4c4da", snowShade: "#5d7598", snowEdge: null, flake: "#ffffff",
    hero: {
      sky: ["#03040a", "#070a18", "#140f33", "#2b1846"], glow: ["#ff7a59", "#8b5cf6"], stars: 170, moon: ["#fff7d6", "#fcd34d"], halo: "#fde68a",
      far: "#0c0e1f", farWin: "#6b6fa8", bldg: "#0f1224", antenna: "#3a3f63", river: ["#0a0b1c", "#030409"],
      tagBg: "rgba(15,15,20,0.88)", tagLine: "rgba(255,255,255,0.1)", tagFg: "#e4e4e7", pillBg: "rgba(255,255,255,0.06)", pillLine: "rgba(255,255,255,0.1)",
      fg: "#f4f4f5", sub: "#d4d4d8", mut: "#8e8e96", note: "#5f6079",
    },
  },
  light: {
    light: true, card: "#ffffff", line: "rgba(15,23,42,0.12)", inner: "#f5f6f8", innerLine: "rgba(15,23,42,0.07)",
    fg: "#0b0d12", fg2: "#27272a", mut: "#62626c", dim: "#a1a1aa", pill: "#ececf0",
    empty: "rgba(15,23,42,0.07)", ledOff: "rgba(15,23,42,0.06)", other: "#d4d4d8", faint: "rgba(15,23,42,0.2)", tagBg: "rgba(255,255,255,0.94)",
    hi: "#2e1065", sphereHi: "#1e3a8a", stack: ["#f1f1f4", "#ffffff"], stackLine: "rgba(15,23,42,0.12)", btn: ["#09090b", "#fafafa"],
    green: "#16a34a", violet: "#7c3aed", violet2: "#a78bfa", blue: "#2563eb", teal: "#0d9488", amber: "#d97706", rose: "#e11d48", red: "#dc2626",
    snow: "#ffffff", snowBody: "#bccde3", snowShade: "#8ea4c3", snowEdge: "rgba(30,58,95,0.3)", flake: "#a9bbd3",
    hero: {
      sky: ["#c9d6ea", "#dbe3f0", "#ece6ee", "#f6d9c8"], glow: ["#ffb38a", "#c4b5fd"], stars: 0, moon: ["#ffffff", "#f2b65c"], halo: "#fff4d6",
      far: "#aebbd0", farWin: "#7b8bb0", bldg: "#27314b", antenna: "#55607e", river: ["#8c9dba", "#c6d1e2"],
      tagBg: "rgba(255,255,255,0.92)", tagLine: "rgba(15,23,42,0.12)", tagFg: "#1e293b", pillBg: "rgba(255,255,255,0.55)", pillLine: "rgba(15,23,42,0.12)",
      fg: "#0b1020", sub: "#1e293b", mut: "#475569", note: "#52607a",
    },
  },
};
let C = THEMES.dark;
/** Darkens an "hsl(h s% l%)" accent for the light theme so it holds contrast on white. */
const tone = (c) => (C.light ? c.replace(/(\d+)%\)$/, (_, l) => `${Math.round(l * 0.72)}%)`) : c);
const FONTS = {
  i400: "assets/fonts/inter-latin-400-normal.woff", i500: "assets/fonts/inter-latin-500-normal.woff",
  i600: "assets/fonts/inter-latin-600-normal.woff", m500: "assets/fonts/jetbrains-mono-latin-500-normal.woff",
};
const OT = Object.fromEntries(Object.entries(FONTS).map(([k, f]) => { const b = readFileSync(f); return [k, opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))]; }));
/** Exact advance width of a string in px, matching what the embedded font will draw. */
const measure = (s, f, size, ls = 0) => OT[f].getAdvanceWidth(s, size, { kerning: true }) + ls * Math.max(0, [...s].length - 1);
const fit = (s, f, size, max) => { if (measure(s, f, size) <= max) return s; while (s.length && measure(s + "…", f, size) > max) s = s.slice(0, -1).trimEnd(); return s + "…"; };

const CACHE = `${tmpdir()}/profile-font-subsets`;
mkdirSync(CACHE, { recursive: true });
function subset(f, chars) {
  const text = [...new Set(chars)].sort().join("");
  const key = createHash("sha1").update(f + text).digest("hex").slice(0, 12);
  const out = `${CACHE}/${key}.woff2`;
  // Mono drops ligatures so ASCII art like "==" and "---" stays as typed
  if (!existsSync(out)) execFileSync("python3", ["-m", "fontTools.subset", FONTS[f], `--text=${text}`, "--flavor=woff2", `--output-file=${out}`, ...(f === "m500" ? ["--layout-features=kern"] : ["--layout-features=kern,liga,calt"])], { stdio: "ignore" });
  return readFileSync(out).toString("base64");
}
const f1 = (n) => +(+n).toFixed(1);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Tiny SVG builder that records which glyphs each font needs, then embeds only those. */
class Svg {
  constructor(w, h, label) { this.css = ""; this.w = w; this.h = h; this.label = label; this.parts = []; this.defs = []; this.chars = {}; this.uid = 0; this.pad = 0; this.ledges = []; }
  id(p) { return `${p}${this.uid++}`; }
  add(s) { this.parts.push(s); return this; }
  /** Batched dots and square cells: same fill and opacity share one <path>. Call flush() to place them. */
  bucket(fill, op) { const k = `${fill}|${(+op).toFixed(1)}`; if (!this.b) this.b = new Map(); if (!this.b.has(k)) this.b.set(k, []); return this.b.get(k); }
  dot(cx, cy, r, fill, op = 1) { const R = f1(r); this.bucket(fill, op).push(`M${f1(cx - R)} ${f1(cy)}a${R} ${R} 0 1 0 ${f1(2 * R)} 0a${R} ${R} 0 1 0 ${f1(-2 * R)} 0`); return this; }
  cell(x, y, w, h, fill, op = 1) { this.bucket(fill, op).push(`M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}z`); return this; }
  flush() { for (const [k, d] of this.b ?? []) { const [fill, op] = k.split("|"); this.add(`<path d="${d.join("")}" fill="${fill}"${op !== "1.0" ? ` opacity="${op}"` : ""}/>`); } this.b = new Map(); return this; }
  def(s) { this.defs.push(s); return this; }
  text(x, y, s, { f = "i400", size = 13, fill = C.fg, anchor = "start", ls = 0, op } = {}) {
    (this.chars[f] ??= []).push(...s);
    return this.add(`<text x="${x}" y="${y}" class="${f}" font-size="${size}" fill="${fill}"${anchor !== "start" ? ` text-anchor="${anchor}"` : ""}${ls ? ` letter-spacing="${ls}"` : ""}${op ? ` opacity="${op}"` : ""}>${esc(s)}</text>`);
  }
  toString() {
    this.flush();
    const css = Object.entries(this.chars).map(([f, ch]) => `@font-face{font-family:${f};src:url(data:font/woff2;base64,${subset(f, ch)}) format("woff2")}.${f}{font-family:${f};font-variant-ligatures:none}`).join("") + this.css;
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${this.w}" height="${this.h + this.pad}" viewBox="0 ${-this.pad} ${this.w} ${this.h + this.pad}" role="img" aria-label="${esc(this.label)}"><title>${esc(this.label)}</title><defs><style>${css}</style>${this.defs.join("")}</defs>${this.parts.join("")}</svg>`;
  }
}

// ---------- primitives ----------
const rr = (x, y, w, h, r, fill, stroke, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ""}${extra}/>`;
const card = (s, r = 24) => { s.box = { x: 0.5, y: 0.5, w: s.w - 1, h: s.h - 1, r }; return s.add(rr(0.5, 0.5, s.w - 1, s.h - 1, r, C.card, C.line)); };
/** Marks a surface snow can settle on: its top edge gets a small drift. */
const ledge = (s, x, y, w, r) => s.ledges.push([x, y, w, r]);
const inner = (s, x, y, w, h, r = 14) => { ledge(s, x + 0.5, y + 0.5, w - 1, r); return s.add(rr(x + 0.5, y + 0.5, w - 1, h - 1, r, C.inner, C.innerLine)); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

// ---------- snow ----------
// Snows December to February, set by the date of the daily render. SNOW=1 or SNOW=0 overrides.
const SNOW = process.env.SNOW ? process.env.SNOW === "1" : [11, 0, 1].includes(new Date().getUTCMonth());
const seedOf = (str) => [...str].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7);
// Flake layers, far to near: [radius, opacity, seconds per fall, share of flakes, sway px, sway seconds]
const LAYERS = [[0.7, 0.45, 19, 0.45, 5, 3.1], [1.1, 0.7, 13, 0.35, 8, 2.3], [1.7, 0.9, 9, 0.2, 11, 1.7]];

/**
 * Falling snow clipped to s.box. Each layer is one path holding its flakes twice, one card height apart,
 * so translating it down by that height loops without a seam. Six animated groups per SVG, whatever the flake count.
 */
function frostFall(s, n) {
  if (!SNOW || !n) return;
  const { x, y, w, h, r: rad } = s.box, r = rng(seedOf(s.label) ^ 0x5eed);
  const clip = s.id("f");
  s.def(`<clipPath id="${clip}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}"/></clipPath>`);
  s.add(`<g clip-path="url(#${clip})" class="snow" aria-hidden="true">`);
  LAYERS.forEach(([size, op, dur, share, amp, sdur], li) => {
    const d = [];
    for (let i = 0; i < Math.round(n * share); i++) {
      const fx = x + r() * w, fy = y + r() * h, R = f1(size * (0.75 + r() * 0.5));
      for (const oy of [0, -h]) d.push(`M${f1(fx - R)} ${f1(fy + oy)}a${R} ${R} 0 1 0 ${f1(2 * R)} 0a${R} ${R} 0 1 0 ${f1(-2 * R)} 0`);
    }
    s.add(`<g style="animation:sw${li} ${sdur}s ease-in-out ${f1(-r() * sdur)}s infinite alternate"><g class="fall" style="animation-duration:${dur}s"><path d="${d.join("")}" fill="${s.flake ?? C.flake}" opacity="${op}"/></g></g>`);
  });
  s.add(`</g>`);
  s.css += `.fall{animation:fall 10s linear infinite}@keyframes fall{from{transform:translateY(0)}to{transform:translateY(${f1(h)}px)}}`
    + LAYERS.map((L, li) => `@keyframes sw${li}{from{transform:translateX(${-L[4]}px)}to{transform:translateX(${L[4]}px)}}`).join("")
    + `@media (prefers-reduced-motion:reduce){.snow *{animation:none!important}}`;
}

/** Snow drift on the top edge of a rounded rect: deepest on the flat top, thinning to nothing where the corners turn down. */
function cap(out, crest, x, y, w, rad, depth, r, icicles) {
  rad = Math.min(rad, w / 2);
  const ph = [r() * 6.3, r() * 6.3, r() * 6.3];
  const lump = (u) => 0.64 + 0.2 * Math.sin(u / 19 + ph[0]) + 0.11 * Math.sin(u / 7.3 + ph[1]) + 0.05 * Math.sin(u / 2.9 + ph[2]);
  const arc = (Math.PI / 2) * rad, mid = w - 2 * rad, L = 2 * arc + mid, step = Math.max(1.2, L / 150);
  const top = [], base = [], half = [];
  for (let u = 0; u <= L + 1e-6; u += step) {
    let a, cx;
    if (u < arc) { a = Math.PI + u / rad; cx = x + rad; }
    else if (u <= arc + mid) { a = 1.5 * Math.PI; cx = x + rad + (u - arc); }
    else { a = 1.5 * Math.PI + (u - arc - mid) / rad; cx = x + w - rad; }
    const nx = Math.cos(a), ny = Math.sin(a), ex = cx + nx * rad, ey = y + rad + ny * rad;
    // -ny is 1 on the flat top and 0 down the sides; snow only holds where the surface faces up
    const t = depth * lump(u) * Math.max(0, -ny) ** 3;
    top.push(`${f1(ex + nx * t * 0.35)} ${f1(ey - t)}`);
    base.push(`${f1(ex - nx * 1.1)} ${f1(ey - ny * 1.1)}`);
    half.push(`${f1(ex + nx * t * 0.2)} ${f1(ey - t * 0.5)}`);
    if (icicles && ny < -0.99 && t > depth * 0.62 && r() < 0.05) {
      const iw = 1.2 + r() * 1.2, il = depth * (0.4 + r() * 0.6);
      out.push(`M${f1(ex - iw)} ${f1(ey + 0.6)}L${f1(ex + r() * 0.6)} ${f1(ey + il)}L${f1(ex + iw)} ${f1(ey + 0.6)}Z`);
    }
  }
  out.push(`M${top.join("L")}L${base.reverse().join("L")}Z`);
  // the lit crest of the drift; the body under it stays in shadow
  crest.push(`M${top.join("L")}L${half.reverse().join("L")}Z`);
}

/** A drift heaped into one bottom corner of a rounded rect, clipped to it so it hugs the curve. */
function pile(out, { x, y, w, h }, side, len, hgt, r) {
  const ph = r() * 6.3, pts = [];
  for (let u = 0; u <= len; u += 2) {
    const t = hgt * (1 - u / len) ** 1.7 * (0.85 + 0.15 * Math.sin(u / 5 + ph));
    pts.push(`${f1(side < 0 ? x + u : x + w - u)} ${f1(y + h - t)}`);
  }
  out.push(`M${side < 0 ? x : x + w} ${y + h + 1}L${pts.join("L")}L${f1(side < 0 ? x + len : x + w - len)} ${y + h + 1}Z`);
}

/** Final snow pass for one SVG: snowfall, a drift on the card's top edge and on every ledge, and corner piles. */
function frost(s, { depth = 8, piles = true, flakes = 0 } = {}) {
  s.pad = depth + 2; // fixed headroom so the README sizing is the same with or without snow
  if (!SNOW) return s;
  const r = rng(seedOf(s.label));
  frostFall(s, flakes);
  const d = [], crest = [];
  const b = s.box;
  cap(d, crest, b.x, b.y, b.w, b.r, depth, r, depth >= 8);
  for (const [lx, ly, lw, lr] of s.ledges) cap(d, crest, lx, ly, lw, lr, Math.min(4.2, 1.8 + lw / 110), r, false);
  const edge = C.snowEdge ? ` stroke="${C.snowEdge}" stroke-width="0.7" stroke-linejoin="round"` : "";
  const drift = s.id("d");
  s.def(`<path id="${drift}" d="${d.join("")}"/>`);
  s.add(`<g aria-hidden="true"><use xlink:href="#${drift}" fill="${C.snowShade}" opacity="${C.light ? 0.75 : 0.55}" transform="translate(0 1.4)"/><use xlink:href="#${drift}" fill="${C.snowBody}"${edge}/><path d="${crest.join("")}" fill="${C.snow}"/>`);
  if (piles) {
    const clip = s.id("p"), grad = s.id("q"), p = [];
    s.def(`<clipPath id="${clip}"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}"/></clipPath>`);
    s.def(`<linearGradient id="${grad}" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(b.y + b.h - 12)}" x2="0" y2="${f1(b.y + b.h)}"><stop offset="0.25" stop-color="${C.snow}"/><stop offset="1" stop-color="${C.snowBody}"/></linearGradient>`);
    pile(p, b, -1, 46 + r() * 30, 7 + r() * 4, r);
    pile(p, b, 1, 46 + r() * 30, 7 + r() * 4, r);
    s.add(`<path d="${p.join("")}" fill="url(#${grad})" clip-path="url(#${clip})"${edge}/>`);
  }
  s.add(`</g>`);
  return s;
}

// 5x7 dot-matrix glyphs for LED numerals and small icon letters
const F = {
  0: "01110 10001 10011 10101 11001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110", 2: "01110 10001 00001 00010 00100 01000 11111",
  3: "11111 00010 00100 00010 00001 10001 01110", 4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110",
  6: "00110 01000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000", 8: "01110 10001 10001 01110 10001 10001 01110",
  9: "01110 10001 10001 01111 00001 00010 01100", ",": "00000 00000 00000 00000 01100 00100 01000", ".": "00000 00000 00000 00000 00000 01100 01100",
  "+": "00000 00100 00100 11111 00100 00100 00000", " ": "00000 00000 00000 00000 00000 00000 00000",
  L: "10000 10000 10000 10000 10000 10000 11111", X: "10001 10001 01010 00100 01010 10001 10001", A: "01110 10001 10001 11111 10001 10001 10001",
  P: "11110 10001 10001 11110 10000 10000 10000", C: "01110 10001 10000 10000 10000 10001 01110", T: "11111 00100 00100 00100 00100 00100 00100",
  K: "10001 10010 10100 11000 10100 10010 10001",
};
/** LED text with square pixels; returns width. Unlit pixels are drawn faintly, like Inspora's boarding pass. */
function led(s, text, x, y, p, fill, off = C.ledOff) {
  [...text].forEach((ch, i) => (F[ch] ?? F[" "]).split(" ").forEach((row, r) => [...row].forEach((b, c) => {
    const px = x + (i * 6 + c) * p, py = y + r * p, on = b === "1";
    if (on || off) s.cell(px, py, p * 0.74, p * 0.74, on ? fill : off);
  })));
  s.flush();
  return text.length * 6 * p - p;
}
// 9x9 dot icons
const ICON = {
  check: "00000000011 00000000111 00000001110 11000011100 11100111000 01111110000 00111100000 00011000000",
  plus: "000000000 000010000 000010000 000010000 011111110 000010000 000010000 000010000 000000000",
};
function dotIcon(s, name, x, y, p, fill) {
  ICON[name].split(" ").forEach((row, r) => [...row].forEach((b, c) => { if (b === "1") s.dot(x + c * p + p / 2, y + r * p + p / 2, p * 0.42, fill); }));
  s.flush();
}
function pillButton(s, x, y, w, h, label, { fill = C.pill, color = C.fg } = {}) {
  s.add(rr(x, y, w, h, h / 2, fill)); ledge(s, x, y, w, h / 2);
  s.text(x + w / 2, y + h / 2 + 5, label, { f: "i500", size: 14, fill: color, anchor: "middle" });
}

// ---------- 1a. hero: night city built from the contribution year ----------
const weeks = cal.weeks.map((w) => ({ start: w.contributionDays[0].date, days: w.contributionDays, total: w.contributionDays.reduce((a, d) => a + d.contributionCount, 0) }));
const fmtDay = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
function heroCity() {
  const W = 840, H = 460, BASE = 356, X = C.hero;
  const s = new Svg(W, H, `Ehsanul Haque Siam. A night city drawn from ${total} contributions: one building per week, each lit window a commit day.`);
  s.box = { x: 0.5, y: 0.5, w: W - 1, h: H - 1, r: 24 };
  s.flake = "#ffffff"; // white reads on both skies
  s.css = `.w{animation:on .7s ease-out both}@keyframes on{from{opacity:0}to{opacity:1}}.blink{animation:bl 1.4s steps(1) 10}@keyframes bl{50%{opacity:.15}}@media (prefers-reduced-motion:reduce){.w,.blink{animation:none}}`;
  const clip = s.id("c"), sky = s.id("s"), glow = s.id("g"), river = s.id("r"), halo = s.id("h");
  s.def(`<clipPath id="${clip}"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="23.5"/></clipPath>`);
  s.def(`<linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">${X.sky.map((c, i) => `<stop offset="${[0, 0.5, 0.8, 1][i]}" stop-color="${c}"/>`).join("")}</linearGradient>`);
  s.def(`<radialGradient id="${glow}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${X.glow[0]}" stop-opacity="0.45"/><stop offset="0.45" stop-color="${X.glow[1]}" stop-opacity="0.22"/><stop offset="1" stop-color="${X.glow[1]}" stop-opacity="0"/></radialGradient>`);
  s.def(`<linearGradient id="${river}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${X.river[0]}"/><stop offset="1" stop-color="${X.river[1]}"/></linearGradient>`);
  s.def(`<radialGradient id="${halo}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${X.halo}" stop-opacity="${C.light ? 0.7 : 0.22}"/><stop offset="1" stop-color="${X.halo}" stop-opacity="0"/></radialGradient>`);
  s.add(`<g clip-path="url(#${clip})">`);
  s.add(`<rect width="${W}" height="${BASE}" fill="url(#${sky})"/>`);
  s.add(`<ellipse cx="470" cy="${BASE}" rx="560" ry="120" fill="url(#${glow})"/>`);
  // stars (the rng is drawn the same number of times in both themes so buildings and windows match)
  const r = rng(42);
  for (let i = 0; i < 170; i++) { const x = r() * W, y = 8 + r() * (BASE - 150), rad = 0.4 + r() * 0.7, op = 0.15 + r() * 0.7; if (i >= X.stars || (x < 560 && y > 22 && y < 178)) continue; s.dot(x, y, rad, "#fff", op); }
  s.flush();
  // moon: a dot sphere, same family as the project art
  const mx = 626, my = 74, R = 30;
  s.add(`<circle cx="${mx}" cy="${my}" r="${R * 2.4}" fill="url(#${halo})"/>`);
  for (let i = 0; i < 700; i++) {
    const yy = 1 - (i / 699) * 2, rad = Math.sqrt(Math.max(0, 1 - yy * yy)), th = i * 2.39996323;
    const X3 = Math.cos(th) * rad, Z = Math.sin(th) * rad;
    if (Z < 0) continue;
    const light = Math.max(0, -0.55 * X3 - 0.35 * yy + 0.75 * Z);
    s.dot(mx + X3 * R, my + yy * R, 0.45 + light * 0.75, light > 0.55 ? X.moon[0] : X.moon[1], 0.25 + light * 0.75);
  }
  s.flush();
  const roofs = [], farRoofs = [];
  // A snow mound on a flat roof: a bezier hump that overhangs the edges a little
  const roof = (out, bx, top, w, t) => out.push(`M${f1(bx - 0.8)} ${f1(top + 1.2)}C${f1(bx + w * 0.15)} ${f1(top - t)} ${f1(bx + w * 0.8)} ${f1(top - t * 0.9)} ${f1(bx + w + 0.8)} ${f1(top + 1.2)}Z`);
  // far skyline for depth
  let x = 0;
  while (x < W) {
    const bw = 10 + r() * 16, bh = 40 + r() * 120;
    s.cell(x, BASE - bh, bw - 1, bh, X.far);
    roof(farRoofs, x, BASE - bh, bw - 1, 2.2);
    for (let wy = BASE - bh + 6; wy < BASE - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 5) if (r() < 0.12) s.cell(wx, wy, 1.6, 1.6, X.farWin, 0.35);
    x += bw;
  }
  s.flush();
  if (SNOW) s.add(`<path d="${farRoofs.join("")}" fill="${C.snow}" opacity="${C.light ? 0.75 : 0.28}"/>`);
  // front skyline: one building per week
  const maxT = Math.max(...weeks.map((w) => w.total));
  const bw = 13, gap = 2, x0 = (W - (weeks.length * (bw + gap) - gap)) / 2;
  const busiest = weeks.indexOf(weeks.reduce((a, b) => (b.total > a.total ? b : a)));
  const windows = [];
  weeks.forEach((wk, i) => {
    const h = 28 + 196 * Math.sqrt(wk.total / maxT), bx = x0 + i * (bw + gap), top = BASE - h;
    s.cell(bx, top, bw, h, X.bldg);
    s.cell(bx, top, bw, 1, "#ffffff", 0.1);
    roof(roofs, bx, top, bw, 2.4 + ((i * 7) % 5) * 0.4);
    if (i === busiest) { s.cell(bx + 6, top - 22, 1, 22, X.antenna); }
    s.flush();
    s.add(`<g class="w" style="animation-delay:${(i * 0.035).toFixed(2)}s">`);
    const ratio = Math.min(1, 0.06 + (wk.total / maxT) * 1.25);
    for (let wy = top + 6; wy < BASE - 5; wy += 5) for (const wx of [bx + 3, bx + 7.6]) {
      if (r() >= ratio) continue;
      const pick = r(), col = pick < 0.72 ? "#ffd27a" : pick < 0.88 ? "#67e8f9" : "#c4b5fd";
      const op = 0.5 + r() * 0.5;
      s.cell(wx, wy, 2.4, 2.4, col, op);
      windows.push([wx, wy, col, op]);
    }
    s.flush();
    s.add(`</g>`);
    if (i === busiest) s.add(`<circle class="blink" cx="${bx + 6.5}" cy="${f1(top - 23)}" r="2" fill="#f87171"/>`);
  });
  if (SNOW) {
    const rid = s.id("o");
    s.def(`<path id="${rid}" d="${roofs.join("")}"/>`);
    s.add(`<use xlink:href="#${rid}" fill="${C.snowShade}" opacity="0.6" transform="translate(0 1.2)"/><use xlink:href="#${rid}" fill="${C.snow}"/>`);
    // snowbank along the waterline, drifting up against the building feet
    const ph = rng(9), p0 = ph() * 6, p1 = ph() * 6;
    const bank = [];
    for (let bxp = 0; bxp <= W; bxp += 4) bank.push(`${bxp} ${f1(BASE + 1 - (3.2 + 1.4 * Math.sin(bxp / 23 + p0) + 0.8 * Math.sin(bxp / 7 + p1)))}`);
    s.add(`<path d="M0 ${BASE + 2}L${bank.join("L")}L${W} ${BASE + 2}Z" fill="${C.snow}"/>`);
  }
  // river with a scanline reflection of the lit windows
  s.add(`<rect y="${BASE + 2}" width="${W}" height="${H - BASE - 2}" fill="url(#${river})"/>`);
  s.add(`<line x1="0" y1="${BASE + 2.5}" x2="${W}" y2="${BASE + 2.5}" stroke="#ffffff" stroke-opacity="0.12"/>`);
  for (const [wx, wy, col, op] of windows) {
    const ry = BASE + (BASE - wy) * 0.42;
    if (ry > H - 34 || Math.round(ry) % 2 || ry < BASE + 4) continue;
    const fade = op * 0.55 * (1 - (ry - BASE) / (H - BASE));
    s.cell(wx - 1 + r() * 2, ry, 3 + r() * 5, 1, col, Math.max(0.1, fade));
  }
  s.flush();
  frostFall(s, 120);
  s.add(`</g>`);
  // busiest week tag
  const bwk = weeks[busiest], bx = x0 + busiest * (bw + gap), btop = BASE - (28 + 196 * Math.sqrt(bwk.total / maxT));
  const tagText = `Busiest week · ${fmtDay(bwk.start)} · ${bwk.total}`;
  const tw = measure(tagText, "i500", 11) + 26;
  // Sit right of the tower, or left of it when that would cover the moon or run off the card
  const right = Math.min(W - tw - 16, bx + 14);
  const hitsMoon = right < mx + R * 1.4 && right + tw > mx - R * 1.4 && btop - 46 < my + R * 1.4;
  // On a collision the tag drops below the moon, left of the tower so it clears the antenna
  const tx = hitsMoon ? Math.max(16, bx - tw - 8) : right;
  const ty = hitsMoon ? Math.max(btop - 46, my + R * 1.5) : btop - 46;
  s.add(rr(tx, f1(ty), tw, 22, 7, X.tagBg, X.tagLine)); ledge(s, tx, ty, tw, 7);
  s.add(`<circle cx="${tx + 11}" cy="${f1(ty + 11)}" r="3" fill="#f87171"/>`);
  s.text(tx + 19, f1(ty + 15), tagText, { f: "i500", size: 11, fill: X.tagFg });
  // copy
  const pill = "Dhaka, UTC+6 · open to AI/ML roles", pw = 34 + measure(pill, "i500", 13) + 14;
  s.add(rr(32.5, 32.5, pw, 30, 15, X.pillBg, X.pillLine)); ledge(s, 32.5, 32.5, pw, 15);
  dotIcon(s, "check", 44, 41, 1.45, C.green);
  s.text(66, 52, pill, { f: "i500", size: 13, fill: X.sub });
  s.text(32, 112, "Ehsanul Haque Siam", { f: "i600", size: 46, ls: -1.8, fill: X.fg });
  s.text(32, 142, "AI engineer and published researcher.", { f: "i500", size: 16, fill: X.sub });
  s.text(32, 164, "I turn papers into products people use.", { f: "i400", size: 16, fill: X.mut });
  s.text(32, H - 22, `One building per week, one lit window per commit day · ${total} contributions this year`, { f: "m500", size: 10.5, fill: X.note });
  s.add(rr(0.5, 0.5, W - 1, H - 1, 24, "none", C.line));
  return frost(s, { depth: 11, piles: false });
}

// ---------- 2. link pills ----------
function linkPill(label) {
  const w = Math.ceil(measure(label, "i500", 14) + 46);
  const s = new Svg(w, 40, label);
  s.add(rr(0.5, 0.5, w - 1, 39, 19.5, C.card, C.line));
  s.text(18, 25, label, { f: "i500", size: 14, fill: C.fg2 });
  const ax = w - 22, ay = 16;
  s.add(`<path d="M${ax} ${ay + 8}L${ax + 7} ${ay + 1}M${ax + 2} ${ay + 1}H${ax + 7}V${ay + 6}" stroke="${C.mut}" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  s.box = { x: 0.5, y: 0.5, w: w - 1, h: 39, r: 19.5 };
  return frost(s, { depth: 5, piles: false });
}

// ---------- 3. shipping card ----------
function shipping() {
  const s = new Svg(412, 312, `${total} contributions in the last year`);
  card(s);
  dotIcon(s, "plus", 22, 22, 1.9, C.green);
  s.text(44, 36, "Shipping now", { f: "i500", size: 15 });
  s.text(390, 36, `${streak}-day streak`, { f: "i400", size: 13, fill: C.mut, anchor: "end" });
  const w = led(s, total, 24, 62, 5, C.fg);
  s.text(24 + w + 10, 96, "contributions", { f: "i400", size: 15, fill: C.mut });
  // year grid
  const max = Math.max(...days.map((d) => d.contributionCount));
  cal.weeks.forEach((wk, wi) => wk.contributionDays.forEach((d) => {
    const v = d.contributionCount / max, dow = new Date(d.date).getUTCDay();
    const fill = d.contributionCount ? C.green : C.empty;
    const op = d.contributionCount ? 0.28 + 0.72 * Math.sqrt(v) : 1;
    s.cell(24 + wi * 6.9, 120 + dow * 6.9, 5, 5, fill, op);
  }));
  s.flush();
  inner(s, 12, 182, 388, 82);
  s.text(30, 214, "Last push", { f: "i400", size: 14, fill: C.mut });
  s.text(382, 214, `${lastPush.name} · ${ago(lastPush.pushedAt)}`, { f: "i500", size: 14, anchor: "end" });
  s.add(`<line x1="30" y1="223.5" x2="382" y2="223.5" stroke="${C.innerLine}"/>`);
  s.text(30, 250, "Pull requests", { f: "i400", size: 14, fill: C.mut });
  s.text(382, 250, `${cc.totalPullRequestContributions} this year`, { f: "i500", size: 14, anchor: "end" });
  s.text(206, 293, "Rebuilt daily from the GitHub API", { f: "i400", size: 12, fill: C.dim, anchor: "middle" });
  return frost(s, { flakes: 26 });
}

// ---------- 4. languages card ----------
function languages() {
  const s = new Svg(412, 312, "Languages across public repositories");
  card(s);
  s.text(22, 36, "Languages", { f: "i500", size: 15 });
  s.text(390, 36, `${owned.totalCount} public repos`, { f: "i400", size: 13, fill: C.mut, anchor: "end" });
  const [topName, topPct] = langs[0];
  s.text(22, 98, `${topPct.toFixed(1)}%`, { f: "i600", size: 40, ls: -1.4 });
  s.text(22 + measure(`${topPct.toFixed(1)}%`, "i600", 40, -1.4) + 10, 98, topName, { f: "i400", size: 15, fill: C.mut });
  const cols = [C.violet, C.amber, C.teal, C.blue, C.rose, C.other];
  let x = 22; const bw = 368 - (langs.length - 1) * 3;
  langs.forEach(([, p], i) => { const w = Math.max(3, (p / 100) * bw); s.add(rr(x.toFixed(1), 118, w.toFixed(1), 8, 3, cols[i])); x += w + 3; });
  inner(s, 12, 146, 388, 154);
  langs.forEach(([n, p], i) => {
    const cx = 30 + (i % 2) * 190, cy = 180 + Math.floor(i / 2) * 42;
    s.add(`<circle cx="${cx + 4}" cy="${cy - 4.5}" r="4" fill="${cols[i]}"/>`);
    s.text(cx + 16, cy, n, { f: "i500", size: 14 });
    s.text(cx + 170, cy, `${p.toFixed(1)}%`, { f: "i400", size: 14, fill: C.mut, anchor: "end" });
  });
  return frost(s, { flakes: 26 });
}

// ---------- 5. role cards ----------
function role({ title, org, since, site, glyph, color, seed }) {
  color = tone(color);
  const s = new Svg(412, 196, `${title} at ${org}`);
  card(s);
  s.add(rr(22.5, 22.5, 47, 47, 13, color.replace(")", " / 0.12)").replace("hsl(", "hsl("), `${color.replace(")", " / 0.35)")}`));
  led(s, glyph, 22 + (48 - (glyph.length * 6 * 3 - 3)) / 2, 35, 3, color, null);
  s.text(86, 42, title, { f: "i600", size: 17, ls: -0.2 });
  s.text(86, 64, org, { f: "i400", size: 14, fill: C.mut });
  s.text(390, 42, "Since", { f: "i400", size: 12, fill: C.dim, anchor: "end" });
  s.text(390, 64, since, { f: "i500", size: 14, anchor: "end" });
  inner(s, 12, 94, 388, 90);
  s.text(30, 126, site, { f: "m500", size: 13, fill: C.fg2 });
  s.text(30, 150, "Current role", { f: "i400", size: 12, fill: C.mut });
  // dot barcode, seeded so it stays stable between renders
  const r = rng(seed);
  for (let i = 0; i < 34; i++) {
    const h = 1 + Math.floor(r() * 8), wide = r() > 0.7;
    for (let k = 0; k < 8; k++) s.cell(226 + i * 4.8, 168 - k * 6, wide ? 3.6 : 2.4, 4, k < h ? color : C.ledOff);
  }
  s.flush();
  return frost(s, { flakes: 18 });
}

// ---------- 6. project cards with one data illustration each ----------
function art(s, kind, x, y, w, h) {
  const r = rng(kind.length * 977);
  const cx = x + w / 2, cy = y + h / 2;
  const tag = (tx, ty, color, label) => {
    const tw = measure(label, "i500", 11) + 24;
    s.add(rr(tx, ty, tw, 22, 7, C.tagBg, C.innerLine)); ledge(s, tx, ty, tw, 7);
    s.add(`<circle cx="${tx + 10}" cy="${ty + 11}" r="3" fill="${color}"/>`);
    s.text(tx + 17, ty + 15, label, { f: "i500", size: 11, fill: C.fg2 });
  };
  if (kind === "crowd") {
    const blobs = [[cx - 90, cy + 8, 26], [cx + 10, cy - 6, 34], [cx + 110, cy + 10, 24]];
    for (let i = 0; i < 520; i++) {
      const [bx, by, sd] = blobs[i % 3];
      const px = bx + gauss(r) * sd * 1.2, py = by + gauss(r) * sd * 0.55;
      if (px < x + 6 || px > x + w - 6 || py < y + 6 || py > y + h - 6) continue;
      const big = r() > 0.92;
      s.dot(px, py, big ? 2.4 : 1.1 + r() * 0.8, big ? C.hi : r() > 0.5 ? C.violet : C.violet2, 0.45 + r() * 0.55);
    }
    s.flush();
    tag(x + 10, y + 10, C.violet, "60,000 crowd");
  } else if (kind === "doc") {
    for (let col = 0; col < 3; col++) for (let row = 0; row < 9; row++) {
      const len = 10 + Math.floor(r() * 14), hl = col === 1 && (row === 3 || row === 4);
      for (let k = 0; k < len; k++) s.dot(x + 26 + col * 120 + k * 4, y + 18 + row * 11, 1.2, hl ? C.teal : C.faint);
    }
    s.flush();
    s.add(rr(x + 140, y + 46, 112, 26, 6, "none", C.teal, ' stroke-dasharray="2 3"'));
    tag(x + w - 108, y + h - 32, C.teal, "cited source");
  } else if (kind === "tools") {
    for (let i = 0; i < 50; i++) {
      const gx = x + (w - 211) / 2 + (i % 10) * 22, gy = y + 40 + Math.floor(i / 10) * 19;
      s.add(rr(gx, gy, 13, 13, 3.5, C.amber, null, ` opacity="${(0.25 + r() * 0.75).toFixed(2)}"`));
    }
    tag(x + 10, y + 10, C.amber, "50 tools");
  } else if (kind === "ring") {
    const n = 8, R = 44;
    const pts = [...Array(n)].map((_, i) => [cx + Math.cos((i / n) * Math.PI * 2 - Math.PI / 2) * R * 1.6, cy + Math.sin((i / n) * Math.PI * 2 - Math.PI / 2) * R]);
    [[0, 3], [3, 5], [5, 1], [6, 3]].forEach(([a, b]) => s.add(`<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}" stroke="${C.red}" stroke-opacity="0.35" stroke-dasharray="2 4"/>`));
    pts.forEach(([px, py], i) => {
      const red = i === 3;
      if (red) s.add(`<circle cx="${f1(px)}" cy="${f1(py)}" r="15" fill="${C.red}" opacity="0.18"/>`);
      s.add(`<circle cx="${f1(px)}" cy="${f1(py)}" r="9" fill="${red ? C.red : C.other}"/><circle cx="${f1(px - 2.5)}" cy="${f1(py - 2.5)}" r="3" fill="#fff" opacity="${red ? 0.45 : 0.18}"/>`);
    });
    tag(x + 10, y + 10, C.red, "LLM benchmark");
  } else if (kind === "sphere") {
    const N = 900, R = 50;
    for (let i = 0; i < N; i++) {
      const yy = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(Math.max(0, 1 - yy * yy)), th = i * 2.39996323;
      let X = Math.cos(th) * rad, Z = Math.sin(th) * rad; const tilt = 0.4;
      const Y = yy * Math.cos(tilt) - Z * Math.sin(tilt); Z = yy * Math.sin(tilt) + Z * Math.cos(tilt);
      if (Z < -0.05) continue;
      s.dot(cx + X * R, cy + Y * R, 0.5 + Z * 0.9, Z > 0.75 ? C.sphereHi : C.blue, 0.3 + Z * 0.7);
    }
    s.flush();
    tag(x + 10, y + 10, C.blue, "12,000+ indexed");
  } else if (kind === "stack") {
    [[-9, 0.35], [-4, 0.6], [0, 1]].forEach(([a, op], i) => {
      s.add(`<g transform="rotate(${a} ${cx} ${cy + 40})" opacity="${op}">${rr(cx - 62, cy - 44 + i * 2, 124, 84, 12, C.stack[i === 2 ? 1 : 0], C.stackLine)}</g>`);
    });
    dotIcon(s, "check", cx - 48, cy - 32, 2.2, C.green);
    [0, 1, 2].forEach((k) => { for (let j = 0; j < 18 - k * 5; j++) s.dot(cx - 48 + j * 4.6, cy + 6 + k * 10, 1.3, C.fg, 0.5 - k * 0.12); });
    s.flush();
    tag(x + w - 118, y + h - 32, C.green, "swipe to apply");
  }
}
function project({ name, desc, stack, kind }) {
  const s = new Svg(412, 256, name);
  card(s);
  const clip = s.id("a");
  s.def(`<clipPath id="${clip}"><rect x="12" y="12" width="388" height="136" rx="14"/></clipPath>`);
  inner(s, 12, 12, 388, 136);
  s.add(`<g clip-path="url(#${clip})">`); art(s, kind, 12, 12, 388, 136); s.add(`</g>`);
  s.text(24, 180, name, { f: "i600", size: 17, ls: -0.2 });
  s.text(24, 202, fit(desc, "i400", 14, 364), { f: "i400", size: 14, fill: C.mut });
  let cx = 24;
  for (const t of stack) {
    const w = measure(t, "i500", 12) + 20;
    if (cx + w > 390) break;
    s.add(rr(cx, 218, w, 24, 12, C.pill)); ledge(s, cx, 218, w, 12); s.text(cx + 10, 234, t, { f: "i500", size: 12, fill: C.fg2 }); cx += w + 6;
  }
  return frost(s, { flakes: 20 });
}

// ---------- 7. research ----------
function research(items) {
  const s = new Svg(840, 64 + items.length * 76 + 8, "Research: papers and talks");
  card(s);
  s.text(24, 38, "Papers and talks", { f: "i500", size: 15 });
  s.text(816, 38, "Google Scholar · ORCID", { f: "i400", size: 13, fill: C.mut, anchor: "end" });
  items.forEach(({ kind, title, venue, chip, color }, i) => {
    color = tone(color);
    const y = 58 + i * 76;
    inner(s, 12, y, 816, 68);
    s.add(rr(28.5, y + 14.5, 39, 39, 11, color.replace(")", " / 0.12)"), color.replace(")", " / 0.35)")));
    s.text(48, y + 39, kind, { f: "m500", size: 12, fill: color, anchor: "middle" });
    s.text(84, y + 30, fit(title, "i500", 15, 650), { f: "i500", size: 15 });
    s.text(84, y + 52, venue, { f: "i400", size: 13, fill: C.mut });
    const cw = measure(chip, "m500", 12) + 22;
    s.add(rr(812 - cw, y + 22, cw, 24, 8, C.pill)); s.text(812 - cw / 2, y + 38, chip, { f: "m500", size: 12, fill: C.fg2, anchor: "middle" });
  });
  return frost(s, { flakes: 40, depth: 10 });
}

// ---------- 8. footer ----------
function footer() {
  const s = new Svg(840, 96, "Open to AI/ML engineering, full-stack and research roles. Email ehsanul.siamdev@gmail.com");
  s.add(rr(4.5, 4.5, 831, 87, 43.5, C.card, C.line));
  s.box = { x: 4.5, y: 4.5, w: 831, h: 87, r: 43.5 };
  // multicolor dotted ring, like Inspora's "You're in" call pill
  const per = 2 * (831 - 87) + Math.PI * 87, n = 230;
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per, px, py; const rr2 = 43.5, L = 831 - 87;
    if (d < L) { px = 4.5 + rr2 + d; py = 4.5; }
    else if ((d -= L) < Math.PI * rr2) { const a = -Math.PI / 2 + d / rr2; px = 4.5 + rr2 + L + Math.cos(a) * rr2; py = 48 + Math.sin(a) * rr2; }
    else if ((d -= Math.PI * rr2) < L) { px = 4.5 + rr2 + L - d; py = 91.5; }
    else { d -= L; const a = Math.PI / 2 + d / rr2; px = 4.5 + rr2 + Math.cos(a) * rr2; py = 48 + Math.sin(a) * rr2; }
    const on = Math.sin(i * 0.31) + Math.sin(i * 0.07) > -0.2;
    if (on) s.dot(px, py, 1.4, `hsl(${Math.round(((200 + i * 1.4) % 360) / 8) * 8} 85% ${C.light ? 48 : 65}%)`);
  }
  s.flush();
  s.add(`<circle cx="54" cy="48" r="24" fill="${C.green}" fill-opacity="0.12" stroke="${C.green}" stroke-opacity="0.35"/>`);
  dotIcon(s, "check", 54 - 8.25, 48 - 6, 1.5, C.green);
  s.text(96, 44, "Open to AI/ML, full-stack and research roles", { f: "i500", size: 16 });
  s.text(96, 66, "ehsanul.siamdev@gmail.com", { f: "i400", size: 14, fill: C.mut });
  pillButton(s, 698, 28, 116, 40, "Email me", { fill: C.btn[0], color: C.btn[1] });
  return frost(s, { flakes: 30, depth: 9 });
}

// ---------- assemble ----------
const work = [
  { slug: "eventarc", name: "Eventarc", desc: "QR gates and live dashboards for crowds of 60,000.", stack: ["Go", "PostgreSQL", "Convex", "React"], kind: "crowd" },
  { slug: "docmind", name: "DocMind", desc: "Document Q&A API with grounded citations.", stack: ["Vertex AI RAG", "Gemini", "Qdrant"], kind: "doc" },
  { slug: "flowcv-mcp", name: "FlowCV MCP", desc: "50-tool MCP server for the FlowCV resume builder.", stack: ["MCP", "Node", "Chrome automation"], kind: "tools" },
  { slug: "polashi", name: "Polashi", desc: "Provably fair LLM social-deduction benchmark.", stack: ["Python", "LLM eval"], kind: "ring" },
  { slug: "scholarhub", name: "ScholarHub", desc: "12,000+ scholarships indexed daily by 272 spiders.", stack: ["React 19", "TanStack Start", "Convex"], kind: "sphere" },
  { slug: "kaajkormo", name: "KaajKormo", desc: "Swipe-to-apply jobs with AI CV parsing.", stack: ["React 19", "Rust/Axum", "PostgreSQL"], kind: "stack" },
];
const build = () => ({
  hero: heroCity(),
  ...Object.fromEntries(["Portfolio", "Resume", "LinkedIn", "Scholar", "X", "Email"].map((l) => [`link-${l.toLowerCase()}`, linkPill(l)])),
  shipping: shipping(), languages: languages(),
  "role-ledgercross": role({ title: "Software Engineer", org: "Ledgercross", since: "Jun 2026", site: "ledgercross.com", glyph: "LX", color: "hsl(213 94% 68%)", seed: 7 }),
  "role-arche": role({ title: "Lead Researcher, NLP", org: "Arché Intelligence Lab", since: "Jun 2026", site: "arche-lab.org", glyph: "A", color: "hsl(43 96% 56%)", seed: 11 }),
  ...Object.fromEntries(work.map((p) => [`work-${p.slug}`, project(p)])),
  research: research([
    { kind: "PA", title: "Decoding Research Trends: a clustering-based topic modeling framework", venue: "IEEE QPAIN 2026 · paper", chip: "IEEE", color: "hsl(258 90% 76%)" },
    { kind: "CH", title: "Beyond NER: medical BERTs for multi-label adverse drug reaction classification", venue: "IDAA 2025 · Taylor & Francis · chapter", chip: "T&F", color: "hsl(172 66% 50%)" },
    { kind: "TK", title: "Cyclones and Calamity: a statistical unmasking of losses in Bangladesh", venue: "South Asian Climate Conference 2024 · talk", chip: "TALK", color: "hsl(43 96% 56%)" },
  ]),
  footer: footer(),
});
mkdirSync("assets/light", { recursive: true });
let n = 0;
for (const [theme, dir] of [["dark", "assets"], ["light", "assets/light"]]) {
  C = THEMES[theme];
  // Self-check before writing: a bad API shape shows up as NaN or undefined in the markup, never ship that
  for (const [k, s] of Object.entries(build())) {
    const out = s.toString();
    if (/NaN|undefined|Infinity|null/.test(out.replace(/base64,[^)]*/g, ""))) throw new Error(`${dir}/${k}.svg contains NaN, undefined, Infinity or null`);
    writeFileSync(`${dir}/${k}.svg`, out);
    n++;
  }
}
console.log(`rendered ${n} SVGs${SNOW ? " with snow" : ""}: ${total} contributions, ${streak}-day streak, last push ${lastPush.name}`);


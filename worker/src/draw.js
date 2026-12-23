import { PROJECTS, UPSTREAMS } from "./content.js";
import { FLAKE_CSS, PATCHES, SNOW, cap, flakes, isWinter, ridge, ridgeLip, ridgeSize } from "./snow.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DHAKA = 6 * HOUR;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const THEMES = {
  dark: { text: "#e6edf3", muted: "#8b949e", link: "#4493f8", gold: "#ffdc9c" },
  light: { text: "#1f2328", muted: "#59636e", link: "#0969da", gold: "#844508" },
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const stars = (count) => compact.format(count).toLowerCase();
const plural = (count, noun) => `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const face = (name, font) => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${font}) format("woff2")}`;

function svg({ width, height, label, css = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><title>${escape(label)}</title><style>${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>${body}</svg>`;
}

function wrap(text, columns) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = lines.at(-1);
    if (line && line.length + word.length + 1 > columns) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

const paragraph = (lines, { x, y, step }) =>
  lines.map((line, i) => `<text x="${x}" y="${y + i * step}">${escape(line)}</text>`).join("");

export function dhakaTime(now) {
  const time = new Date(now + DHAKA);
  const hour = time.getUTCHours();
  const sky = hour >= 5 && hour < 8 ? "morning" : hour >= 8 && hour < 16 ? "noon" : hour >= 16 && hour < 19 ? "dusk" : "night";
  return { clock: time.toISOString().slice(11, 16), sky, winter: isWinter(time) };
}

// What the room looks like now, worked out from when each thing was last touched.
export function roomNow(state, now) {
  const since = (time) => (time ? now - time : Infinity);
  return {
    lampOn: state.lampOn,
    awake: since(state.pettedAt) < 10 * MINUTE,
    hearts: since(state.pettedAt) < MINUTE,
    watered: since(state.wateredAt) < 12 * HOUR,
    drops: since(state.wateredAt) < MINUTE,
  };
}

const WINDOW = "M998 0h78v156l-23-14v-12l-21-6v-16l-34-12zM1086 14l62 14v158l-62-26z";
const SKIES = {
  morning: `<path d="${WINDOW}" fill="#ff9d5c" fill-opacity=".42" style="mix-blend-mode:screen"/>`,
  noon: `<path d="${WINDOW}" fill="#7cc6ff" fill-opacity=".62" style="mix-blend-mode:screen"/>`,
  dusk: "",
  night: `<path d="${WINDOW}" fill="#2a2360" fill-opacity=".82" style="mix-blend-mode:multiply"/>`,
};
const LAMP_ON = `<radialGradient id="lamp"><stop stop-color="#ffcf70" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf70" stop-opacity="0"/></radialGradient><circle cx="915" cy="110" r="190" fill="url(#lamp)" style="mix-blend-mode:screen"/>`;
const LAMP_OFF = `<linearGradient id="dark"><stop stop-color="#1b0b3a" stop-opacity="0"/><stop offset=".2" stop-color="#1b0b3a" stop-opacity=".72"/></linearGradient><radialGradient id="crt"><stop stop-color="#5ff5cf" stop-opacity=".38"/><stop offset="1" stop-color="#5ff5cf" stop-opacity="0"/></radialGradient><rect x="420" width="834" height="416" fill="url(#dark)" style="mix-blend-mode:multiply"/><ellipse cx="915" cy="67" rx="29" ry="9" fill="#3b1a1c"/><circle cx="955" cy="150" r="170" fill="url(#crt)"/>`;
const SNORES = `<g class="snore" fill="#fff0dc"><path d="M1040 186h9v2l-6 5h6v2h-9v-2l6-5h-6z"/><path d="M1054 176h7v2l-4 4h4v2h-7v-2l4-4h-4z"/></g>`;
const EYES = `<path d="M1027 216h9v7h-9zM1043 215h9v7h-9z" fill="#f2a551"/><path d="M1029 215h5v7h-5zM1045 214h5v7h-5z" fill="#1d0d1f"/><path d="M1030 216h2v2h-2zM1046 215h2v2h-2z" fill="#fff"/>`;
const HEARTS = `<g class="hearts" fill="#ff5d7d"><path d="M1032 188h4v-3h4v3h4v-3h4v3h3v6h-3v3h-3v3h-3v3h-4v-3h-3v-3h-3v-3h-3v-6h3z"/><path d="M1064 180h3v-2h3v2h3v-2h3v2h2v4h-2v2h-2v2h-2v2h-3v-2h-2v-2h-2v-2h-2v-4h2z"/><path d="M1012 178h3v-2h3v2h3v-2h3v2h2v4h-2v2h-2v2h-2v2h-3v-2h-2v-2h-2v-2h-2v-4h2z"/></g>`;
const DROPS = `<g class="drops" fill="#8fd8ff">${[[1108, 232], [1124, 222], [1140, 210], [1156, 218], [1172, 212], [1190, 220]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="8"/>`).join("")}</g>`;
const ROOM_CSS = `text{font-family:Pixel,monospace}.name{font-family:Word,monospace;font-size:150px;fill:#fff0dc}
.cursor{animation:blink 1s steps(1) 6}@keyframes blink{50%{opacity:0}}
.snore path{animation:rise 4s steps(10) 3 both}.snore path:nth-child(2){animation-delay:1.3s}
.hearts path{animation:rise 2.4s steps(12) 2 both}.hearts path:nth-child(2){animation-delay:.35s}.hearts path:nth-child(3){animation-delay:.7s}
.drops rect{animation:fall 1.1s steps(9) 3 both}.drops rect:nth-child(2n){animation-delay:.25s}.drops rect:nth-child(3n){animation-delay:.5s}
@keyframes rise{0%{transform:translateY(8px);opacity:0}25%{opacity:1}100%{transform:translateY(-34px);opacity:0}}
@keyframes fall{0%{transform:translateY(0);opacity:1}90%{opacity:1}100%{transform:translateY(62px);opacity:0}}`;

export function room({ data, state, now, phone, assets }) {
  const { clock, sky, winter } = dhakaTime(now);
  const look = roomNow(state, now);
  const scene = `<image width="1254" height="416" href="data:image/webp;base64,${assets.room}"/>${SKIES[sky]}${winter ? `<clipPath id="panes"><path d="${WINDOW}"/></clipPath><g clip-path="url(#panes)"><g transform="translate(998 0)">${flakes({ width: 152, height: 190, count: 26 })}</g></g>` : ""}${look.lampOn ? LAMP_ON : LAMP_OFF}
<path d="M916 109l75 16v64l-75-20z" fill="#0c2b33"/><g transform="matrix(1 .213 0 1 916 109)" fill="#6ffbdc"><text x="6" y="31" font-size="40">${data.today}</text><text x="7" y="50" font-size="19">today</text></g>
${look.awake ? EYES : SNORES}${look.hearts ? HEARTS : ""}${look.drops ? DROPS : ""}`;
  const name = (x, y) => `<text class="name" x="${x}" y="${y}">Siam<tspan class="cursor" fill="#85fada">_</tspan></text>`;
  const total = `${data.total.toLocaleString("en-US")} contributions this year`;
  const days = `${plural(data.streak, "day")} in a row`;
  const css = face("Word", assets.word) + face("Pixel", assets.pixel) + ROOM_CSS + (winter ? FLAKE_CSS : "");
  const label = `Siam's room at ${clock} in Dhaka. ${total}, ${days}. The lamp is ${look.lampOn ? "on" : "off"} and the cat is ${look.awake ? "awake" : "asleep"}.`;
  if (phone) {
    return svg({
      width: 700, height: 700, label, css,
      body: `<rect width="700" height="700" fill="#12031f"/>${winter ? flakes({ width: 700, height: 284, count: 22 }) : ""}${name(34, 138)}<g font-size="46"><text x="38" y="200" fill="#ffdc9c">${total}</text><text x="38" y="250" fill="#85fada">${days}</text></g><svg y="284" width="700" height="416" viewBox="554 0 700 416">${scene}</svg>`,
    });
  }
  return svg({
    width: 1254, height: 416, label, css,
    body: `${scene}${winter ? `<svg width="524" height="416">${flakes({ width: 524, height: 416, count: 26 })}</svg>` : ""}${name(60, 190)}<g font-size="34"><text x="64" y="250" fill="#ffdc9c">${total}</text><text x="64" y="290" fill="#85fada">${days}</text><text x="64" y="330" fill="#c9b3d6">${clock} in Dhaka</text></g>`,
  });
}

const BUTTONS = {
  cat: { lines: ["Pet the cat"], status: (state, look) => (state.pets ? plural(state.pets, "pet") : look.awake ? "awake" : "asleep") },
  lamp: { lines: ["Lamp"], status: (_, look) => (look.lampOn ? "on" : "off") },
  plant: { lines: ["Water", "the plant"], status: (_, look) => (look.drops ? "just watered" : look.watered ? "watered" : "thirsty") },
};
export const BUTTON_NAMES = Object.keys(BUTTONS);

export function button({ name, state, now, phone, assets }) {
  const { lines, status } = BUTTONS[name];
  const text = status(state, roomNow(state, now));
  const [width, height, size] = phone ? [116, 92, 24] : [282, 70, 28];
  const rows = phone ? lines : [lines.join(" ")];
  const top = phone && rows.length === 1 ? 42 : 32;
  const { winter } = dhakaTime(now);
  const drift = winter ? 10 : 0;
  return svg({
    width, height: height + drift, label: `${lines.join(" ")}: ${text}`,
    css: face("Pixel", assets.pixel),
    body: `<g transform="translate(0 ${drift})"><g shape-rendering="crispEdges"><rect x="3" width="${width - 6}" height="${height}" fill="#2a1238"/><rect x="3" width="${width - 6}" height="3" fill="#4a2560"/><rect x="3" y="${height - 4}" width="${width - 6}" height="4" fill="#16071f"/></g><g text-anchor="middle"><g font-family="Pixel,monospace" font-size="${size}" fill="#fff0dc">${rows.map((row, i) => `<text x="${width / 2}" y="${top + i * 22}">${row}</text>`).join("")}</g><text x="${width / 2}" y="${top + rows.length * 22 - 1}" font-family="${SANS}" font-size="${phone ? 13 : 14}" fill="#c9b3d6">${text}</text></g></g>${winter ? cap({ x: 3, y: drift, width: width - 6, seed: BUTTON_NAMES.indexOf(name) * 37 }) : ""}`,
  });
}

const icon = (rows) =>
  rows.flatMap((row, y) => [...row].map((cell, x) => (cell === "#" ? `M${x} ${y}h1v1h-1z` : ""))).join("");

export function screen({ data, state, now, phone, assets }) {
  const project = PROJECTS.find(({ slug }) => slug === state.disk);
  const live = data.projects[project.slug];
  const pushed = new Date(live.pushedAt);
  const facts = [live.language, live.stars ? `★ ${stars(live.stars)}` : "", `last push ${pushed.getUTCDate()} ${MONTHS[pushed.getUTCMonth()]}`].filter(Boolean);
  const about = wrap(project.about, phone ? 26 : 54);
  const size = phone
    ? { width: 310, height: 350, x: 34, title: 158, titleSize: 38, aboutY: 188, step: 21, aboutSize: 15, icon: "translate(34 36) scale(5.75)" }
    : { width: 846, height: 300, x: 236, title: 118 - (about.length - 1) * 8, titleSize: 50, aboutY: 154 - (about.length - 1) * 8, step: 25, aboutSize: 17, icon: "translate(42 74) scale(10.5)" };
  const { width, height } = size;
  const glass = height - 50;
  const factLines = wrap(facts.join(" · "), phone ? 30 : 60);
  return svg({
    width, height, label: `${project.name}. ${project.about} ${facts.join(", ")}.`,
    css: `${face("Pixel", assets.pixel)}${face("Mono", assets.mono)}.beam{opacity:0;animation:beam 700ms steps(14) 2}@keyframes beam{from{opacity:.4;transform:translateY(0)}to{opacity:.1;transform:translateY(${height - 90}px)}}`,
    body: `<defs><pattern id="lines" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="1" fill="#000" fill-opacity=".16"/></pattern></defs>
<rect width="${width}" height="${height}" rx="9" fill="#a58a6d"/><rect width="${width}" height="${height - 5}" rx="9" fill="#f1dfc6"/><rect y="4" width="${width}" height="${height - 9}" rx="7" fill="#b89c7e"/><rect y="4" width="${width - 4}" height="${height - 9}" rx="7" fill="#e6d2b6"/><rect x="4" y="4" width="${width - 8}" height="${height - 9}" rx="5" fill="#d9c2a4"/>
<rect x="16" y="16" width="${width - 32}" height="${glass}" fill="#06191e"/><rect x="20" y="20" width="${width - 40}" height="${glass - 8}" fill="#0b2a31"/>
<rect class="beam" x="20" y="20" width="${width - 40}" height="26" fill="#7ff7d8"/>
<path transform="${size.icon}" d="${icon(project.icon)}" fill="#7ff7d8" shape-rendering="crispEdges"/>
<text x="${size.x}" y="${size.title}" font-family="Pixel,monospace" font-size="${phone && project.name.length > 12 ? 32 : size.titleSize}" fill="#d6fff3">${escape(project.name)}</text>
<g font-family="Mono,monospace" font-size="${size.aboutSize}" fill="#7ff7d8">${paragraph(about, { x: size.x, y: size.aboutY, step: size.step })}</g>
<g font-family="Mono,monospace" font-size="${phone ? 13 : 15}" fill="#4cc9ad">${paragraph(factLines, { x: size.x, y: size.aboutY + about.length * size.step + 10, step: 19 })}</g>
<rect x="20" y="20" width="${width - 40}" height="${glass - 8}" fill="url(#lines)"/>
<text x="16" y="${height - 13}" font-family="Pixel,monospace" font-size="19" fill="#46331f">AFTER HOURS</text><g shape-rendering="crispEdges"><rect x="${width / 2 - (phone ? 30 : 75)}" y="${height - 22}" width="${phone ? 110 : 150}" height="7" fill="#3a2b20"/><rect x="${width - 25}" y="${height - 23}" width="9" height="9" fill="#39d98a"/></g>${dhakaTime(now).winter ? ridgeLip({ snow: state.snow, now, phone }) : ""}`,
  });
}

export function disk({ slug, state, now, small, assets }) {
  const { label, name, color } = PROJECTS.find((project) => project.slug === slug);
  const loaded = state.disk === slug;
  const { winter } = dhakaTime(now);
  const [width, height] = small ? [92, 92] : [141, 141];
  const text = label.length > 1
    ? `<text x="66" y="84" font-size="20">${label[0]}</text><text x="66" y="105" font-size="20">${label[1]}</text>`
    : `<text x="66" y="97" font-size="23">${label[0]}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="-4.5 0 141 141" role="img"><title>${escape(name)}${loaded ? ", loaded" : ""}</title><style>${face("Pixel", assets.pixel)}</style><g transform="translate(0 ${(loaded ? 2 : 12) + (winter ? 3 : 0)})"><g shape-rendering="crispEdges"><path d="M4 0h112l16 16v110H4l-4-4V4z" fill="${color}"/><path d="M0 118h132v8H4z" fill="#000" fill-opacity=".28"/><path d="M30 0h72v38H30z" fill="#d6d2cc"/><path d="M78 6h14v26H78z" fill="#3a3540"/><path d="M12 54h108v62H12z" fill="#fff4e2"/><path d="M12 54h108v7H12z" fill="${color}" fill-opacity=".55"/></g><g font-family="Pixel,monospace" fill="#2a1a2e" text-anchor="middle">${text}</g>${winter ? cap({ x: 0, y: 2, width: 116, depth: 1, seed: slug.length * 11 }) : ""}</g></svg>`;
}

const SPINES = ["#b8433f", "#d9973a", "#2f7f7a", "#7d56b8", "#4f8f4a", "#c2508c", "#3d6fb0"];
const POT = `<path d="M6 26h24v22H10V44H6z" fill="#c96a8c"/><path d="M4 24h28v6H4z" fill="#e58aa8"/><path d="M16 4h5v20h-5zM4 10h12v5H4zM21 6h12v5H21zM8 0h9v6H8z" fill="#6fae3f"/>`;
const WIDTH_PER_WEEK = 15.7;

// The plant stands in the longest quiet stretch, if there is room for it.
export function quietStretch(weeks) {
  let best = { start: 0, length: 0 };
  let length = 0;
  weeks.forEach(({ count }, i) => {
    length = count < 5 ? length + 1 : 0;
    if (length > best.length) best = { start: i - length + 1, length };
  });
  return best.length >= 3 ? best : undefined;
}

export function shelf({ data, now, phone, theme, assets }) {
  const { muted, gold } = THEMES[theme];
  const { winter } = dhakaTime(now);
  const { weeks } = data;
  const max = Math.max(...weeks.map(({ count }) => count));
  const gap = quietStretch(weeks);
  const inGap = (i) => gap && i >= gap.start && i < gap.start + gap.length;
  const x = (i) => 8 + i * WIDTH_PER_WEEK;
  const books = weeks.map(({ count }, i) => {
    if (!count || inGap(i)) return "";
    const height = Math.max(5, Math.round((count / max) * 132));
    const y = 170 - height;
    const bands = height > 34 ? `<rect x="${x(i)}" y="${y + 8}" width="14" height="3" fill="#ffdc9c"/><rect x="${x(i)}" y="${y + height - 14}" width="14" height="3" fill="#ffdc9c"/>` : "";
    return `<g class="book" style="animation-delay:${i * 14}ms"><rect x="${x(i)}" y="${y}" width="14" height="${height}" fill="${SPINES[(i * 5 + Math.floor(i / 3)) % SPINES.length]}"/><rect x="${x(i)}" y="${y}" width="3" height="${height}" fill="#fff" fill-opacity=".2"/><rect x="${x(i) + 12}" y="${y}" width="2" height="${height}" fill="#000" fill-opacity=".3"/>${bands}${winter ? `<path d="M${x(i) - 1} ${y - 3}h16v${i % 3 ? 5 : 7}h-5v-2h-11z" fill="${SNOW[theme].top}"/>` : ""}</g>`;
  }).join("");
  const best = weeks.findIndex(({ count }) => count === max);
  const months = weeks.flatMap(({ start }, i) => {
    const month = start.slice(5, 7);
    const isNew = i > 0 && month !== weeks[i - 1].start.slice(5, 7);
    return isNew && i < weeks.length - 1 ? [{ i, name: MONTHS[Number(month) - 1] }] : [];
  }).filter((_, i) => !phone || i % 3 === 2);
  const plant = gap ? `<g transform="translate(${x(gap.start) + (gap.length * WIDTH_PER_WEEK) / 2 - 18} 122)">${POT}</g>` : "";
  const height = phone ? 232 : 212;
  return svg({
    width: 846, height,
    label: `${weeks.length} books, one for each week of the last year. The tallest is ${plural(max, "contribution")}.`,
    css: `${face("Pixel", assets.pixel)}text{font-family:Pixel,monospace}.book{animation:slot 380ms cubic-bezier(.23,1,.32,1) both}@keyframes slot{from{transform:translateY(-26px)}}`,
    body: `<g shape-rendering="crispEdges"><rect y="170" width="846" height="12" fill="#7a4030"/><rect y="170" width="846" height="4" fill="#a45c40"/><rect y="180" width="846" height="4" fill="#4a2320"/>${books}${plant}</g><text x="${x(best) + 7}" y="31" text-anchor="middle" font-size="${phone ? 40 : 21}" fill="${gold}">${max.toLocaleString("en-US")}</text><g font-size="${phone ? 42 : 21}" fill="${muted}">${months.map(({ i, name }) => `<text x="${Math.min(x(i), phone ? 776 : 812)}" y="${phone ? 221 : 205}">${name}</text>`).join("")}</g>`,
  });
}

const SHOWN = 6;
const MERGED_SIZES = {
  phone: { width: 310, columns: 38 },
  mid: { width: 560, columns: 68 },
  wide: { width: 846, columns: 104 },
};

export function merged({ slug, data, size, theme }) {
  const { text, muted, link } = THEMES[theme];
  const { name } = UPSTREAMS.find((upstream) => upstream.slug === slug);
  const { stars: count, prs } = data.merged[slug];
  const { width, columns } = MERGED_SIZES[size];
  let y = 18;
  const rows = prs.slice(0, SHOWN).map((pr) => {
    const number = `#${pr.number}`;
    const [first, ...rest] = wrap(`${number} ${pr.text}`, columns);
    y += 27;
    const head = `<text x="0" y="${y}"><tspan fill="${link}">${number}</tspan>${escape(first.slice(number.length))}</text>`;
    return head + rest.map((line) => `<text x="0" y="${(y += 21)}">${escape(line)}</text>`).join("");
  }).join("");
  const more = prs.length > SHOWN ? `<text x="0" y="${(y += 27)}" fill="${muted}">and ${prs.length - SHOWN} more</text>` : "";
  return svg({
    width, height: y + 16,
    label: `${name}, ${stars(count)} stars. ${prs.slice(0, SHOWN).map((pr) => `#${pr.number} ${pr.text}`).join(" ")}`,
    body: `<g font-family="${SANS}" font-size="16" fill="${text}"><text x="0" y="17" font-weight="600">${name}</text><text x="${width}" y="17" text-anchor="end" fill="${muted}">★ ${stars(count)}</text>${rows}${more}</g>`,
  });
}

const blank = (width) => svg({ width, height: 1, label: "", body: "" });

export function snowPatch({ patch, state, now, phone, theme, assets }) {
  const size = ridgeSize(phone);
  if (!dhakaTime(now).winter) return blank(size.patch);
  const { css, body } = ridge({ snow: state.snow, now, phone, theme });
  const { snowmen } = state.snow;
  const hint = snowmen ? `${plural(snowmen, "snowman").replace("snowmans", "snowmen")} built. Click the snow.` : "Click the snow, then roll the ball.";
  const label = patch === PATCHES - 1 ? "The snowman's patch" : state.snow.balls[patch] ? "Roll the snowball" : "Scoop up the snow";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.patch}" height="${size.height}" viewBox="${patch * size.patch} 0 ${size.patch} ${size.height}" role="img"><title>${label}</title><style>${face("Pixel", assets.pixel)}${FLAKE_CSS}${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>${flakes({ width: size.width, height: size.height, count: phone ? 9 : 22, color: SNOW[theme].top })}<text x="${size.width * 0.42}" y="${phone ? 20 : 26}" text-anchor="middle" font-family="Pixel,monospace" font-size="${phone ? 18 : 26}" fill="${THEMES[theme].muted}">${hint}</text>${body}</svg>`;
}

export function snowRoomLink({ now, phone, assets }) {
  const width = phone ? 310 : 846;
  if (!dhakaTime(now).winter) return blank(width);
  return svg({
    width, height: 66, label: "Open the snow room",
    css: face("Pixel", assets.pixel),
    body: `<g shape-rendering="crispEdges"><rect x="3" y="12" width="${width - 6}" height="54" fill="#123c46"/><rect x="3" y="62" width="${width - 6}" height="4" fill="#06191e"/></g><text x="${width / 2}" y="48" text-anchor="middle" font-family="Pixel,monospace" font-size="${phone ? 21 : 28}" fill="#d6fff3">${phone ? "Throw snowballs for real" : "Open the snow room and throw snowballs for real"}</text>${cap({ x: 3, y: 12, width: width - 6, depth: 3, seed: 5 })}`,
  });
}

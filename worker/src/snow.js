// Winter dressing and the snow ridge on the monitor. Everything sits on a 4px grid to match the pixel art.
const CELL = 4;
const MINUTE = 60_000;
const REFILL_STARTS = 10 * MINUTE;
const REFILL_ENDS = 120 * MINUTE;
const BIGGEST_BALL = 4;
const SNOWMAN_PARTS = 3;

export const PATCHES = 6;
const YARD = PATCHES - 1;

export const SNOW = { dark: { top: "#eef4fc", shade: "#b7cbe6" }, light: { top: "#cfdff3", shade: "#8fa9cf" } };

export const isWinter = (dhakaDate) => [11, 0, 1].includes(dhakaDate.getUTCMonth());

export const FRESH_SNOW = {
  clearedAt: Array(PATCHES).fill(0),
  balls: Array(PATCHES).fill(0),
  parts: 0,
  snowmen: 0,
  last: undefined,
};

// 0 just after a patch is cleared, 1 once new snow has covered it.
const refill = (clearedAt, now) => Math.min(1, Math.max(0, (now - clearedAt - REFILL_STARTS) / (REFILL_ENDS - REFILL_STARTS)));

// Clicking snow scoops it into a ball. Clicking a ball rolls it one patch right. Balls that reach the last patch stack up.
export function poke(snow, patch, now) {
  const clearedAt = snow.clearedAt.with(patch, now);
  if (patch === YARD) {
    if (snow.parts === SNOWMAN_PARTS) return { ...snow, clearedAt, parts: 0, last: { kind: "topple", patch, at: now } };
    return { ...snow, clearedAt, ...stack(snow), last: { kind: "stack", patch, at: now } };
  }
  if (!snow.balls[patch]) {
    return { ...snow, clearedAt, balls: snow.balls.with(patch, 1), last: { kind: "scoop", patch, at: now } };
  }
  const next = patch + 1;
  const rolled = { ...snow, balls: snow.balls.with(patch, 0), last: { kind: "roll", patch, at: now } };
  if (next === YARD) return { ...rolled, ...stack(snow) };
  const gained = refill(snow.clearedAt[next], now) > 0.3 || snow.balls[next] ? 1 : 0;
  const size = Math.min(BIGGEST_BALL, Math.max(snow.balls[patch], snow.balls[next]) + gained);
  return { ...rolled, balls: rolled.balls.with(next, size), clearedAt: snow.clearedAt.with(next, now) };
}

function stack({ parts, snowmen }) {
  const next = parts === SNOWMAN_PARTS ? 1 : parts + 1;
  return { parts: next, snowmen: next === SNOWMAN_PARTS ? snowmen + 1 : snowmen };
}

// The same column always gets the same snow, so pictures drawn apart still line up.
const noise = (i) => {
  const value = Math.sin(i * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};
const lump = (i) => 0.5 + 0.25 * Math.sin(i / 3.1) + 0.25 * Math.sin(i / 7.3 + 2);
const columns = (cells, draw) => Array.from({ length: cells }, (_, i) => draw(i)).join("");

// Snow resting on an edge at `y`, hanging a little over it.
export function cap({ x, y, width, depth = 2, seed = 0, colors = SNOW.dark }) {
  const cells = Math.round(width / CELL);
  const height = (i) => Math.max(1, Math.round(depth * lump(i + seed)) - (i === 0 || i === cells - 1 ? 1 : 0));
  const drip = (i) => (noise(i + seed) > 0.72 ? 2 : 1);
  const top = columns(cells, (i) => `M${x + i * CELL} ${y - height(i) * CELL}h${CELL}v${(height(i) + drip(i)) * CELL}h-${CELL}z`);
  const shade = columns(cells, (i) => `M${x + i * CELL} ${y + (drip(i) - 1) * CELL}h${CELL}v${CELL}h-${CELL}z`);
  return `<g shape-rendering="crispEdges"><path d="${top}" fill="${colors.top}"/><path d="${shade}" fill="${colors.shade}"/></g>`;
}

export const FLAKE_CSS = "@keyframes snow{from{transform:translateY(calc(-1px*var(--h)))}to{transform:none}}.fall{animation:snow linear 4}";

// Each layer holds its flakes twice, one height apart, so it loops without a jump. It settles after four loops.
export function flakes({ width, height, count, color = "#fff", seed = 1 }) {
  return [[4, 0.95, 11], [3, 0.7, 17], [2, 0.5, 25]].map(([size, opacity, seconds], layer) => {
    const path = Array.from({ length: count }, (_, i) => {
      const x = Math.floor(noise(i * 3 + layer * 101 + seed) * width);
      const y = Math.floor(noise(i * 7 + layer * 53 + seed + 0.5) * height);
      return `M${x} ${y}h${size}v${size}h-${size}zM${x} ${y + height}h${size}v${size}h-${size}z`;
    }).join("");
    return `<path class="fall" style="--h:${height};animation-duration:${seconds}s" d="${path}" fill="${color}" fill-opacity="${opacity}"/>`;
  }).join("");
}

function ball({ x, y, radius, colors }) {
  const cells = Math.ceil(radius / CELL);
  let top = "";
  let shade = "";
  for (let row = -cells; row < cells; row++) {
    for (let col = -cells; col < cells; col++) {
      if (Math.hypot(row + 0.5, col + 0.5) * CELL > radius) continue;
      const cell = `M${x + col * CELL} ${y + row * CELL}h${CELL}v${CELL}h-${CELL}z`;
      if (row + col * 0.6 > cells * 0.55) shade += cell;
      else top += cell;
    }
  }
  return `<path d="${top}" fill="${colors.top}"/><path d="${shade}" fill="${colors.shade}"/>`;
}

// The ridge is drawn once and cut into patches, so a ball can roll across the cuts.
export function ridgeSize(phone) {
  const patch = phone ? 52 : 141;
  return { patch, width: patch * PATCHES, height: phone ? 104 : 124, cells: Math.floor((patch * PATCHES) / CELL) };
}

const patchOf = (i, size) => Math.min(YARD, Math.floor((i * CELL) / size.patch));

function depth(i, size, snow, now) {
  const full = Math.max(2, Math.round(4 + 4 * lump(i / 2)) - (i < 2 || i > size.cells - 3 ? 1 : 0));
  return Math.max(1, Math.round(full * refill(snow.clearedAt[patchOf(i, size)], now)));
}

// The part of the ridge that hangs over the monitor's top edge.
export function ridgeLip({ snow, now, phone }) {
  const size = ridgeSize(phone);
  const drawn = columns(size.cells, (i) => {
    const deep = depth(i, size, snow, now) > 1;
    return deep && i > 0 && i < size.cells - 1 ? `M${i * CELL} 0h${CELL}v${noise(i) > 0.7 ? 12 : 8}h-${CELL}z` : "";
  });
  return `<path d="${drawn}" fill="${SNOW.dark.shade}" shape-rendering="crispEdges"/>`;
}

const RIDGE_CSS = `.melt{opacity:0;animation:melt 1ms linear backwards}@keyframes melt{from{opacity:1}to{opacity:0}}
.pop{animation:pop .5s steps(6) .5s backwards}@keyframes pop{from{transform:translateY(16px)}}
.roll{animation:roll 1.3s steps(18) backwards}@keyframes roll{from{transform:translateX(var(--from))}}
.drop{animation:drop .5s steps(8) backwards}@keyframes drop{from{transform:translateY(-70px)}}`;

export function ridge({ snow, now, phone, theme }) {
  const colors = SNOW[theme];
  const size = ridgeSize(phone);
  const { height } = size;
  const fresh = snow.last && now - snow.last.at < MINUTE ? snow.last : undefined;
  const column = (i, rows) => `M${i * CELL} ${height - rows * CELL}h${CELL}v${rows * CELL}h-${CELL}z`;
  const lying = columns(size.cells, (i) => column(i, depth(i, size, snow, now)));

  const cleared = fresh?.kind === "roll" ? fresh.patch + 1 : fresh?.patch;
  const melting = fresh
    ? columns(size.cells, (i) => {
      if (patchOf(i, size) !== cleared) return "";
      const delay = Math.round(((i * CELL - cleared * size.patch) / size.patch) * 900);
      return `<path class="melt" style="animation-delay:${delay}ms" d="${column(i, Math.max(2, Math.round(4 + 3 * lump(i / 2))))}" fill="${colors.top}"/>`;
    })
    : "";

  const middle = (patch) => Math.round(((patch + 0.5) * size.patch) / CELL) * CELL;
  const balls = snow.balls.map((ballSize, patch) => {
    if (!ballSize) return "";
    const radius = phone ? 8 + ballSize * 4 : 12 + ballSize * 8;
    const motion = fresh?.kind === "scoop" && fresh.patch === patch ? ' class="pop"'
      : fresh?.kind === "roll" && fresh.patch + 1 === patch ? ` class="roll" style="--from:-${size.patch}px"` : "";
    return `<g${motion}>${ball({ x: middle(patch), y: height - CELL - Math.floor(radius / CELL) * CELL, radius, colors })}</g>`;
  }).join("");

  const landed = fresh?.kind === "stack" || (fresh?.kind === "roll" && fresh.patch + 1 === YARD);
  return {
    css: RIDGE_CSS,
    body: `<g shape-rendering="crispEdges"><path d="${lying}" fill="${colors.top}"/>${melting}${balls}${snowman({ x: middle(YARD), y: height - 8, parts: snow.parts, colors, landed, scale: phone ? 0.75 : 1 })}</g>`,
  };
}

function snowman({ x, y, parts, colors, landed, scale }) {
  const at = (dx, dy, w, h, fill) => `<rect x="${dx}" y="${dy}" width="${w}" height="${h}" fill="${fill}"/>`;
  const drawings = [
    ball({ x: 0, y: -16, radius: 24, colors }),
    ball({ x: 0, y: -48, radius: 18, colors }) + at(-2, -54, 4, 4, "#2a1a2e") + at(-2, -42, 4, 4, "#2a1a2e"),
    ball({ x: 0, y: -72, radius: 14, colors })
      + at(-8, -76, 4, 4, "#2a1a2e") + at(4, -76, 4, 4, "#2a1a2e") + at(0, -72, 14, 4, "#ff8a3d")
      + at(-12, -64, 24, 4, "#e2573f") + at(8, -60, 4, 12, "#e2573f")
      + at(-16, -88, 32, 4, "#5a2f75") + at(-10, -102, 20, 14, "#5a2f75") + at(-10, -92, 20, 4, "#e2573f"),
  ].slice(0, parts);
  return `<g transform="translate(${x} ${y}) scale(${scale})">${drawings.map((drawing, i) => `<g${landed && i === parts - 1 ? ' class="drop"' : ""}>${drawing}</g>`).join("")}</g>`;
}

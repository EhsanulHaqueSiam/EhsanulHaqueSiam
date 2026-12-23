// Winter dressing. Everything sits on a 4px grid to match the pixel art.
const CELL = 4;

export const SNOW = { dark: { top: "#eef4fc", shade: "#b7cbe6" }, light: { top: "#cfdff3", shade: "#8fa9cf" } };

export const isWinter = (dhakaDate) => [11, 0, 1].includes(dhakaDate.getUTCMonth());

// The same column always gets the same snow, so a picture stays the same between two loads.
const noise = (i) => {
  const value = Math.sin(i * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};
const lump = (i) => 0.5 + 0.25 * Math.sin(i / 3.1) + 0.25 * Math.sin(i / 7.3 + 2);
const columns = (from, to, draw) => Array.from({ length: to - from }, (_, i) => draw(from + i)).join("");

// Snow resting on an edge at `y`, hanging a little over it.
export function cap({ x, y, width, depth = 2, seed = 0, colors = SNOW.dark }) {
  const cells = Math.round(width / CELL);
  const height = (i) => Math.max(1, Math.round(depth * lump(i + seed)) - (i === 0 || i === cells - 1 ? 1 : 0));
  const drip = (i) => (noise(i + seed) > 0.72 ? 2 : 1);
  const top = columns(0, cells, (i) => `M${x + i * CELL} ${y - height(i) * CELL}h${CELL}v${(height(i) + drip(i)) * CELL}h-${CELL}z`);
  const shade = columns(0, cells, (i) => `M${x + i * CELL} ${y + (drip(i) - 1) * CELL}h${CELL}v${CELL}h-${CELL}z`);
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

function ball({ y, radius, colors }) {
  const cells = Math.ceil(radius / CELL);
  let top = "";
  let shade = "";
  for (let row = -cells; row < cells; row++) {
    for (let col = -cells; col < cells; col++) {
      if (Math.hypot(row + 0.5, col + 0.5) * CELL > radius) continue;
      const cell = `M${col * CELL} ${y + row * CELL}h${CELL}v${CELL}h-${CELL}z`;
      if (row + col * 0.6 > cells * 0.55) shade += cell;
      else top += cell;
    }
  }
  return `<path d="${top}" fill="${colors.top}"/><path d="${shade}" fill="${colors.shade}"/>`;
}

const box = (x, y, width, height, fill) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const snowman = (colors) => [
  ball({ y: -16, radius: 24, colors }),
  ball({ y: -48, radius: 18, colors }) + box(-2, -54, 4, 4, "#2a1a2e") + box(-2, -42, 4, 4, "#2a1a2e"),
  ball({ y: -72, radius: 14, colors })
    + box(-8, -76, 4, 4, "#2a1a2e") + box(4, -76, 4, 4, "#2a1a2e") + box(0, -72, 14, 4, "#ff8a3d")
    + box(-12, -64, 24, 4, "#e2573f") + box(8, -60, 4, 12, "#e2573f")
    + box(-16, -88, 32, 4, "#5a2f75") + box(-10, -102, 20, 14, "#5a2f75") + box(-10, -92, 20, 4, "#e2573f"),
];

// One play has four turns. Three balls roll in and stack up, and the fourth knocks the snowman down.
// In each turn the ball rolls first, then new snow covers its path.
const TURN = 8;
const ROLL = 5;
const ROLLED = [24, 18, 14, 28];
const PLAY = TURN * ROLLED.length;
const PLAYS = 6;
const SMASH = PLAY - TURN + ROLL;
const CHUNK = 3;
const percent = (seconds) => `${((seconds / PLAY) * 100).toFixed(2)}%`;

export const ridgeHeight = (phone) => (phone ? 92 : 120);

// `behind` goes under the monitor, so snow that sinks disappears behind it. `lip` hangs over the monitor's top edge.
export function ridge({ width, phone, theme }) {
  const colors = SNOW[theme];
  const y = ridgeHeight(phone);
  const scale = phone ? 0.8 : 1;
  const start = phone ? 20 : 36;
  const yard = width - (phone ? 34 : 60);
  const cells = Math.floor(width / CELL);
  const depth = (i) => Math.max(2, Math.round(3 + 3 * lump(i / 2)) - (i < 2 || i > cells - 3 ? 1 : 0));

  let snow = "";
  let lip = "";
  for (let from = 0; from < cells; from += CHUNK) {
    const to = Math.min(cells, from + CHUNK);
    const passed = ((from * CELL - start) / (yard - start)) * ROLL;
    const moving = (name) => (passed >= 0 && passed <= ROLL ? ` class="${name}" style="animation-delay:${passed.toFixed(2)}s"` : "");
    snow += `<path${moving("swept")} d="${columns(from, to, (i) => `M${i * CELL} ${y - depth(i) * CELL}h${CELL + 1}v${depth(i) * CELL + 4}h-${CELL + 1}z`)}"/>`;
    lip += `<path${moving("dry")} d="${columns(from, to, (i) => (i > 0 && i < cells - 1 ? `M${i * CELL} ${y}h${CELL}v${noise(i) > 0.7 ? 12 : 8}h-${CELL}z` : ""))}"/>`;
  }

  const balls = ROLLED.map((radius, turn) => {
    const delay = ` style="animation-delay:${turn * TURN}s"`;
    return `<g class="ball"${delay}><g class="grow"${delay}>${ball({ y: -Math.floor(radius / CELL) * CELL, radius, colors })}</g></g>`;
  }).join("");
  const parts = snowman(colors);
  const pieces = Array.from({ length: 26 }, (_, i) => {
    const reach = 16 + noise(i) * 46;
    const size = 4 + (i % 2) * 4;
    return box(Math.round(Math.cos(i * 2.4) * reach), Math.round(-44 + Math.sin(i * 2.4) * reach), size, size, i % 9 === 4 ? "#e2573f" : colors.top);
  }).join("");
  const landing = parts.map((_, turn) => {
    const lands = turn * TURN + ROLL;
    const above = `translateY(${turn ? -36 : 0}px)`;
    return `.part${turn}{animation:part${turn} ${PLAY}s linear ${PLAYS}}@keyframes part${turn}{0%,${percent(lands)}{opacity:0;transform:${above}}${percent(lands + 0.02)}{opacity:1;transform:${above}}${percent(lands + 0.35)},${percent(SMASH)}{opacity:1;transform:none}${percent(SMASH + 0.02)},100%{opacity:0}}`;
  }).join("");

  return {
    behind: `<g shape-rendering="crispEdges"><g fill="${colors.top}">${snow}<rect y="${y - CELL}" width="${width}" height="${CELL}"/></g>
<g transform="translate(${yard} ${y - 6}) scale(${scale})">${parts.map((part, turn) => `<g class="part${turn}">${part}</g>`).join("")}<g class="burst">${pieces}</g></g>
<g transform="translate(${start} ${y - 4})">${balls}</g></g>`,
    lip: `<g shape-rendering="crispEdges" fill="${SNOW.dark.shade}">${lip}</g>`,
    css: `.swept{animation:swept ${TURN}s linear ${PLAYS * ROLLED.length}}.dry{animation:dry ${TURN}s steps(1) ${PLAYS * ROLLED.length}}
@keyframes swept{0%{transform:none}.5%{transform:translateY(40px)}45%{transform:translateY(40px);animation-timing-function:steps(8)}85%,100%{transform:none}}
@keyframes dry{0%{opacity:0}60%,100%{opacity:1}}
.ball{opacity:0;animation:ball ${PLAY}s linear ${PLAYS}}.grow{animation:grow ${PLAY}s linear ${PLAYS}}
@keyframes ball{0%{opacity:1;transform:none}${percent(ROLL)}{opacity:1;transform:translateX(${yard - start}px)}${percent(ROLL + 0.01)},100%{opacity:0;transform:translateX(${yard - start}px)}}
@keyframes grow{0%{transform:scale(${0.35 * scale})}${percent(ROLL)},100%{transform:scale(${scale})}}
${landing}
.burst{opacity:0;transform-origin:0 -44px;animation:burst ${PLAY}s linear ${PLAYS}}@keyframes burst{0%,${percent(SMASH)}{opacity:0;transform:scale(.3)}${percent(SMASH + 0.02)}{opacity:1;transform:scale(.3)}${percent(SMASH + 0.7)}{opacity:1;transform:scale(1.25)}${percent(SMASH + 1.4)},100%{opacity:0;transform:translateY(26px) scale(1.5)}}`,
  };
}

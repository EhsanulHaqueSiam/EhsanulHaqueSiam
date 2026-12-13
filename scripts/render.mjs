// Run npm run render to rebuild the README artwork.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "assets/after-hours";
const data = (file) => readFileSync("assets/" + file, "base64");
const pixel = data("fonts/pixelify-sans-latin-700-normal.woff2");
const artwork = (name) => "data:image/webp;base64," + data("art/" + name + ".webp");

function svg(file, width, height, label, body) {
  writeFileSync(`${dir}/${file}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${label}</title>
<style>@font-face{font-family:Pixel;src:url(data:font/woff2;base64,${pixel}) format("woff2")}text{font-family:Pixel,monospace}</style>
${body}
</svg>\n`);
}

mkdirSync(dir, { recursive: true });
svg("desk", 1254, 416, "Siam. After hours.", `<image width="1254" height="416" xlink:href="${artwork("after-hours")}"/>
<text x="60" y="247" font-size="150" fill="#fff0dc">Siam<tspan fill="#85fada">_</tspan></text>`);

const projects = [
  ["polashi", "Polashi", "A bluffing game for", "language models."],
  ["scholarhub", "ScholarHub", "Search 12,000+", "scholarships."],
  ["flowcv-mcp", "FlowCV MCP", "50 tools for resumes", "and job applications."],
];

for (const [theme, mint, gold, text] of [
  ["dark", "#85fada", "#ffdc9c", "#c9d1d9"],
  ["light", "#08665e", "#844508", "#363e49"],
]) {
  for (const [id, label, width] of [
    ["projects", "Projects", 154],
    ["merged", "Merged pull requests", 376],
    ["research", "Research", 162],
  ]) {
    svg(`${id}-${theme}`, width, 44, label, `<text x="0" y="33" fill="${mint}" font-size="31">${label}</text>`);
  }

  // A project is one link. Its picture switches between a shelf and a compact row.
  for (const [id, title, line1, line2] of projects) {
    for (const row of [false, true]) {
      const size = row ? 76 : 104;
      const x = row ? 90 : 0;
      const y = row ? 26 : 134;
      const width = row ? 362 : 236;
      const arrow = x + title.length * 11 + 19;
      svg(`${id}-${row ? "row" : "shelf"}-${theme}`, width, row ? 90 : 192, title, `
<image x="0" y="4" width="${size}" height="${size}" xlink:href="${artwork(id)}"/>
<text x="${x}" y="${y}" font-size="21" fill="${gold}">${title}</text>
<path d="M${arrow} ${y - 1}l11-11m-10 0h10v10" fill="none" stroke="${mint}" stroke-width="2"/>
<text x="${x}" y="${y + 25}" style="font:16px -apple-system,BlinkMacSystemFont,Arial,sans-serif" fill="${text}">${line1}<tspan x="${x}" dy="21">${line2}</tspan></text>`);
    }
  }
}
console.log("Rendered the desk, section titles and 3 projects for both themes.");

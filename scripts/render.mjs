// Run npm run render to rebuild the README's section titles. The Worker in worker/ draws everything else.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "assets/titles";
const font = readFileSync("assets/fonts/jersey-10-latin-400-normal.woff2", "base64");

mkdirSync(dir, { recursive: true });
for (const [theme, color] of [["dark", "#85fada"], ["light", "#08665e"]]) {
  for (const [file, title, width] of [
    ["disks", "Pick a disk", 170],
    ["shelf", "A year on the shelf", 290],
    ["merged", "Merged pull requests", 320],
    ["research", "Research", 150],
  ]) {
    writeFileSync(`${dir}/${file}-${theme}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="44" viewBox="0 0 ${width} 44" role="img"><title>${title}</title><style>@font-face{font-family:Pixel;src:url(data:font/woff2;base64,${font}) format("woff2")}</style><text y="33" font-family="Pixel,monospace" font-size="42" fill="${color}">${title}</text></svg>\n`);
  }
}

import { DurableObject } from "cloudflare:workers";
import wordFont from "../../assets/fonts/pixelify-sans-latin-700-normal.woff2";
import pixelFont from "../../assets/fonts/jersey-10-latin-400-normal.woff2";
import monoFont from "../../assets/fonts/jetbrains-mono-latin-500-normal.woff2";
import roomArt from "../../assets/art/after-hours.webp";
import { PROFILE, PROJECTS, UPSTREAMS } from "./content.js";
import { desk, dhakaTime, disk, door, merged, room, shelf } from "./draw.js";
import { fetchProfile } from "./github.js";
import playPage from "./play.html";

const base64 = (buffer) => new Uint8Array(buffer).toBase64();
const assets = { word: base64(wordFont), pixel: base64(pixelFont), mono: base64(monoFont), room: base64(roomArt) };
const play = playPage.replace("%WORD%", assets.word).replace("%PIXEL%", assets.pixel);

// Keeps the last good answer from GitHub.
export class Room extends DurableObject {
  async read() {
    return (await this.ctx.storage.get("data")) ?? this.refresh();
  }

  async refresh() {
    const data = await fetchProfile(this.env.GITHUB_TOKEN);
    await this.ctx.storage.put("data", data);
    return data;
  }
}

const PICTURES = {
  room,
  door,
  desk,
  shelf,
  ...Object.fromEntries(PROJECTS.map(({ slug }) => [`disk/${slug}`, (view) => disk({ ...view, slug })])),
  ...Object.fromEntries(UPSTREAMS.map(({ slug }) => [`merged/${slug}`, (view) => merged({ ...view, slug })])),
};

// GitHub's image proxy keeps a copy unless every one of these is set.
const FRESH = { "cache-control": "no-cache, no-store, must-revalidate, max-age=0", "x-content-type-options": "nosniff" };

function playRoom(data) {
  const now = Date.now();
  const { winter } = dhakaTime(now);
  const page = play
    .replace("%SEASON%", winter ? "winter" : "")
    .replace("%TITLE%", winter ? "Snow day?" : "Come in.")
    .replace("%HINT%", winter ? "Drag the snow. Throw it. Tap the cat, the lamp and the plant." : "Tap the cat, the lamp and the plant.")
    .replace("%ROOM%", () => room({ data, now, play: true, assets }));
  return new Response(page, { headers: { ...FRESH, "content-type": "text/html; charset=utf-8" } });
}

export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const { pathname, searchParams } = new URL(request.url);
    const path = pathname.slice(1);
    const shared = env.ROOM.getByName("siam");

    if (path === "play") return playRoom(await shared.read());
    if (path === "robots.txt") return new Response("User-agent: *\nDisallow: /\n");
    if (!path.endsWith(".svg")) return Response.redirect(PROFILE, 302);

    const name = path.replace(/\.svg$/, "");
    if (!Object.hasOwn(PICTURES, name)) return new Response("Not found", { status: 404 });
    const picture = PICTURES[name]({
      data: await shared.read(),
      assets,
      now: Date.now(),
      phone: searchParams.has("phone"),
      small: searchParams.has("small"),
      size: ["phone", "mid"].find((size) => searchParams.has(size)) ?? "wide",
      theme: searchParams.has("light") ? "light" : "dark",
    });
    return new Response(picture, { headers: { ...FRESH, "content-type": "image/svg+xml; charset=utf-8" } });
  },

  async scheduled(_controller, env) {
    await env.ROOM.getByName("siam").refresh();
  },
};

import { DurableObject } from "cloudflare:workers";
import wordFont from "../../assets/fonts/pixelify-sans-latin-700-normal.woff2";
import pixelFont from "../../assets/fonts/jersey-10-latin-400-normal.woff2";
import monoFont from "../../assets/fonts/jetbrains-mono-latin-500-normal.woff2";
import roomArt from "../../assets/art/after-hours.webp";
import { PROFILE, PROJECTS, UPSTREAMS } from "./content.js";
import { BUTTON_NAMES, button, disk, merged, room, screen, shelf, snowPatch, snowRoomLink } from "./draw.js";
import { fetchProfile } from "./github.js";
import playPage from "./play.html";
import { FRESH_SNOW, PATCHES, poke } from "./snow.js";

const base64 = (buffer) => new Uint8Array(buffer).toBase64();
const assets = { word: base64(wordFont), pixel: base64(pixelFont), mono: base64(monoFont), room: base64(roomArt) };
const play = playPage.replace("%WORD%", assets.word).replace("%PIXEL%", assets.pixel);

const NEW_ROOM = { lampOn: true, pets: 0, pettedAt: 0, wateredAt: 0, disk: PROJECTS[0].slug, snow: FRESH_SNOW };
const CLICKS = {
  pet: (state, now) => ({ pets: state.pets + 1, pettedAt: now }),
  lamp: (state) => ({ lampOn: !state.lampOn }),
  water: (_, now) => ({ wateredAt: now }),
};
const isProject = (slug) => PROJECTS.some((project) => project.slug === slug);
const patches = Array.from({ length: PATCHES }, (_, patch) => patch);

// One shared room, so the next page load anywhere sees the last click.
export class Room extends DurableObject {
  async read() {
    const [state, data] = await Promise.all([this.ctx.storage.get("state"), this.ctx.storage.get("data")]);
    return { state: { ...NEW_ROOM, ...state }, data: data ?? (await this.refresh()) };
  }

  async click(name) {
    const { state } = await this.read();
    await this.ctx.storage.put("state", { ...state, ...CLICKS[name](state, Date.now()) });
  }

  async load(slug) {
    const { state } = await this.read();
    await this.ctx.storage.put("state", { ...state, disk: slug });
  }

  async poke(patch) {
    const { state } = await this.read();
    await this.ctx.storage.put("state", { ...state, snow: poke(state.snow, patch, Date.now()) });
  }

  async refresh() {
    const data = await fetchProfile(this.env.GITHUB_TOKEN);
    await this.ctx.storage.put("data", data);
    return data;
  }
}

const PICTURES = {
  room,
  screen,
  shelf,
  "snow/room": snowRoomLink,
  ...Object.fromEntries(patches.map((patch) => [`snow/${patch}`, (view) => snowPatch({ ...view, patch })])),
  ...Object.fromEntries(BUTTON_NAMES.map((name) => [`button/${name}`, (view) => button({ ...view, name })])),
  ...Object.fromEntries(PROJECTS.map(({ slug }) => [`disk/${slug}`, (view) => disk({ ...view, slug })])),
  ...Object.fromEntries(UPSTREAMS.map(({ slug }) => [`merged/${slug}`, (view) => merged({ ...view, slug })])),
};

const redirect = (location) => new Response(null, { status: 302, headers: { location, "cache-control": "no-store" } });

// Crawlers and link previews also open links. Only a person's click counts.
const isPerson = (request) => request.headers.get("sec-fetch-mode") === "navigate" && !request.headers.has("sec-purpose");

export default {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    const { pathname, searchParams } = new URL(request.url);
    const path = pathname.slice(1);
    const shared = env.ROOM.getByName("room");

    if (path === "robots.txt") return new Response("User-agent: *\nDisallow: /\n");
    if (path === "") return redirect(PROFILE);

    if (Object.hasOwn(CLICKS, path)) {
      if (isPerson(request)) await shared.click(path);
      return redirect(PROFILE);
    }
    if (path.startsWith("load/")) {
      const slug = path.slice("load/".length);
      if (!isProject(slug)) return new Response("Not found", { status: 404 });
      if (isPerson(request)) await shared.load(slug);
      return redirect(`${PROFILE}#pick-a-disk`);
    }
    if (path.startsWith("poke/")) {
      const patch = patches.find((number) => path === `poke/${number}`);
      if (patch === undefined) return new Response("Not found", { status: 404 });
      if (isPerson(request)) await shared.poke(patch);
      return redirect(`${PROFILE}#pick-a-disk`);
    }
    if (path === "play") return new Response(play, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" } });
    if (path === "open") {
      const { state } = await shared.read();
      const project = PROJECTS.find(({ slug }) => slug === state.disk);
      return redirect(project.url ?? `${PROFILE}/${project.repo}`);
    }

    const name = path.replace(/\.svg$/, "");
    if (!path.endsWith(".svg") || !Object.hasOwn(PICTURES, name)) return new Response("Not found", { status: 404 });
    const { state, data } = await shared.read();
    const picture = PICTURES[name]({
      state,
      data,
      assets,
      now: Date.now(),
      phone: searchParams.has("phone"),
      small: searchParams.has("small"),
      size: ["phone", "mid"].find((size) => searchParams.has(size)) ?? "wide",
      theme: searchParams.has("light") ? "light" : "dark",
    });
    return new Response(picture, {
      headers: {
        "content-type": "image/svg+xml; charset=utf-8",
        // GitHub's image proxy keeps a copy unless every one of these is set.
        "cache-control": "no-cache, no-store, must-revalidate, max-age=0",
        "x-content-type-options": "nosniff",
      },
    });
  },

  async scheduled(_controller, env) {
    await env.ROOM.getByName("room").refresh();
  },
};

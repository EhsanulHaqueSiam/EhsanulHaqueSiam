import assert from "node:assert/strict";
import { test } from "node:test";
import { PROJECTS, UPSTREAMS } from "../src/content.js";
import { BUTTON_NAMES, button, dhakaTime, disk, merged, quietStretch, room, screen, shelf, snowPatch, snowRoomLink } from "../src/draw.js";
import { plainTitle, shape, streak } from "../src/github.js";
import { FRESH_SNOW, PATCHES, poke } from "../src/snow.js";

const NOW = Date.parse("2026-12-23T11:04:00Z");
const SUMMER = Date.parse("2026-07-01T11:04:00Z");
const HOUR = 3_600_000;
const assets = { word: "", pixel: "", mono: "", room: "" };
const state = { lampOn: true, pets: 0, pettedAt: 0, wateredAt: 0, disk: "tastebase", snow: FRESH_SNOW };

function response({ t3Titles = ["fix(web): tabs <b> & \"quotes\" close"] } = {}) {
  const weeks = Array.from({ length: 53 }, (_, w) => ({
    contributionDays: Array.from({ length: 7 }, (_, d) => ({
      date: new Date(Date.UTC(2025, 11, 21 + w * 7 + d)).toISOString().slice(0, 10),
      contributionCount: w > 18 && w < 23 ? 0 : w,
    })),
  }));
  const data = { user: { contributionsCollection: { contributionCalendar: { totalContributions: 10424, weeks } } } };
  for (const { slug } of PROJECTS) data[`p_${slug.replaceAll("-", "_")}`] = { stargazerCount: 2, pushedAt: "2026-12-23T01:00:00Z", primaryLanguage: { name: "TypeScript" } };
  for (const { slug } of UPSTREAMS) {
    const key = slug.replaceAll("-", "_");
    data[`u_${key}`] = { stargazerCount: 109296 };
    data[`m_${key}`] = { nodes: slug === "t3code" ? t3Titles.map((title, i) => ({ number: 90000 + i, title, mergedAt: `2026-12-${10 + i}T00:00:00Z` })) : [] };
  }
  return { data };
}

test("a streak survives a day that has not started yet, and stops at a gap", () => {
  assert.equal(streak([1, 0, 2, 3, 4]), 3);
  assert.equal(streak([1, 0, 2, 3, 0]), 2);
  assert.equal(streak([0, 0]), 0);
  assert.equal(streak([5, 5]), 2);
});

test("a new merge appears by itself, newest first, without its commit prefix", () => {
  const { prs } = shape(response({ t3Titles: ["fix(web): older one", "feat!: newer one"] })).merged.t3code;
  assert.deepEqual(prs.map((pr) => pr.text), ["Newer one", "Older one"]);
  assert.equal(plainTitle("Linux: tabs stay awake"), "Linux: tabs stay awake");
});

test("a co-authored pull request is listed even though the search cannot find it", () => {
  assert.deepEqual(shape(response()).merged["better-auth"].prs.map((pr) => pr.number), [12733]);
});

test("bad answers from GitHub are rejected, so the last good numbers stay", () => {
  assert.throws(() => shape({ errors: [{ message: "rate limited" }] }), /rate limited/);
  assert.throws(() => shape(response({ t3Titles: [] })), /no merged T3 Code/);
});

test("the window follows Dhaka time", () => {
  assert.deepEqual(dhakaTime(NOW), { clock: "17:04", sky: "dusk", winter: true });
  assert.equal(dhakaTime(Date.parse("2026-12-23T18:30:00Z")).sky, "night");
  assert.equal(dhakaTime(Date.parse("2026-12-23T00:00:00Z")).sky, "morning");
  assert.equal(dhakaTime(Date.parse("2026-12-23T05:00:00Z")).sky, "noon");
});

test("clicks change the room, and wear off", () => {
  const data = shape(response());
  const draw = (change, now = NOW) => room({ data, state: { ...state, ...change }, now, assets });
  assert.match(draw({}), /lamp is on and the cat is asleep/);
  assert.match(draw({ lampOn: false }), /lamp is off/);
  assert.match(draw({ pettedAt: NOW - 5_000 }), /class="hearts"/);
  assert.match(draw({ pettedAt: NOW - 5 * 60_000 }), /cat is awake/);
  assert.match(draw({ pettedAt: NOW - 11 * 60_000 }), /cat is asleep/);
  const plant = (wateredAt) => button({ name: "plant", state: { ...state, wateredAt }, now: NOW, assets });
  assert.match(plant(0), /thirsty/);
  assert.match(plant(NOW - 1_000), /just watered/);
  assert.match(plant(NOW - 13 * 3_600_000), /thirsty/);
});

test("snow is scooped into a ball that grows as it rolls through fresh snow", () => {
  let snow = poke(FRESH_SNOW, 0, NOW);
  assert.deepEqual(snow.balls, [1, 0, 0, 0, 0, 0]);
  snow = poke(snow, 0, NOW);
  assert.deepEqual(snow.balls, [0, 2, 0, 0, 0, 0]);
  snow = poke(poke(snow, 1, NOW), 2, NOW);
  assert.deepEqual(snow.balls, [0, 0, 0, 4, 0, 0]);
});

test("a ball gains nothing on a cleared patch until snow has fallen again", () => {
  const cleared = { ...FRESH_SNOW, balls: [1, 0, 0, 0, 0, 0], clearedAt: [NOW, NOW, 0, 0, 0, 0] };
  assert.equal(poke(cleared, 0, NOW + 60_000).balls[1], 1);
  assert.equal(poke(cleared, 0, NOW + 2 * HOUR).balls[1], 2);
});

test("two balls that meet become one", () => {
  const { balls } = poke({ ...FRESH_SNOW, balls: [2, 1, 0, 0, 0, 0], clearedAt: [NOW, NOW, 0, 0, 0, 0] }, 0, NOW);
  assert.deepEqual(balls, [0, 3, 0, 0, 0, 0]);
});

test("three balls make a snowman, and clicking a finished one knocks it down", () => {
  let snow = { ...FRESH_SNOW, balls: [0, 0, 0, 0, 2, 0] };
  snow = poke(snow, 4, NOW);
  assert.deepEqual([snow.parts, snow.snowmen, snow.balls[4]], [1, 0, 0]);
  snow = poke(poke(snow, 5, NOW), 5, NOW);
  assert.deepEqual([snow.parts, snow.snowmen], [3, 1]);
  assert.deepEqual([poke(snow, 5, NOW).parts, poke(snow, 5, NOW).snowmen], [0, 1]);
});

test("snow is only there from December to February", () => {
  const data = shape(response());
  const pictures = (now) => [room({ data, state, now, assets }), screen({ data, state, now, assets }), shelf({ data, now, theme: "dark", assets }), disk({ slug: "polashi", state, now, assets }), button({ name: "lamp", state, now, assets })].join("");
  assert.match(pictures(NOW), /#eef4fc/);
  assert.doesNotMatch(pictures(SUMMER), /#eef4fc|class="fall"/);
  assert.match(snowPatch({ patch: 0, state, now: SUMMER, theme: "dark", assets }), /height="1"/);
  assert.match(snowRoomLink({ now: SUMMER, assets }), /height="1"/);
  assert.equal(dhakaTime(Date.parse("2027-02-28T17:59:00Z")).winter, true);
  assert.equal(dhakaTime(Date.parse("2027-02-28T18:00:00Z")).winter, false);
});

test("the plant only stands where there is room", () => {
  const weeks = (counts) => counts.map((count) => ({ count }));
  assert.deepEqual(quietStretch(weeks([9, 0, 0, 3, 9, 0])), { start: 1, length: 3 });
  assert.equal(quietStretch(weeks([9, 0, 9])), undefined);
});

test("every picture is well-formed text with no missing values", () => {
  const data = shape(response());
  const pictures = [];
  for (const now of [NOW, SUMMER]) for (const phone of [false, true]) {
    pictures.push(room({ data, state, now, phone, assets }), snowRoomLink({ now, phone, assets }));
    for (const name of BUTTON_NAMES) pictures.push(button({ name, state, now, phone, assets }));
    for (const { slug } of PROJECTS) pictures.push(screen({ data, state: { ...state, disk: slug }, now, phone, assets }), disk({ slug, state, now, small: phone, assets }));
    for (const theme of ["dark", "light"]) {
      pictures.push(shelf({ data, now, phone, theme, assets }));
      let snow = FRESH_SNOW;
      for (const click of [0, 0, 1, 2, 5, 5, 5, 3]) {
        snow = poke(snow, click, now);
        for (let patch = 0; patch < PATCHES; patch++) pictures.push(snowPatch({ patch, state: { ...state, snow }, now, phone, theme, assets }));
      }
    }
  }
  for (const { slug } of UPSTREAMS) {
    for (const size of ["phone", "mid", "wide"]) pictures.push(merged({ slug, data, size, theme: "light" }));
  }
  for (const picture of pictures) {
    assert.doesNotMatch(picture, /undefined|NaN|\[object/);
    assert.doesNotMatch(picture, /<b>/, "a pull request title must be escaped");
  }
});

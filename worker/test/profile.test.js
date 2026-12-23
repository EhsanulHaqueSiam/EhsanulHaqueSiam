import assert from "node:assert/strict";
import { test } from "node:test";
import { PROJECTS, UPSTREAMS } from "../src/content.js";
import { desk, dhakaTime, disk, door, merged, quietStretch, room, shelf } from "../src/draw.js";
import { plainTitle, shape, streak } from "../src/github.js";

const NOW = Date.parse("2026-12-23T11:04:00Z");
const SUMMER = Date.parse("2026-07-01T11:04:00Z");
const assets = { word: "", pixel: "", mono: "", room: "" };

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
  assert.deepEqual(dhakaTime(NOW), { clock: "17:04", sky: "dusk", lampOn: true, winter: true });
  assert.equal(dhakaTime(Date.parse("2026-12-23T18:30:00Z")).sky, "night");
  assert.equal(dhakaTime(Date.parse("2026-12-23T00:00:00Z")).sky, "morning");
  assert.equal(dhakaTime(Date.parse("2026-12-23T05:00:00Z")).sky, "noon");
});

test("the lamp is off only before dawn", () => {
  const lampAt = (utc) => dhakaTime(Date.parse(`2026-12-23T${utc}:00Z`)).lampOn;
  assert.deepEqual([lampAt("19:59"), lampAt("20:00"), lampAt("22:59"), lampAt("23:00")], [true, false, false, true]);
});

test("the monitor shows every project, one after another", () => {
  const picture = desk({ data: shape(response()), now: NOW, theme: "dark", assets });
  for (const { name } of PROJECTS) assert.ok(picture.includes(`>${name}</text>`), name);
  assert.equal(picture.match(/class="show first"/g).length, 2);
});

test("the room page gets every state and a spot for each thing to touch", () => {
  const picture = room({ data: shape(response()), now: NOW, play: true, assets });
  for (const part of ['class="lit"', 'class="unlit"', 'class="awake"', 'class="hearts"', 'class="drops"', 'data-spot="cat"', 'data-spot="lamp"', 'data-spot="plant"']) assert.ok(picture.includes(part), part);
});

test("snow is only there from December to February", () => {
  const data = shape(response());
  const pictures = (now) => [room({ data, now, assets }), desk({ data, now, theme: "dark", assets }), shelf({ data, now, theme: "dark", assets }), disk({ slug: "polashi", now, assets }), door({ now, assets })].join("");
  assert.match(pictures(NOW), /#eef4fc/);
  assert.doesNotMatch(pictures(SUMMER), /#eef4fc|class="fall"/);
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
    pictures.push(room({ data, now, phone, assets }), door({ now, phone, assets }));
    for (const { slug } of PROJECTS) pictures.push(disk({ slug, now, small: phone, assets }));
    for (const theme of ["dark", "light"]) pictures.push(shelf({ data, now, phone, theme, assets }), desk({ data, now, phone, theme, assets }));
  }
  for (const { slug } of UPSTREAMS) {
    for (const size of ["phone", "mid", "wide"]) pictures.push(merged({ slug, data, size, theme: "light" }));
  }
  for (const picture of pictures) {
    assert.doesNotMatch(picture, /undefined|NaN|\[object/);
    assert.doesNotMatch(picture, /<b>/, "a pull request title must be escaped");
  }
});

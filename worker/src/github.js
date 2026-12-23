import { LOGIN, PROJECTS, UPSTREAMS } from "./content.js";

const alias = (slug) => slug.replaceAll("-", "_");
const [t3code] = UPSTREAMS;

export const QUERY = `query {
  user(login: "${LOGIN}") {
    contributionsCollection {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
  }
  ${PROJECTS.map((p) => `p_${alias(p.slug)}: repository(owner: "${LOGIN}", name: "${p.repo}") { stargazerCount pushedAt primaryLanguage { name } }`).join("\n  ")}
  ${UPSTREAMS.map((u) => {
    const [owner, name] = u.repo.split("/");
    return `u_${alias(u.slug)}: repository(owner: "${owner}", name: "${name}") { stargazerCount }
  m_${alias(u.slug)}: search(type: ISSUE, first: 20, query: "repo:${u.repo} is:pr is:merged author:${LOGIN}") { nodes { ... on PullRequest { number title mergedAt } } }`;
  }).join("\n  ")}
}`;

export function shape(response) {
  const { data, errors } = response;
  if (errors?.length || !data) throw new Error(`GitHub GraphQL: ${errors?.[0]?.message ?? "no data"}`);

  const calendar = data.user.contributionsCollection.contributionCalendar;
  const days = calendar.weeks.flatMap((week) => week.contributionDays.map((day) => day.contributionCount));
  if (days.length < 300) throw new Error(`GitHub returned only ${days.length} contribution days`);
  if (!data[`m_${alias(t3code.slug)}`].nodes.length) throw new Error("GitHub returned no merged T3 Code pull requests");

  return {
    total: calendar.totalContributions,
    today: days.at(-1),
    streak: streak(days),
    weeks: calendar.weeks.map((week) => ({
      start: week.contributionDays[0].date,
      count: week.contributionDays.reduce((sum, day) => sum + day.contributionCount, 0),
    })),
    projects: Object.fromEntries(PROJECTS.map((project) => {
      const repo = data[`p_${alias(project.slug)}`];
      return [project.slug, { stars: repo.stargazerCount, pushedAt: repo.pushedAt, language: repo.primaryLanguage?.name }];
    })),
    merged: Object.fromEntries(UPSTREAMS.map((upstream) => [upstream.slug, {
      stars: data[`u_${alias(upstream.slug)}`].stargazerCount,
      prs: pullRequests(upstream, data[`m_${alias(upstream.slug)}`].nodes),
    }])),
  };
}

// Today has not ended, so an empty today does not break the streak.
export function streak(days) {
  let end = days.length;
  if (days[end - 1] === 0) end--;
  let start = end;
  while (start > 0 && days[start - 1] > 0) start--;
  return end - start;
}

function pullRequests({ notes, coauthored = [] }, nodes) {
  const own = nodes
    .toSorted((a, b) => b.mergedAt.localeCompare(a.mergedAt))
    .map(({ number, title }) => ({ number, text: notes[number] ?? plainTitle(title) }));
  return [...own, ...coauthored.map((number) => ({ number, text: notes[number] }))];
}

// "fix(mobile): the keyboard opens" -> "The keyboard opens"
export function plainTitle(title) {
  const text = title.replace(/^[a-z]+(\([^)]*\))?!?:\s*/, "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export async function fetchProfile(token) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "github-profile-worker" },
    body: JSON.stringify({ query: QUERY }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return shape(await response.json());
}

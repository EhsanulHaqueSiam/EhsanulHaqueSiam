import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const query = `query {
  t3:repository(owner:"pingdotgg",name:"t3code"){stargazerCount}
  auth:repository(owner:"better-auth",name:"better-auth"){stargazerCount}
  ardia:repository(owner:"ardia-browser",name:"ardia"){stargazerCount}
  nuvio:repository(owner:"NuvioMedia",name:"NuvioDesktop"){stargazerCount}
  merged:search(type:ISSUE,query:"repo:pingdotgg/t3code is:pr is:merged author:EhsanulHaqueSiam"){issueCount}
}`;
const response = execFileSync("gh", ["api", "graphql", "-f", "query=" + query], {
  encoding: "utf8",
  timeout: 30000,
});
const { data: counts } = JSON.parse(response);
if (counts.merged.issueCount < 1) throw new Error("GitHub did not return the featured T3 Code PR");

const format = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

let readme = readFileSync("README.md", "utf8");
for (const [key, count] of Object.entries({
  t3: counts.t3.stargazerCount,
  auth: counts.auth.stargazerCount,
  ardia: counts.ardia.stargazerCount,
  nuvio: counts.nuvio.stargazerCount,
  merged: counts.merged.issueCount,
})) {
  const marker = new RegExp(`<!--${key}-->[0-9.]+[kmb]?<!--/${key}-->`);
  if (!Number.isSafeInteger(count) || !marker.test(readme)) throw new Error(`Missing count or README field: ${key}`);
  const value = key === "merged" ? count : format.format(count).toLowerCase();
  readme = readme.replace(marker, `<!--${key}-->${value}<!--/${key}-->`);
}
writeFileSync("README.md", readme);
console.log("Refreshed 4 upstream star counts and the T3 Code merge count.");

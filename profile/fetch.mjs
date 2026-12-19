// Reads public GitHub data for the profile owner via the GraphQL API.
// Usage: GITHUB_TOKEN=... node profile/fetch.mjs   ->  profile/data/github.json
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// PROFILE_TOKEN: a personal access token (read:user) so private contributions match github.com. Falls back to the Actions token.
const token = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set: skipping fetch. Cards will use sample data.');
  process.exit(0);
}

const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const login = config.username;

async function gql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards'
    },
    body: JSON.stringify({ query, variables })
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const body = await res.json();
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
  return body.data;
}

// 1. Overview, calendar (last year), totals.
const overview = await gql(
  `query($login:String!){
    user(login:$login){
      createdAt
      followers{ totalCount }
      pullRequests{ totalCount }
      issues{ totalCount }
      repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC){ totalCount }
      contributionsCollection{
        contributionCalendar{
          totalContributions
          weeks{ contributionDays{ date contributionCount contributionLevel weekday } }
        }
      }
    }
  }`,
  { login }
);
const user = overview.user;

// 2. Lifetime commits: contributionsCollection is capped at one year per query.
const created = new Date(user.createdAt);
const now = new Date();
const ranges = [];
for (let y = created.getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
  const from = new Date(Math.max(Date.UTC(y, 0, 1), created.getTime()));
  const to = new Date(Math.min(Date.UTC(y, 11, 31, 23, 59, 59), now.getTime()));
  ranges.push({ from: from.toISOString(), to: to.toISOString() });
}
const commitQuery =
  'query($login:String!){ user(login:$login){ ' +
  ranges
    .map(
      (r, i) =>
        `y${i}: contributionsCollection(from:"${r.from}", to:"${r.to}"){ totalCommitContributions restrictedContributionsCount }`
    )
    .join(' ') +
  ' } }';
const commitData = (await gql(commitQuery, { login })).user;
const commits = ranges.reduce((sum, _, i) => sum + commitData[`y${i}`].totalCommitContributions + commitData[`y${i}`].restrictedContributionsCount, 0);

// 3. Owned public repos: stars and language sizes (paginated).
let stars = 0;
const langs = new Map();
let cursor = null;
for (;;) {
  const page = await gql(
    `query($login:String!, $cursor:String){
      user(login:$login){
        repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100, after:$cursor){
          pageInfo{ hasNextPage endCursor }
          nodes{
            stargazerCount
            languages(first:20, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name color } } }
          }
        }
      }
    }`,
    { login, cursor }
  );
  const repos = page.user.repositories;
  for (const repo of repos.nodes) {
    stars += repo.stargazerCount;
    for (const edge of repo.languages.edges) {
      const cur = langs.get(edge.node.name) ?? { name: edge.node.name, color: edge.node.color, size: 0 };
      cur.size += edge.size;
      langs.set(edge.node.name, cur);
    }
  }
  if (!repos.pageInfo.hasNextPage) break;
  cursor = repos.pageInfo.endCursor;
}

const calendar = user.contributionsCollection.contributionCalendar;
const out = {
  sample: false,
  login,
  fetchedAt: new Date().toISOString(),
  totals: {
    commits,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount
  },
  languages: [...langs.values()].sort((a, b) => b.size - a.size),
  calendar: {
    total: calendar.totalContributions,
    weeks: calendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        level: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'].indexOf(
          d.contributionLevel
        ),
        weekday: d.weekday
      }))
    )
  }
};

// 4. Per-project language breakdown (public REST endpoint) for the projects card.
out.projectLanguages = {};
for (const proj of config.projects) {
  const m = /github\.com\/([^/]+)\/([^/]+)/.exec(proj.url);
  if (!m) continue;
  const res = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}/languages`, {
    headers: { Authorization: `bearer ${token}`, 'User-Agent': 'profile-cards' }
  });
  if (!res.ok) continue;
  const bytes = await res.json();
  out.projectLanguages[proj.name] = Object.entries(bytes).map(([name, size]) => ({ name, size }));
}

const file = join(here, 'data', 'github.json');
await mkdir(dirname(file), { recursive: true });
await writeFile(file, JSON.stringify(out, null, 2));
console.log(`Saved ${file}: ${commits} commits, ${out.totals.pullRequests} PRs, ${stars} stars.`);

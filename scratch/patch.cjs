const fs = require('fs');
let p = 'profile/fetch.mjs', t = fs.readFileSync(p, 'utf8');
const add = `// 4. Per-project language breakdown (public REST endpoint) for the projects card.
out.projectLanguages = {};
for (const proj of config.projects) {
  const m = /github\\.com\\/([^/]+)\\/([^/]+)/.exec(proj.url);
  if (!m) continue;
  const res = await fetch(\`https://api.github.com/repos/\${m[1]}/\${m[2]}/languages\`, {
    headers: { Authorization: \`bearer \${token}\`, 'User-Agent': 'profile-cards' }
  });
  if (!res.ok) continue;
  const bytes = await res.json();
  out.projectLanguages[proj.name] = Object.entries(bytes).map(([name, size]) => ({ name, size }));
}

`;
t = t.replace("const file = join(here, 'data', 'github.json');", () => add + "const file = join(here, 'data', 'github.json');");
fs.writeFileSync(p, t);
const f = 'profile/data/github.json', d = JSON.parse(fs.readFileSync(f, 'utf8'));
d.projectLanguages = {
  'DataLens-See-Explore-Understand': [{ name: 'JavaScript', size: 1829225 }, { name: 'CSS', size: 21965 }, { name: 'TypeScript', size: 5497 }, { name: 'HTML', size: 1041 }],
  'AI-Interviewer-Major-Project': [{ name: 'JavaScript', size: 233911 }, { name: 'Python', size: 149263 }, { name: 'PLpgSQL', size: 3579 }, { name: 'CSS', size: 662 }, { name: 'Dockerfile', size: 652 }, { name: 'HTML', size: 483 }]
};
fs.writeFileSync(f, JSON.stringify(d, null, 2));

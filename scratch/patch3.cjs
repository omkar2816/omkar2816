const fs = require('fs');
const rw = (p, fn) => fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));

// 1. commits: include private (restricted) commits so the total matches github.com
rw('profile/fetch.mjs', (t) => t.replace('sum + commitData[`y${i}`].totalCommitContributions,', 'sum + commitData[`y${i}`].totalCommitContributions + commitData[`y${i}`].restrictedContributionsCount,'));

// 2. languages card redesign
rw('profile/lib/cards-data.mjs', (t) => {
  const s = t.indexOf('// ---------------------------------------------------------------- languages');
  const e = t.indexOf('// ---------------------------------------------------------------- streak');
  const neu = `// ---------------------------------------------------------------- languages
export async function languages({ data }, theme) {
  const c = new Card({ w: 630, h: 404, theme, T: 11, label: 'Most used languages: ' + allocateLanguages(data.languages).map((p) => \`\${p.name} \${p.cells}%\`).join(', ') });
  c.title('~/languages', { sample: data.sample });
  const parts = allocateLanguages(data.languages);
  const groupCls = ['l4', 'l3', 'l2', 'l1', 'l0'];
  const x0 = 40, W = 550;
  // Stacked overview bar.
  c.add(\`<rect class="l0" x="\${x0}" y="84" width="\${W}" height="22" rx="7"/>\`);
  let cx = x0;
  parts.forEach((p, gi) => {
    const cls = p.other ? 'l0' : groupCls[gi];
    const w = (p.cells / 100) * W;
    if (w <= 0) return;
    c.add(\`<g class="\${c.a('pop', 0.2 + gi * 0.12)}"><rect class="\${cls}" x="\${r1(cx)}" y="84" width="\${r1(Math.max(2, w - 3))}" height="22" rx="7"/></g>\`);
    cx += w;
  });
  // One row per language: dot, name, percent, thin track.
  parts.forEach((p, i) => {
    const y = 156 + i * 46, cls = p.other ? 'l0 bd' : groupCls[i], d = 0.5 + i * 0.12;
    c.add(c.square(x0, y - 12, 12, cls, { rx: 3.5, delay: d }));
    c.text(x0 + 26, y, p.name, { size: 17, weight: 700, delay: d + 0.05, kind: 'slide' });
    c.text(x0 + W, y, \`\${p.cells}%\`, { size: 17, weight: 700, cls: 'mu', anchor: 'end', delay: d + 0.1, kind: 'slide' });
    c.add(\`<rect class="l0" x="\${x0}" y="\${y + 12}" width="\${W}" height="6" rx="3"/>\`);
    if (p.cells > 0) c.add(\`<g class="\${c.a('pop', d + 0.15)}"><rect class="\${p.other ? 'l1' : cls}" x="\${x0}" y="\${y + 12}" width="\${r1(Math.max(5, (p.cells / 100) * W))}" height="6" rx="3"/></g>\`);
  });
  return c.toString();
}

`;
  return t.slice(0, s) + neu + t.slice(e);
});

// 3. explore: full-width slim card in the same style as the others
rw('profile/lib/cards-static.mjs', (t) => {
  const s = t.indexOf('// ---------------------------------------------------------------- explore button');
  const neu = `// ---------------------------------------------------------------- explore (slim full-width row)
export async function explore({ config }, theme) {
  const label = 'Explore other repos';
  const c = new Card({ w: 1280, h: 76, theme, T: 10, label: \`\${label} on GitHub (@\${config.username})\` });
  [2, 3, 4].forEach((lv, i) => c.add(c.square(40 + i * 18, 31, 14, \`l\${lv}\`, { delay: i * 0.08, rx: 3.5 })));
  c.text(106, 46, label, { size: 22, weight: 700, delay: 0.25, kind: 'slide' });
  const handle = \`github.com/\${config.username}\`;
  c.text(1240 - 60, 45, handle, { size: 16, cls: 'mu', anchor: 'end', delay: 0.4, kind: 'slide' });
  const arrow = ['..#..', '...#.', '#####', '...#.', '..#..'];
  arrow.forEach((row, r) => [...row].forEach((v, k) => v === '#' && c.add(c.square(1240 - 36 + k * 6, 24 + r * 6, 5, 'l3', { rx: 1.2, delay: 0.6 + (r + k) * 0.03 }))));
  return c.toString();
}
`;
  return t.slice(0, s) + neu;
});

rw('profile/render.mjs', (t) => t.replace("pic('explore', '320',", "pic('explore', '100%',"));

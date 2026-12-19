const fs = require('fs');
const rw = (p, fn) => fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));

rw('profile/lib/cards-data.mjs', (t) => {
  // drop the tag badges
  const s = t.indexOf('    let tx = barX;');
  const e = t.indexOf('    [2, 3, 4].forEach((lv, k) => c.add(c.square(x + bw - 90');
  t = t.slice(0, s) + t.slice(e);
  t = t.replace('h: 348, theme, T: 10, label: `${config.projectsTitle}', 'h: 324, theme, T: 10, label: `${config.projectsTitle}');
  t = t.replace('by = 92, bh = 228', 'by = 92, bh = 192');
  return t;
});

rw('profile/lib/cards-static.mjs', (t) => t.trimEnd() + `

// ---------------------------------------------------------------- "Go to repo" button (one per project)
export async function repoButton({ config }, theme, i) {
  const p = config.projects[i];
  const label = 'Go to repo';
  const c = new Card({ w: 250, h: 60, theme, T: 10, label: \`Go to repo: \${p.name}\` });
  const x0 = 34;
  c.text(x0, 38, label, { size: 20, weight: 700, delay: 0.1, kind: 'slide' });
  const arrow = ['..#..', '...#.', '#####', '...#.', '..#..'];
  arrow.forEach((row, r) => [...row].forEach((v, k) => v === '#' && c.add(c.square(x0 + label.length * 12 + 18 + k * 6, 15 + r * 6, 5, 'l3', { rx: 1.2, delay: 0.3 + (r + k) * 0.03 }))));
  return c.toString();
}
`);

rw('profile/render.mjs', (t) => {
  t = t.replace('tagline, explore', 'tagline, explore, repoButton');
  t = t.replace("  { id: 'explore',", "  ...config.projects.map((p, i) => ({ id: `repo-${i + 1}`, build: (c, th) => repoButton(c, th, i), alt: `Go to repo: ${p.name}` })),\n  { id: 'explore',");
  t = t.replace("  `<p align=\"center\">${pic('explore',", "  `<p align=\"center\">${config.projects.map((p, i) => pic(`repo-${i + 1}`, '250', p.url)).join('\\n')}</p>`,\n  `<p align=\"center\">${pic('explore',");
  return t;
});

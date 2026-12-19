const fs = require('fs');
const rw = (p, fn) => fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));

rw('profile/lib/cards-static.mjs', (t) => t.trimEnd() + `

// ---------------------------------------------------------------- explore button
export async function explore({ config }, theme) {
  const label = 'Explore other repos';
  const c = new Card({ w: 380, h: 76, theme, T: 10, label: \`\${label} on GitHub (@\${config.username})\` });
  c.add('<rect class="l3" x="1" y="1" width="378" height="74" rx="14"/>');
  const arrow = ['..#..', '...#.', '#####', '...#.', '..#..'];
  const sz = 22 * 0.6 * label.length;
  const x0 = (380 - (sz + 46)) / 2;
  c.text(x0, 46, label, { size: 22, weight: 700, delay: 0.2, kind: 'slide', fill: '#FFFFFF' });
  arrow.forEach((row, r) => [...row].forEach((v, k) => v === '#' && c.add(c.square(x0 + sz + 22 + k * 5, 31 + r * 5, 4.2, 'l0', { rx: 1, delay: 0.5 + (r + k) * 0.03, extra: ' fill="#FFFFFF"' }).replace('class="l0 ', 'class="'))));
  return c.toString();
}
`);

rw('profile/render.mjs', (t) => {
  t = t.replace('header, about, stack, linkCard, footer, tagline', 'header, about, stack, linkCard, footer, tagline, explore');
  t = t.replace("  { id: 'footer',", "  { id: 'explore', build: explore, alt: 'Explore other repos' },\n  { id: 'footer',");
  const i = t.indexOf("  `<p align=\"center\">${config.projects.map((p) => `<a href");
  const j = t.indexOf('\n', i);
  t = t.slice(0, i) + "  `<p align=\"center\">${pic('explore', '320', `https://github.com/${config.username}?tab=repositories`)}</p>`," + t.slice(j);
  return t;
});

rw('profile/fetch.mjs', (t) => {
  t = t.replace('const token = process.env.GITHUB_TOKEN;', "// PROFILE_TOKEN: a personal access token (read:user) so private contributions match github.com. Falls back to the Actions token.\nconst token = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN;");
  return t;
});

rw('.github/workflows/profile-cards.yml', (t) => t.replace('GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}', 'GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n          PROFILE_TOKEN: ${{ secrets.PROFILE_TOKEN }}'));

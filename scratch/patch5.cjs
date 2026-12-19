const fs = require('fs');
const p = 'profile/lib/cards-static.mjs';
let t = fs.readFileSync(p, 'utf8');
const s = t.indexOf('// ---------------------------------------------------------------- footer');
const e = t.indexOf('// ---------------------------------------------------------------- tagline');
const neu = `// ---------------------------------------------------------------- footer
export async function footer({ config }, theme) {
  const c = new Card({ w: 1280, h: 210, theme, T: 12, label: 'Thanks for stopping by. Let\\'s build something great together.' });
  const cmd = '$ cat thanks.txt';
  const fs = 26, cw = fs * 0.6;
  [...cmd].forEach((ch, i) => {
    if (ch === ' ') return;
    c.text(40 + i * cw, 66, ch, { size: fs, weight: 700, cls: i === 0 ? 'mu' : 'tx', delay: 0.3 + i * 0.05, kind: 'fade' });
  });
  // Pixel heart on the left, message on the right.
  const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  const ps = 20, hx = 40, hy = 98;
  heart.forEach((row, r) =>
    [...row].forEach((v, k) => {
      if (v !== '#') return;
      const lv = 2 + Math.min(2, Math.floor((r + k) / 5));
      c.add(c.square(hx + k * (ps + 3), hy + r * (ps - 3) - r * 0, ps - 3, \`l\${lv}\`, { rx: 4, delay: 0.9 + (r * 7 + k) * 0.04 }));
    })
  );
  const tx = hx + 7 * (ps + 3) + 36;
  c.text(tx, 124, 'Thanks for stopping by.', { size: 28, weight: 700, delay: 1.6, kind: 'slide' });
  c.text(tx, 160, "Let's build something great together.", { size: 20, cls: 'mu', delay: 1.9, kind: 'slide' });
  c.add(c.square(tx, 178, 10, 'l3', { delay: 2.3, rx: 2.5 }));
  c.text(tx + 20, 188, 'Open to new opportunities', { size: 15, cls: 'mu', delay: 2.4, kind: 'slide' });
  return c.toString();
}

`;
fs.writeFileSync(p, t.slice(0, s) + neu + t.slice(e));

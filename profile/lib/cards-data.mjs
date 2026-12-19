// Cards driven by fetched (or sample) data, plus the project cards.
import { Card, rng, textWidth, wrapText, r1 } from './core.mjs';
import { streaks, allocateLanguages, fmtDate, fmtNum } from './data.mjs';

// ---------------------------------------------------------------- stats
export async function stats({ data }, theme) {
  const c = new Card({ w: 630, h: 404, theme, T: 11, label: 'GitHub stats: commits, pull requests, issues, stars and repositories' });
  c.title('~/stats', { sample: data.sample });
  const t = data.totals;
  const items = [
    ['commits', t.commits],
    ['PRs', t.pullRequests],
    ['issues', t.issues],
    ['stars', t.stars],
    ['repos', t.repos]
  ];
  const maxRows = 9, pitch = 24, base = 332;
  const vmax = Math.max(1, ...items.map((i) => i[1]));
  items.forEach(([label, v], i) => {
    const cx = 40 + 55 + i * 110;
    const rows = v <= 0 ? 0 : Math.max(1, Math.round((maxRows * Math.log(1 + v)) / Math.log(1 + vmax)));
    for (let j = 0; j < rows; j++) {
      const lv = Math.min(4, 1 + Math.floor((j / maxRows) * 4));
      for (let k = 0; k < 3; k++) {
        c.add(c.square(cx - 36 + k * pitch, base - (j + 1) * pitch + 3, 21, `l${lv}`, { kind: 'drop', rx: 4, delay: 0.4 + i * 0.22 + j * 0.08 + k * 0.03 }));
      }
    }
    const done = 0.4 + i * 0.22 + rows * 0.08 + 0.15;
    c.text(cx, base - rows * pitch - 8, fmtNum(v), { size: 22, weight: 700, anchor: 'middle', delay: done, kind: 'fade' });
    c.text(cx, base + 28, label, { size: 15, cls: 'mu', anchor: 'middle', delay: 0.3 + i * 0.1 });
  });
  c.add(`<rect class="l0" x="40" y="${base + 2}" width="550" height="3" rx="1.5"/>`);
  c.text(590, 390, 'log scale', { size: 11, cls: 'mu', anchor: 'end' });
  return c.toString();
}

// ---------------------------------------------------------------- languages
export async function languages({ data }, theme) {
  const parts = allocateLanguages(data.languages);
  const c = new Card({ w: 630, h: 404, theme, T: 11, label: 'Most used languages: ' + parts.map((p) => `${p.name} ${p.cells}%`).join(', ') });
  c.title('~/languages', { sample: data.sample });
  const colorOf = (p, i) => (p.other ? theme.muted : theme.levels[4 - Math.min(i, 3)]);
  // Donut.
  const cx = 168, cy = 232, r = 100, sw = 34, C = 2 * Math.PI * r, gap = 5;
  c.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" class="bd" stroke-width="${sw}" stroke-opacity=".55"/>`);
  let acc = 0;
  parts.forEach((p, i) => {
    const len = (p.cells / 100) * C;
    if (len <= 0) return;
    const dash = Math.max(2, len - gap);
    c.add(`<g class="${c.a('fade', 0.2 + i * 0.18)}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colorOf(p, i)}" stroke-width="${sw}"${p.other ? ' stroke-opacity=".6"' : ''} stroke-dasharray="${r1(dash)} ${r1(C - dash)}" stroke-dashoffset="${r1(-acc)}" transform="rotate(-90 ${cx} ${cy})"/></g>`);
    acc += len;
  });
  const top = parts[0];
  if (top) {
    c.text(cx, cy + 8, `${top.cells}%`, { size: 38, weight: 700, anchor: 'middle', delay: 0.9 });
    c.text(cx, cy + 36, top.name, { size: 15, cls: 'mu', anchor: 'middle', delay: 1.0 });
  }
  // Legend.
  const lx = 340, ly0 = 128, pitch = 50;
  parts.forEach((p, i) => {
    const y = ly0 + i * pitch, d = 0.5 + i * 0.12, col = colorOf(p, i);
    c.add(c.square(lx, y - 13, 14, 'l3', { rx: 4, delay: d, extra: ` fill="${col}"${p.other ? ' fill-opacity=".6"' : ''}` }).replace('class="l3 ', 'class="'));
    c.text(lx + 28, y, p.name, { size: 18, weight: 700, delay: d + 0.05, kind: 'slide' });
    c.text(590, y, `${p.cells}%`, { size: 18, weight: 700, cls: 'mu', anchor: 'end', delay: d + 0.1, kind: 'slide' });
    if (i < parts.length - 1) c.add(`<rect class="bd" x="${lx}" y="${y + 20}" width="${590 - lx}" height="1" fill="none" stroke-opacity=".6"/>`);
  });
  return c.toString();
}

// ---------------------------------------------------------------- streak
export async function streak({ data }, theme) {
  const weeks = data.calendar.weeks;
  const c = new Card({ w: 1280, h: 332, theme, T: 14, label: 'Contribution graph for the last year with the longest streak highlighted' });
  c.title('~/contributions', { sample: data.sample });
  const st = streaks(weeks);
  const cols = weeks.length;
  const pitch = Math.min(17, Math.floor(900 / cols)), size = pitch - 3.5;
  const gx = 40, gy = 108;
  const pos = []; // flat index -> {x,y}
  let flat = 0, lastMonth = -1;
  weeks.forEach((week, col) => {
    const m = new Date(week[0].date + 'T00:00:00Z').getUTCMonth();
    if (m !== lastMonth && col < cols - 2) {
      c.text(gx + col * pitch, gy - 12, new Date(week[0].date + 'T00:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 12, cls: 'mu', delay: 0.1 + col * 0.02 });
      lastMonth = m;
    }
    week.forEach((d) => {
      const x = gx + col * pitch, y = gy + d.weekday * pitch;
      pos[flat++] = { x, y };
      c.add(c.square(x, y, size, `l${d.level}`, { rx: 3, delay: 0.2 + col * 0.035 + d.weekday * 0.012 }));
    });
  });
  const { longest, current } = st;
  if (longest.len > 0) {
    const step = Math.min(0.07, 3.4 / longest.len);
    for (let i = longest.startIndex, k = 0; i <= longest.endIndex; i++, k++) {
      const { x, y } = pos[i];
      c.add(`<rect class="${c.a('pop', 2.4 + k * step)}" x="${r1(x - 1.2)}" y="${r1(y - 1.2)}" width="${r1(size + 2.4)}" height="${r1(size + 2.4)}" rx="4" fill="none" stroke="${theme.text}" stroke-width="2"/>`);
    }
  }
  // legend + caption
  const ly = gy + 7 * pitch + 30;
  c.add(`<rect x="${gx}" y="${ly - 12}" width="13" height="13" rx="3.5" fill="none" stroke="${theme.text}" stroke-width="2"/>`);
  c.text(gx + 24, ly, 'longest streak', { size: 13, cls: 'mu', delay: 0.5 });
  const lw = 5 * 17;
  const lgx = gx + cols * pitch - lw - 78;
  c.text(lgx - 8, ly, 'Less', { size: 13, cls: 'mu', anchor: 'end' });
  for (let l = 0; l < 5; l++) c.add(c.square(lgx + l * 17, ly - 12, 13, `l${l}`, { rx: 3 }));
  c.text(lgx + lw + 4, ly, 'More', { size: 13, cls: 'mu' });
  // right panel
  const px = 996;
  c.add(`<rect class="l0" x="${px - 26}" y="70" width="2" height="244" rx="1"/>`);
  const first = weeks[0][0].date, last = weeks.at(-1).at(-1).date;
  const blocks = [
    ['Total contributions', fmtNum(data.calendar.total), `${fmtDate(first)} - ${fmtDate(last)}`],
    ['Current streak', `${current.len} ${current.len === 1 ? 'day' : 'days'}`, current.len ? `${fmtDate(current.start)} - ${fmtDate(current.end)}` : 'No active streak'],
    ['Longest streak', `${longest.len} ${longest.len === 1 ? 'day' : 'days'}`, longest.len ? `${fmtDate(longest.start)} - ${fmtDate(longest.end)}` : 'No streak yet']
  ];
  blocks.forEach(([label, num, dates], i) => {
    const y = 90 + i * 82;
    c.text(px, y, label, { size: 14, cls: 'mu', delay: 0.6 + i * 0.3, kind: 'slide' });
    c.text(px, y + 34, num, { size: 32, weight: 700, delay: 0.7 + i * 0.3, kind: 'slide' });
    c.text(px, y + 54, dates, { size: 12, cls: 'mu', delay: 0.8 + i * 0.3, kind: 'slide' });
  });
  return c.toString();
}

// ---------------------------------------------------------------- projects
const LANG_COLORS = {
  JavaScript: '#F1E05A', TypeScript: '#3178C6', Python: '#3572A5', Java: '#B07219', 'C++': '#F34B7D', C: '#888888',
  HTML: '#E34C26', CSS: '#7A4FB5', Go: '#00ADD8', Rust: '#DEA584', Shell: '#89E051', Jupyter: '#DA5B0B', PLpgSQL: '#336790', Dockerfile: '#384D54', 'Jupyter Notebook': '#DA5B0B'
};

/** Language shares for a project: top 4 (>=1%), remainder grouped as "Other". */
function projectLangs(p, data) {
  const raw = data.projectLanguages?.[p.name];
  let list = raw?.length ? raw.map((l) => ({ name: l.name, size: l.size, color: l.color })) : (p.languages ?? [p.language]).map((n) => ({ name: n, size: 1 }));
  const total = list.reduce((s, l) => s + l.size, 0) || 1;
  list = list.sort((a, b) => b.size - a.size).map((l) => ({ ...l, pct: (l.size / total) * 100 }));
  const top = list.filter((l) => l.pct >= 1).slice(0, 4);
  const other = 100 - top.reduce((s, l) => s + l.pct, 0);
  if (other >= 1) top.push({ name: 'Other', pct: other, color: '#8B8B8B' });
  return top;
}

// One card: heading row plus one panel per project, so it reads as a single container.
export async function projects({ config, data }, theme) {
  const list = config.projects;
  const c = new Card({ w: 1280, h: 372, theme, T: 10, label: `${config.projectsTitle}: ` + list.map((p) => p.name).join(', ') });
  [2, 3, 4].forEach((lv, i) => c.add(c.square(40 + i * 18, 40, 14, `l${lv}`, { delay: i * 0.08, rx: 3.5 })));
  c.text(106, 54, config.projectsTitle, { size: 28, weight: 700, delay: 0.25, kind: 'slide' });
  const rand = rng(7), n = 26, w = [0.3, 0.25, 0.2, 0.15, 0.1];
  for (let i = 0; i < n; i++) {
    let t = rand(), l = 0;
    while (l < 4 && t > w[l]) { t -= w[l]; l++; }
    c.add(c.square(1240 - n * 20 + 6 + i * 20, 38, 16, `l${l}`, { rx: 3.5, delay: 0.3 + i * 0.05 }));
  }
  const bw = list.length > 1 ? 590 : 1200, by = 92, bh = 248;
  list.forEach((p, i) => {
    const x = 40 + i * 610, d0 = 0.4 + i * 0.3;
    c.add(`<g class="${c.a('pop', d0)}"><rect class="l0 bd" x="${x}" y="${by}" width="${bw}" height="${bh}" rx="12"/></g>`);
    c.text(x + 28, by + 46, p.name, { size: 22, weight: 700, delay: d0 + 0.1, kind: 'slide' });
    wrapText(p.description, Math.floor((bw - 56) / 9.6), 2).forEach((line, k) => c.text(x + 28, by + 80 + k * 24, line, { size: 16, cls: 'mu', delay: d0 + 0.2 + k * 0.1, kind: 'slide' }));
    // Stacked language bar.
    const langs = projectLangs(p, data), barX = x + 28, barW = bw - 56, barY = by + 124;
    let cx = barX;
    langs.forEach((l, k) => {
      const lw = Math.max(6, (l.pct / 100) * barW);
      const col = l.color ?? LANG_COLORS[l.name] ?? theme.levels[3];
      c.add(`<g class="${c.a('pop', d0 + 0.4 + k * 0.1)}"><rect x="${r1(cx)}" y="${barY}" width="${r1(Math.max(2, lw - 3))}" height="10" rx="3" fill="${col}"/></g>`);
      l.col = col;
      cx += lw;
    });
    let lx = barX;
    langs.forEach((l, k) => {
      const label = `${l.name} ${l.pct < 10 ? l.pct.toFixed(1) : Math.round(l.pct)}%`;
      c.add(c.square(lx, barY + 28, 11, 'l3', { rx: 3, delay: d0 + 0.6 + k * 0.08, extra: ` fill="${l.col}"` }).replace('class="l3 ', 'class="'));
      c.text(lx + 17, barY + 38, label, { size: 14, weight: 700, delay: d0 + 0.65 + k * 0.08, kind: 'slide' });
      lx += 17 + textWidth(label, 14) + 22;
    });
    {
      const label = 'Go to repo', fz = 14, bwid = textWidth(label, fz) + 62, bhei = 32, bx = x + 28, byy = by + bh - 28 - bhei;
      const ac = theme.levels[3], tc = theme.name === 'light' ? theme.levels[4] : theme.levels[4];
      c.add(`<g class="${c.a('pop', d0 + 0.9)}"><rect x="${bx}" y="${byy}" width="${r1(bwid)}" height="${bhei}" rx="9" fill="${ac}" fill-opacity="${theme.name === 'light' ? 0.12 : 0.16}" stroke="${ac}" stroke-opacity=".75" stroke-width="1.3"/></g>`);
      c.text(bx + 16, byy + 21, label, { size: fz, weight: 700, delay: d0 + 0.95, kind: 'slide', fill: tc });
      ['..#..', '...#.', '#####', '...#.', '..#..'].forEach((row, r) => [...row].forEach((v, k) => v === '#' && c.add(c.square(bx + bwid - 32 + k * 3.6, byy + 8 + r * 3.6, 3, 'l3', { rx: 0.8, delay: d0 + 1.0 + (r + k) * 0.03, extra: ` fill="${ac}"` }).replace('class="l3 ', 'class="'))));
    }
    [2, 3, 4].forEach((lv, k) => c.add(c.square(x + bw - 90 + k * 22, by + 24, 16, `l${lv}`, { rx: 4, delay: d0 + 0.2 + k * 0.1 })));
  });
  return c.toString();
}
// ---------------------------------------------------------------- reach: followers + total stars
export async function reach({ data, config }, theme) {
  const c = new Card({ w: 1280, h: 196, theme, T: 11, label: `Followers: ${data.totals.followers}. Total stars: ${data.totals.stars}.` });
  c.title('~/reach', { sample: data.sample });
  [['Followers', data.totals.followers], ['Total stars', data.totals.stars], ['Profile views', config.profileViews ?? 0]].forEach(([label, v], i) => {
    const x = 40 + i * 407, y = 72;
    c.add(`<g class="${c.a('pop', 0.2 + i * 0.3)}"><rect class="l0 bd" x="${x}" y="${y}" width="386" height="100" rx="12"/></g>`);
    c.text(x + 32, y + 60, fmtNum(v), { size: 46, weight: 700, delay: 0.5 + i * 0.3, kind: 'slide' });
    c.text(x + 32, y + 86, label, { size: 16, cls: 'mu', delay: 0.65 + i * 0.3, kind: 'slide' });
    [2, 3, 4].forEach((lv, k) => c.add(c.square(x + 386 - 90 + k * 22, y + 24, 16, `l${lv}`, { rx: 4, delay: 0.8 + i * 0.3 + k * 0.1 })));
  });
  return c.toString();
}

/** Left/right half of the projects container; each half links to its own repo. */
export async function projectsHalf(ctx, theme, i) {
  const svg = await projects(ctx, theme);
  const m = /width="1280" height="(\d+)" viewBox="0 0 1280 \d+"/.exec(svg);
  return svg.replace(m[0], `width="640" height="${m[1]}" viewBox="${i * 640} 0 640 ${m[1]}"`);
}

// Data loading (fetched or sample), streak maths and language allocation.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rng } from './core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const DATA_FILE = join(here, '..', 'data', 'github.json');

const iso = (d) => d.toISOString().slice(0, 10);
const level = (n) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4);

/** Deterministic stand-in data. Only used (and labelled "Sample data") when nothing was fetched. */
export function sampleData() {
  const rand = rng(2816);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - today.getUTCDay());
  const weeks = [];
  const day = new Date(start);
  let hot = 0;
  while (day <= today) {
    const week = [];
    for (let wd = 0; wd < 7 && day <= today; wd++) {
      if (hot > 0) hot--;
      else if (rand() < 0.03) hot = 8 + Math.floor(rand() * 18);
      const base = hot > 0 ? 1 + Math.floor(rand() * 9) : rand() < 0.35 ? Math.floor(rand() * 5) : 0;
      week.push({ date: iso(day), count: base, level: level(base), weekday: wd });
      day.setUTCDate(day.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  const total = weeks.flat().reduce((s, d) => s + d.count, 0);
  return {
    sample: true,
    totals: { commits: 842, pullRequests: 61, issues: 18, stars: 37, repos: 24, followers: 12 },
    languages: [
      { name: 'JavaScript', size: 480000 },
      { name: 'TypeScript', size: 310000 },
      { name: 'Python', size: 220000 },
      { name: 'HTML', size: 90000 },
      { name: 'CSS', size: 60000 },
      { name: 'Shell', size: 20000 }
    ],
    calendar: { total, weeks }
  };
}

export async function loadData() {
  if (existsSync(DATA_FILE)) {
    try {
      const d = JSON.parse(await readFile(DATA_FILE, 'utf8'));
      if (d?.calendar?.weeks?.length && d?.totals) return { ...d, sample: false };
    } catch {
      /* fall through to sample */
    }
  }
  return sampleData();
}

/** Longest and current streak over the calendar (days in chronological order). */
export function streaks(weeks) {
  const days = weeks.flat();
  let best = { len: 0, start: 0, end: -1 };
  let runStart = -1;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (runStart < 0) runStart = i;
      const len = i - runStart + 1;
      if (len >= best.len) best = { len, start: runStart, end: i };
    } else runStart = -1;
  });
  // Current streak: run ending today, or yesterday if today has nothing yet.
  let end = days.length - 1;
  if (end >= 0 && days[end].count === 0) end--;
  let s = end;
  while (s >= 0 && days[s].count > 0) s--;
  const cur = { len: end - s, start: s + 1, end };
  const date = (i) => days[i]?.date ?? null;
  return {
    longest: { len: best.len, startIndex: best.start, endIndex: best.end, start: date(best.start), end: date(best.end) },
    current: { len: cur.len, start: cur.len ? date(cur.start) : null, end: cur.len ? date(cur.end) : null },
    days
  };
}

/** Split 100 squares between the top languages (largest remainder); rest becomes "Other". */
export function allocateLanguages(languages, groups = 4) {
  const total = languages.reduce((s, l) => s + l.size, 0) || 1;
  const top = languages.slice(0, groups);
  const rest = languages.slice(groups).reduce((s, l) => s + l.size, 0);
  const parts = top.map((l) => ({ name: l.name, size: l.size }));
  if (rest > 0) parts.push({ name: 'Other', size: rest, other: true });
  parts.forEach((p) => {
    p.exact = (p.size / total) * 100;
    p.cells = Math.floor(p.exact);
    p.pct = p.exact;
  });
  let left = 100 - parts.reduce((s, p) => s + p.cells, 0);
  [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach((p) => {
    if (left > 0) { p.cells++; left--; }
  });
  return parts;
}

export const fmtDate = (iso) =>
  iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
export const fmtNum = (n) => n.toLocaleString('en-US');

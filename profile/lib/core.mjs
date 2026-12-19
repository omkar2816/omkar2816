// Shared building blocks: themes, the Card SVG builder, fonts, icons, helpers.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const require = createRequire(import.meta.url);

export const THEMES = {
  light: {
    name: 'light',
    card: '#FDF8F2',
    border: '#EEDDCC',
    text: '#23170D',
    muted: '#7D6652',
    levels: ['#F2E7DA', '#FDE1B4', '#FBBF24', '#EA580C', '#9A3412']
  },
  dark: {
    name: 'dark',
    card: '#140F0A',
    border: '#2E2218',
    text: '#FDF8F2',
    muted: '#B09A84',
    levels: ['#241B12', '#593310', '#B45309', '#EA580C', '#FBBF24']
  }
};

// ---------- small utilities ----------
export const r1 = (n) => Math.round(n * 10) / 10;
export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
export function mix(a, b, t) {
  const A = hex2rgb(a);
  const B = hex2rgb(b);
  return rgb2hex(A.map((v, i) => v + (B[i] - v) * t));
}
/** n shades spread evenly across an array of colour stops. */
export function ramp(stops, n) {
  return Array.from({ length: n }, (_, i) => {
    const pos = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(Math.floor(pos), stops.length - 2);
    return mix(stops[k], stops[k + 1], pos - k);
  });
}
function luminance(hex) {
  const [r, g, b] = hex2rgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Monospace advance of JetBrains Mono is 0.6em. */
export const textWidth = (str, size) => [...str].length * size * 0.6;

// ---------- font ----------
const FONT_FILES = {
  400: '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2',
  700: '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
};
const fontCache = {};
async function fontFaceCss(weight, chars) {
  fontCache[weight] ??= await readFile(require.resolve(FONT_FILES[weight]));
  const text = [...new Set([...chars, ' '])].join('');
  const sub = await subsetFont(fontCache[weight], text, { targetFormat: 'woff2' });
  return `@font-face{font-family:'JB';font-weight:${weight};src:url(data:font/woff2;base64,${Buffer.from(sub).toString('base64')}) format('woff2')}`;
}

// ---------- icons ----------
const iconBySlug = new Map();
for (const v of Object.values(simpleIcons)) {
  if (v && typeof v === 'object' && v.slug && v.path) iconBySlug.set(v.slug, v);
}
/** Simple line icons (24x24 box) used when simple-icons has no logo. */
const LINE_ICONS = {
  linkedin:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 10v7M8 7v.01M12 17v-7M12 13c0-2 1.5-3 3-3s2.5 1 2.5 3v4"/>',
  gmail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/>',
  leetcode: '<path d="M15.5 7 11 3 4 10l5 5M8 12l4.5 4.5a3.5 3.5 0 0 0 5 0l1.5-1.5M10 21h10"/>',
  github: '<circle cx="12" cy="12" r="9"/><path d="M9 20v-3a3 3 0 0 1 1-2c-3 0-5-1.5-5-4.5 0-1 .5-2 1-2.5-.3-1 0-2 .3-2.5 1 0 2 .5 3 1.2a9 9 0 0 1 5.4 0c1-.7 2-1.2 3-1.2.3.5.6 1.500.3 2.500.5.5 1 1.500 1 2.500 0 3-2 4.500-5 4.500a3 3 0 0 1 1 2v3"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.500 6l-3 12"/>'
};
/** Returns SVG markup for an icon placed at (x,y) with the given size. */
export function iconMarkup(slug, x, y, size, { color, extraClass = '' } = {}) {
  const si = iconBySlug.get(slug);
  const cls = extraClass ? ` class="${extraClass}"` : '';
  if (si) {
    return `<path${cls} transform="translate(${r1(x)} ${r1(y)}) scale(${r1((size / 24) * 1000) / 1000})" d="${si.path}" fill="${color ?? '#' + si.hex}"/>`;
  }
  const body = LINE_ICONS[slug] ?? LINE_ICONS.code;
  return `<g${cls} transform="translate(${r1(x)} ${r1(y)}) scale(${r1((size / 24) * 1000) / 1000})" fill="none" stroke="${color ?? 'currentColor'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}
export const iconBrand = (slug) => {
  const si = iconBySlug.get(slug);
  return si ? '#' + si.hex : null;
};
export const hasSimpleIcon = (slug) => iconBySlug.has(slug);

// ---------- animation ----------
// Every card loops on one timeline: build (ripple), hold, clear. Percentages are of the card's period T.
// Elements share a period and differ only by animation-delay, so the ripple is preserved on every loop.
const KEYFRAMES = {
  pop: '@keyframes pop{0%{opacity:0;transform:scale(0)}2.5%{opacity:1;transform:scale(1.25)}4.5%{opacity:1;transform:scale(1)}88%{opacity:1;transform:scale(1)}94%{opacity:0;transform:scale(.3)}100%{opacity:0;transform:scale(0)}}',
  fade: '@keyframes fade{0%{opacity:0}4%{opacity:1}88%{opacity:1}94%{opacity:0}100%{opacity:0}}',
  slide:
    '@keyframes slide{0%{opacity:0;transform:translateX(-18px)}4.5%{opacity:1;transform:translateX(0)}88%{opacity:1;transform:translateX(0)}94%{opacity:0;transform:translateX(10px)}100%{opacity:0;transform:translateX(10px)}}',
  drop: '@keyframes drop{0%{opacity:0;transform:translateY(-90px)}4.5%{opacity:1;transform:translateY(5px)}6%{opacity:1;transform:translateY(0)}88%{opacity:1;transform:translateY(0)}94%{opacity:0;transform:translateY(8px)}100%{opacity:0;transform:translateY(8px)}}',
  flip: '@keyframes flip{0%{opacity:0;transform:scaleY(0)}3.5%{opacity:1;transform:scaleY(1.12)}5.5%{opacity:1;transform:scaleY(1)}88%{opacity:1;transform:scaleY(1)}94%{opacity:0;transform:scaleY(0)}100%{opacity:0;transform:scaleY(0)}}',
  glint:
    '@keyframes glint{0%{opacity:0}1.6%{opacity:.7}4.5%{opacity:0}100%{opacity:0}}'
};
const KIND_CSS = {
  pop: '.pop{animation-name:pop;transform-box:fill-box;transform-origin:center}',
  fade: '.fade{animation-name:fade}',
  slide: '.slide{animation-name:slide}',
  drop: '.drop{animation-name:drop}',
  flip: '.flip{animation-name:flip;transform-box:fill-box;transform-origin:center}',
  glint: '.glint{animation-name:glint;opacity:0}'
};

export class Card {
  /**
   * @param {object} o w,h = size; theme; T = loop period in seconds; label = aria text
   */
  constructor({ w, h, theme, T = 12, label }) {
    this.w = w;
    this.h = h;
    this.theme = theme;
    this.T = T;
    this.label = label;
    this.body = [];
    this.chars = { 400: new Set(), 700: new Set() };
    this.delays = new Set();
    this.kinds = new Set();
  }

  /** Animation classes for an element: kind + delay (seconds), quantised to 50 ms. */
  a(kind, delay = 0) {
    this.kinds.add(kind);
    const q = Math.max(0, Math.round(delay * 20));
    this.delays.add(q);
    return `a ${kind} d${q}`;
  }

  add(markup) {
    this.body.push(markup);
    return this;
  }

  /** Plain (non-animated) or animated square. */
  square(x, y, size, cls, { delay, kind = 'pop', rx, extra = '' } = {}) {
    const anim = delay === undefined ? '' : ' ' + this.a(kind, delay);
    const radius = rx ?? Math.max(1, size * 0.2);
    return `<rect class="${cls}${anim}" x="${r1(x)}" y="${r1(y)}" width="${r1(size)}" height="${r1(size)}" rx="${r1(radius)}"${extra}/>`;
  }

  /**
   * Text element. cls: 'tx' (primary) | 'mu' (secondary) | custom class. Returns the markup (also pushes unless push=false).
   */
  text(x, y, str, { size = 16, weight = 400, cls = 'tx', anchor, delay, kind = 'fade', fill, push = true } = {}) {
    for (const ch of str) this.chars[weight].add(ch);
    const anim = delay === undefined ? '' : ' ' + this.a(kind, delay);
    const anc = anchor ? ` text-anchor="${anchor}"` : '';
    const f = fill ? ` fill="${fill}"` : '';
    const m = `<text class="${cls}${anim}" x="${r1(x)}" y="${r1(y)}" font-size="${size}" font-weight="${weight}"${anc}${f}>${esc(str)}</text>`;
    if (push) this.body.push(m);
    return m;
  }

  /** Card title strip: three little squares + label, optional "Sample data" tag on the right. */
  title(label, { sample = false, x = 40, y = 46 } = {}) {
    [2, 3, 4].forEach((lv, i) => this.add(this.square(x + i * 15, y - 11, 11, `l${lv}`, { delay: 0.05 * i, rx: 2.5 })));
    this.text(x + 56, y, label, { size: 18, weight: 700, cls: 'mu', delay: 0.15, kind: 'slide' });
    if (sample) this.sampleTag();
  }

  sampleTag(x = this.w - 40, y = 46) {
    const s = 'Sample data';
    const wd = textWidth(s, 12) + 20;
    this.add(`<rect class="sb" x="${r1(x - wd)}" y="${y - 16}" width="${r1(wd)}" height="24" rx="5"/>`);
    this.text(x - wd / 2, y + 1, s, { size: 12, cls: 'mu', anchor: 'middle' });
  }

  async toString() {
    const t = this.theme;
    const faces = [];
    for (const wt of [400, 700]) {
      if (this.chars[wt].size) faces.push(await fontFaceCss(wt, this.chars[wt]));
    }
    const lv = t.levels.map((c, i) => `.l${i}{fill:${c}}`).join('');
    const delays = [...this.delays].sort((a, b) => a - b).map((q) => `.d${q}{animation-delay:${q / 20}s}`).join('');
    const kinds = [...this.kinds];
    const css =
      faces.join('') +
      `text{font-family:'JB','JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}` +
      `.bg{fill:${t.card};stroke:${t.border};stroke-width:1}.tx{fill:${t.text}}.mu{fill:${t.muted}}.bd{stroke:${t.border}}` +
      `.sb{fill:none;stroke:${t.border};stroke-width:1.2}` +
      lv +
      (kinds.length
        ? `.a{animation-duration:${this.T}s;animation-iteration-count:infinite;animation-fill-mode:backwards;animation-timing-function:ease-out}` +
          kinds.map((k) => KIND_CSS[k] + KEYFRAMES[k]).join('') +
          delays +
          `@media (prefers-reduced-motion:reduce){.a{animation:none!important}}`
        : '') +
      (this.css ?? '');
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.label)}">` +
      `<title>${esc(this.label)}</title><style>${css}</style>` +
      `<rect class="bg" x=".5" y=".5" width="${this.w - 1}" height="${this.h - 1}" rx="14"/>` +
      this.body.join('') +
      `</svg>`
    );
  }
}

/** Wrap text to a max number of characters per line (monospace). */
export function wrapText(str, maxChars, maxLines = 2) {
  const words = str.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].slice(0, maxChars - 1).replace(/\s+\S*$/, '') + '…';
    return kept;
  }
  return lines;
}

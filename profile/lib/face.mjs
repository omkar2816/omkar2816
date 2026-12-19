// Turns the photo into a 64x64 grid: for each cell, null (background) or a lightness 0..1.
import sharp from 'sharp';

export const FACE_N = 64;
export const FACE_SHADES = 10;

function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: mx ? d / mx : 0, v: mx };
}

export async function loadFace(file, crop) {
  const S = FACE_N * 4; // work at 4x, then average down
  const base = () =>
    sharp(file)
      .rotate()
      .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
      .resize(S, S, { fit: 'fill', kernel: 'lanczos3' });
  const { data } = await base().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // Blend local contrast (CLAHE) with raw luminance so facial features stay crisp without edge halos.
  const grey = await base().greyscale().sharpen({ sigma: 1.2, m1: 1.5, m2: 2.5 }).clahe({ width: 16, height: 16, maxSlope: 2 }).raw().toBuffer();

  // Background = saturated warm orange/red polygons behind the subject.
  const isBg = new Uint8Array(S * S);
  const lumFull = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const { h, s, v } = rgb2hsv(r, g, b);
    const rawLum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    lumFull[i] = 0.5 * (grey[i] / 255) + 0.5 * rawLum;
    const warm = h <= 48 || h >= 345;
    isBg[i] = warm && s > 0.68 && v > 0.4 ? 1 : 0;
  }
  // Keep only background connected to top, left, and right borders (subject's neck/shoulders touch the bottom edge).
  const reach = new Uint8Array(S * S);
  const stack = [];
  const push = (x, y) => {
    const k = y * S + x;
    if (isBg[k] && !reach[k]) { reach[k] = 1; stack.push(k); }
  };
  for (let i = 0; i < S; i++) { push(i, 0); push(0, i); push(S - 1, i); }
  while (stack.length) {
    const k = stack.pop();
    const x = k % S, y = (k / S) | 0;
    if (x > 0) push(x - 1, y);
    if (x < S - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < S - 1) push(x, y + 1);
  }
  // Dilate background by 1px at 4x resolution (0.25 cell) to strip anti-aliased orange rim pixels from hair/face edges.
  const cleanBg = new Uint8Array(reach);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const k = y * S + x;
      if ((x > 0 && reach[k - 1]) || (x < S - 1 && reach[k + 1]) || (y > 0 && reach[k - S]) || (y < S - 1 && reach[k + S])) {
        cleanBg[k] = 1;
      }
    }
  }

  let cells = [];
  const B = S / FACE_N;
  for (let cy = 0; cy < FACE_N; cy++) {
    for (let cx = 0; cx < FACE_N; cx++) {
      let bg = 0, lum = 0, fg = 0;
      for (let y = 0; y < B; y++) {
        for (let x = 0; x < B; x++) {
          const k = (cy * B + y) * S + cx * B + x;
          if (cleanBg[k]) bg++;
          else { lum += lumFull[k]; fg++; }
        }
      }
      cells.push(bg > (B * B) / 2 || fg === 0 ? null : lum / fg);
    }
  }

  // Remove stray 1-cell protrusions (e.g. single pixels sticking out over the head or border).
  const despeckled = cells.slice();
  for (let cy = 0; cy < FACE_N; cy++) {
    for (let cx = 0; cx < FACE_N; cx++) {
      const idx = cy * FACE_N + cx;
      if (cells[idx] === null) continue;
      let neighbors = 0;
      if (cx > 0 && cells[idx - 1] !== null) neighbors++;
      if (cx < FACE_N - 1 && cells[idx + 1] !== null) neighbors++;
      if (cy > 0 && cells[idx - FACE_N] !== null) neighbors++;
      if (cy < FACE_N - 1 && cells[idx + FACE_N] !== null) neighbors++;
      if (neighbors < 1) despeckled[idx] = null;
    }
  }
  cells = despeckled;

  // Keep only the largest connected blob (the subject); drops stray cells like corner specks.
  const comp = new Int32Array(cells.length).fill(-1);
  let best = -1, bestSize = 0, id = 0;
  for (let s0 = 0; s0 < cells.length; s0++) {
    if (cells[s0] === null || comp[s0] !== -1) continue;
    const st = [s0]; comp[s0] = id; let size = 0;
    while (st.length) {
      const k = st.pop(); size++;
      const x = k % FACE_N, y = (k / FACE_N) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= FACE_N || ny >= FACE_N) continue;
        const nk = ny * FACE_N + nx;
        if (cells[nk] !== null && comp[nk] === -1) { comp[nk] = id; st.push(nk); }
      }
    }
    if (size > bestSize) { bestSize = size; best = id; }
    id++;
  }
  cells = cells.map((c, i) => (comp[i] === best ? c : null));

  // Contrast stretch over face cells only.
  const vals = cells.filter((c) => c !== null).sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.02)];
  const hi = vals[Math.floor(vals.length * 0.98)];
  return cells.map((c) => (c === null ? null : Math.min(1, Math.max(0, (c - lo) / (hi - lo || 1)))));
}

/** Map lightness to a shade 0..9. In light mode dark pixels get the densest shade; dark mode flips it. */
export function faceShades(cells, mode) {
  return cells.map((c) => {
    if (c === null) return null;
    const t = mode === 'light' ? 1 - c : c;
    return Math.min(FACE_SHADES - 1, Math.max(0, Math.round(t ** 0.9 * (FACE_SHADES - 1))));
  });
}

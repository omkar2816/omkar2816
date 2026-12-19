// Validates every SVG in profile/cards: well-formed XML, GitHub-safe, animated with a reduced-motion fallback.
// Also rasterises each one with sharp (librsvg) as a second parser.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'cards');
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
let failures = 0;

function wellFormed(xml) {
  const stack = [];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  let last = 0, m;
  while ((m = re.exec(xml))) {
    const between = xml.slice(last, m.index);
    if (/[<]/.test(between)) return `stray "<" near offset ${last}`;
    last = re.lastIndex;
    if (m[0].startsWith('<!--') || m[0].startsWith('<?')) continue;
    const [, close, name, , selfClose] = m;
    if (close) {
      if (stack.pop() !== name) return `mismatched </${name}> at offset ${m.index}`;
    } else if (!selfClose) stack.push(name);
  }
  if (/[<]/.test(xml.slice(last))) return 'trailing garbage';
  if (stack.length) return `unclosed <${stack.at(-1)}>`;
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;)/.test(xml)) return 'bad entity';
  return null;
}

for (const f of files) {
  const xml = await readFile(join(dir, f), 'utf8');
  const problems = [];
  const wf = wellFormed(xml);
  if (wf) problems.push('XML: ' + wf);
  if (/<script|\son\w+\s*=|javascript:/i.test(xml)) problems.push('contains script/event handler');
  if (/<foreignObject|<image\b|<use\b/i.test(xml)) problems.push('uses foreignObject/image/use');
  if (/https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(xml) || /url\((?!data:font\/woff2;base64,)/i.test(xml)) problems.push('references an outside file');
  if (/:hover|:active|:focus/.test(xml)) problems.push('uses hover/interaction CSS');
  if (!/@font-face\{font-family:'JB'[^}]*base64,/.test(xml)) problems.push('no embedded font');
  if (!/@keyframes/.test(xml)) problems.push('no CSS animation');
  if (!/prefers-reduced-motion:reduce/.test(xml)) problems.push('no reduced-motion rule');
  if (!/<title>[^<]+<\/title>/.test(xml)) problems.push('no title');
  const m = xml.match(/width="(\d+)" height="(\d+)"/);
  try {
    const meta = await sharp(Buffer.from(xml)).metadata();
    if (meta.width !== +m[1] || meta.height !== +m[2]) problems.push(`raster size ${meta.width}x${meta.height} != ${m[1]}x${m[2]}`);
    await sharp(Buffer.from(xml)).png().toBuffer();
  } catch (e) {
    problems.push('sharp could not render: ' + e.message);
  }
  if (problems.length) failures++;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${f} (${(xml.length / 1024).toFixed(1)} KB) ${problems.join(' | ')}`);
}
console.log(failures ? `\n${failures} file(s) failed.` : `\nAll ${files.length} SVGs are valid.`);
process.exit(failures ? 1 : 0);

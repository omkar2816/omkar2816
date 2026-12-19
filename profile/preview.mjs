// Local preview: serves the repo and a page showing README.md at GitHub's width in light and dark.
// Usage: node profile/preview.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? 4173);
const TYPES = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpeg': 'image/jpeg' };
const README_WIDTH = 888; // content width of a GitHub README on desktop

async function page() {
  const md = await readFile(join(root, 'README.md'), 'utf8');
  // The README is plain HTML. Resolve each <picture> to its light or dark image for the side-by-side view.
  const pick = (mode) =>
    md.replace(/<picture>[\s\S]*?<img src="([^"]+)-light\.svg"([^>]*)>\s*<\/picture>/g, (_, base, rest) => `<img src="${base}-${mode}.svg"${rest}>`).replace(/<!--[\s\S]*?-->/g, '');
  return `<!doctype html><meta charset="utf-8"><title>Profile README preview</title>
<style>
 body{margin:0;font-family:system-ui,sans-serif;background:#808080}
 .bar{position:sticky;top:0;z-index:5;background:#222;color:#fff;padding:8px 16px;display:flex;gap:8px;align-items:center;font-size:14px}
 .bar button{padding:4px 12px;border:1px solid #666;background:#333;color:#fff;border-radius:6px;cursor:pointer}
 .bar button.on{background:#EA580C;border-color:#EA580C}
 .wrap{display:flex;flex-wrap:wrap;gap:24px;justify-content:center;padding:24px}
 .pane{width:${README_WIDTH + 64}px;box-sizing:border-box;padding:32px;border-radius:8px;font-family:-apple-system,"Segoe UI",sans-serif}
 .pane h3{margin:0 0 16px;font:600 13px system-ui;opacity:.6}
 .light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#e6edf3}
 .md{width:${README_WIDTH}px}.md p{margin:0 0 16px;font-size:16px;line-height:1.5}.md img{max-width:100%}
</style>
<div class="bar">Preview at ${README_WIDTH}px (GitHub README width):
 <button data-v="both" class="on">Both</button><button data-v="light">Light</button><button data-v="dark">Dark</button>
 <span style="margin-left:auto;opacity:.6">Open the README as GitHub would: <a style="color:#fbbf24" href="/system.html">follows your OS theme</a></span></div>
<div class="wrap">
 <section class="pane light" id="light"><h3>LIGHT</h3><div class="md">${pick('light')}</div></section>
 <section class="pane dark" id="dark"><h3>DARK</h3><div class="md">${pick('dark')}</div></section>
</div>
<script>document.querySelectorAll('.bar button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.bar button').forEach(x=>x.classList.toggle('on',x===b));
 for(const m of ['light','dark'])document.getElementById(m).style.display=(b.dataset.v==='both'||b.dataset.v===m)?'':'none'})</script>`;
}

async function systemPage() {
  const md = await readFile(join(root, 'README.md'), 'utf8');
  return `<!doctype html><meta charset="utf-8"><title>README (system theme)</title><meta name="color-scheme" content="light dark">
<style>body{margin:0;padding:32px;font-family:system-ui;background:Canvas;color:CanvasText}.md{width:${README_WIDTH}px;margin:auto}.md p{margin:0 0 16px;font-size:16px;line-height:1.5}</style>
<div class="md">${md}</div>`;
}

const server = createServer(async (req, res) => {
  // Build the whole response first; only then send headers, so a failure can still become a clean 404.
  let status = 200, type = TYPES['.html'], body;
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/' || url === '/index.html') body = await page();
    else if (url === '/system.html') body = await systemPage();
    else {
      const file = join(root, normalize(url));
      if (!file.startsWith(root)) {
        status = 403;
        body = 'forbidden';
      } else {
        type = TYPES[extname(file)] ?? 'application/octet-stream';
        body = await readFile(file);
      }
    }
  } catch {
    status = 404;
    type = 'text/plain';
    body = 'not found';
  }
  res.writeHead(status, { 'Content-Type': type }).end(body);
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. If preview.mjs is already running, refresh http://localhost:${port}/ or run: node profile/preview.mjs ${port + 1}`);
    process.exit(1);
  }
  throw err;
});
server.listen(port, () => console.log(`Preview: http://localhost:${port}/`));

// Asset bytes + link check, no rebuilds: node measure-assets.mjs
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const candidates = [
  { name: 'starlight', dist: 'starlight/dist', page: 'track/quickstart/index.html' },
  { name: 'vitepress', dist: 'vitepress/docs/.vitepress/dist', page: 'track/quickstart.html' },
  { name: 'fumadocs', dist: 'fumadocs/out', page: 'docs/track/quickstart.html' },
];

function walkHtml(d, acc = []) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.isDirectory()) walkHtml(join(d, e.name), acc);
    else if (e.name.endsWith('.html')) acc.push(join(d, e.name));
  }
  return acc;
}

const out = {};
for (const c of candidates) {
  const base = join(root, c.dist);
  const htmlFile = join(base, c.page);
  const html = readFileSync(htmlFile, 'utf8');
  let js = 0, css = 0, inlineJs = 0;
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
    const clean = m[1].split('?')[0].replace(/^\//, '');
    const f = join(base, clean);
    if (existsSync(f)) js += statSync(f).size;
  }
  for (const m of html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"|<link[^>]+href="([^"]+)"[^>]+rel="modulepreload"/g)) {
    const clean = (m[1] || m[2]).split('?')[0].replace(/^\//, '');
    const f = join(base, clean);
    if (existsSync(f)) js += statSync(f).size;
  }
  for (const m of html.matchAll(/<script(?![^>]+src)[^>]*>([\s\S]*?)<\/script>/g)) inlineJs += m[1].length;
  for (const m of html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)) {
    const clean = m[1].split('?')[0].replace(/^\//, '');
    const f = join(base, clean);
    if (existsSync(f)) css += statSync(f).size;
  }
  // link check across the whole dist
  let dead = 0, total = 0;
  const seenDead = new Set();
  for (const page of walkHtml(base)) {
    if (page.includes('__next') || page.includes('_tree')) continue;
    const h = readFileSync(page, 'utf8');
    for (const m of h.matchAll(/href="([^"]+)"/g)) {
      let href = m[1].split('#')[0].split('?')[0];
      if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('//') || href.startsWith('data:')) continue;
      if (!href.startsWith('/')) continue;
      total++;
      const asDir = join(base, href, 'index.html');
      const asFile = join(base, href.replace(/\/$/, '') + '.html');
      const asRaw = join(base, href);
      if (!existsSync(asDir) && !existsSync(asFile) && !(existsSync(asRaw) && statSync(asRaw).isFile())) {
        if (!seenDead.has(href)) { seenDead.add(href); dead++; }
      }
    }
  }
  out[c.name] = { jsBytes: js, cssBytes: css, inlineJsBytes: inlineJs, deadInternalLinks: dead, internalLinksChecked: total };
  console.error(c.name, JSON.stringify(out[c.name]));
}
writeFileSync(join(root, 'measure-assets.json'), JSON.stringify(out, null, 1));

// Measurement harness for the docs-site race. Repeatable: node measure.mjs
// Assumes each candidate is installed; builds are timed here.
import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const PAGE = 'track/quickstart'; // the same content page in every build

const candidates = [
  { name: 'starlight', dir: 'starlight', buildCmd: 'bunx astro build', dist: 'dist', pageHtml: `dist/${PAGE}/index.html`, caches: ['node_modules/.vite', '.astro', 'dist'] },
  { name: 'vitepress', dir: 'vitepress', buildCmd: 'bunx vitepress build docs', dist: 'docs/.vitepress/dist', pageHtml: `docs/.vitepress/dist/${PAGE}.html`, caches: ['docs/.vitepress/cache', 'docs/.vitepress/dist'] },
  { name: 'fumadocs', dir: 'fumadocs', buildCmd: 'bunx next build', dist: 'out', pageHtml: `out/docs/${PAGE}.html`, caches: ['.next', 'out'] },
];

function timeBuild(dir, cmd) {
  const t0 = performance.now();
  const r = spawnSync(cmd, { cwd: join(root, dir), shell: true, encoding: 'utf8', timeout: 480_000, env: { ...process.env, PATH: `${process.env.HOME}/.bun/bin:${process.env.PATH}` } });
  const ms = performance.now() - t0;
  return { ms: Math.round(ms), ok: r.status === 0, tail: (r.stderr || r.stdout || '').slice(-400) };
}

function pageAssets(htmlPath, distDir) {
  const html = readFileSync(join(root, htmlPath), 'utf8');
  const refs = new Set();
  for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)) refs.add(m[1]);
  let js = 0, css = 0, missing = [];
  const base = join(root, distDir);
  for (const ref of refs) {
    const clean = ref.split('?')[0];
    const rel = clean.startsWith('/') ? clean.slice(1) : join(dirname(htmlPath.replace(/^[^/]+\//, '')), clean);
    const p = join(base, clean.replace(/^\//, '').replace(/^\.\//, ''));
    const alt = join(base, clean.replace(/^(\.\.\/)+/, ''));
    const file = existsSync(p) ? p : existsSync(alt) ? alt : null;
    if (!file) { missing.push(clean); continue; }
    const size = statSync(file).size;
    if (clean.endsWith('.css')) css += size; else js += size;
  }
  return { jsBytes: js, cssBytes: css, refs: refs.size, missing };
}

function countPackages(dir) {
  const nm = join(root, dir, 'node_modules');
  if (!existsSync(nm)) return 0;
  let n = 0;
  for (const e of readdirSync(nm, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    if (e.name.startsWith('@')) {
      try { n += readdirSync(join(nm, e.name)).filter((x) => !x.startsWith('.')).length; } catch {}
    } else n += 1;
  }
  return n;
}

function ownCode(dir, files) {
  let lines = 0;
  for (const f of files) {
    const p = join(root, dir, f);
    if (existsSync(p)) lines += readFileSync(p, 'utf8').split('\n').length;
  }
  return lines;
}

function linkCheck(distDir) {
  const base = join(root, distDir);
  const pages = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name));
      else if (e.name.endsWith('.html')) pages.push(join(d, e.name));
    }
  })(base);
  let dead = 0, total = 0;
  const seen = new Set();
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    for (const m of html.matchAll(/href="([^"]+)"/g)) {
      let href = m[1].split('#')[0].split('?')[0];
      if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('#')) continue;
      if (!href.endsWith('/') && !href.includes('.')) href += '/';
      if (!href.startsWith('/')) continue; // relative asset refs vary per framework
      total++;
      const target = join(base, href, 'index.html');
      const target2 = join(base, href.replace(/\/$/, '') + '.html');
      const key = href;
      if (!existsSync(target) && !existsSync(target2) && !seen.has(key)) { seen.add(key); dead++; }
    }
  }
  return { deadInternalLinks: dead, internalLinksChecked: total };
}

const results = {};
for (const c of candidates) {
  const r = {};
  // warm build: caches as they are
  const warm = timeBuild(c.dir, c.buildCmd);
  r.buildWarmMs = warm.ms; r.buildWarmOk = warm.ok;
  // cold build: caches removed
  for (const cache of c.caches) rmSync(join(root, c.dir, cache), { recursive: true, force: true });
  const cold = timeBuild(c.dir, c.buildCmd);
  r.buildColdMs = cold.ms; r.buildColdOk = cold.ok; r.buildError = cold.ok ? null : cold.tail;
  if (existsSync(join(root, c.pageHtml))) Object.assign(r, pageAssets(c.pageHtml, c.dist));
  else r.assetsError = `no page at ${c.pageHtml}`;
  r.packages = countPackages(c.dir);
  results[c.name] = r;
  console.error(`${c.name}: cold ${r.buildColdMs}ms warm ${r.buildWarmMs}ms js ${r.jsBytes} css ${r.cssBytes} pkgs ${r.packages}`);
}
writeFileSync(join(root, 'measure-build.json'), JSON.stringify(results, null, 1));
console.log(JSON.stringify(results, null, 1));

// Browser measurements: search response time and accessibility faults, per candidate.
// Serves each dist statically and drives Chromium. node measure-browser.mjs
import { createServer } from 'node:http';
import { readFileSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { readFileSync as readAxe } from 'node:fs';

const root = dirname(fileURLToPath(import.meta.url));
const axeSource = readAxe(join(root, 'node_modules/axe-core/axe.min.js'), 'utf8');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };

function serve(dist) {
  const base = join(root, dist);
  return new Promise((resolve) => {
    const srv = createServer((req, res) => {
      let path = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = join(base, path);
      if (path.endsWith('/')) file = join(base, path, 'index.html');
      if (!existsSync(file) && !extname(path)) file = join(base, path + '.html');
      if (!existsSync(file) && !extname(path)) file = join(base, path, 'index.html');
      if (!existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

const candidates = [
  { name: 'starlight', dist: 'starlight/dist', page: '/track/quickstart/',
    searchOpen: async (page) => { await page.click('button[data-open-modal]'); },
    searchInput: 'input[type="search"], input[placeholder*="Search" i]',
    resultSel: '.pagefind-ui__result, [class*="pagefind"] li' },
  { name: 'vitepress', dist: 'vitepress/docs/.vitepress/dist', page: '/track/quickstart.html',
    searchOpen: async (page) => { await page.click('button.VPNavBarSearchButton'); },
    searchInput: 'input[placeholder*="Search" i]',
    resultSel: '.VPLocalSearchBox [id^="localsearch"] a, .VPLocalSearchBox .result, #localsearch-list a' },
  { name: 'fumadocs', dist: 'fumadocs/out', page: '/docs/track/quickstart.html',
    searchOpen: async (page) => { await page.keyboard.press('Control+k'); },
    searchInput: 'input[placeholder*="Search" i], input[type="search"]',
    resultSel: '[cmdk-item], [role="option"]' },
];

const out = {};
for (const c of candidates) {
  const srv = await serve(c.dist);
  const port = srv.address().port;
  const r = {};
  let browser;
  try {
    browser = await chromium.launch({ headless: true, executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome' });
    const page = await browser.newPage();
    // search timing
    try {
      await page.goto(`http://127.0.0.1:${port}${c.page}`, { waitUntil: 'networkidle', timeout: 30000 });
      await c.searchOpen(page);
      await page.waitForSelector(c.searchInput, { timeout: 5000 });
      const t0 = performance.now();
      await page.fill(c.searchInput, 'quickstart');
      await page.waitForSelector(c.resultSel, { timeout: 8000 });
      r.searchMs = Math.round(performance.now() - t0);
    } catch (e) { r.searchMs = null; r.searchError = String(e).slice(0, 160); }
    // accessibility
    try {
      await page.goto(`http://127.0.0.1:${port}${c.page}`, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2500);
      await page.addScriptTag({ content: axeSource });
      const axe = await page.evaluate(async () => {
        const res = await window.axe.run(document, { resultTypes: ['violations'] });
        return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
      });
      r.a11yViolations = axe;
      r.a11yFaults = axe.reduce((s, v) => s + v.nodes, 0);
    } catch (e) { r.a11yError = String(e).slice(0, 160); }
  } catch (e) { r.browserError = String(e).slice(0, 200); }
  if (browser) await browser.close();
  srv.close();
  out[c.name] = r;
  console.error(c.name, JSON.stringify(r).slice(0, 300));
}
writeFileSync(join(root, 'measure-browser.json'), JSON.stringify(out, null, 1));
console.log('done');

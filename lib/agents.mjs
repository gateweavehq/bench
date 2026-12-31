// Which browser should an agent drive? The same small site, the same work, one protocol (CDP) and one driver for all. Linux only.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import * as esbuild from "esbuild";
import { chromium } from "playwright-core";
import puppeteer from "puppeteer-core";
import { median } from "./verdict.mjs";

const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 5), PAGES = 100, TABS = 8;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (work, ms, what) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${what}: no answer in ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(t)); };

// --- the site
const react = (await esbuild.build({ stdin: { contents: `import { createRoot } from "react-dom/client"; import C from "./races/dialog/radix-ui.jsx"; createRoot(document.getElementById("app")).render(<C />);`, resolveDir: process.cwd(), loader: "jsx" }, bundle: true, minify: true, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, write: false })).outputFiles[0].text;
const html = (body) => `<!doctype html><html lang="en"><title>race</title><body>${body}</body></html>`;
const SITE = {
	"/late": html(`<main></main><script>fetch("/data").then((r) => r.json()).then((d) => { document.querySelector("main").innerHTML = "<p id=out>" + d.text + "</p>"; });</script>`),
	"/form": html(`<form method="post" action="/login"><input name="user"><input name="word" type="password"><button>Sign in</button></form>`),
	"/click": html(`<button id="b">0</button><script>let n = 0; b.addEventListener("click", () => { b.textContent = ++n; });</script>`),
	"/select": html(`<select id="s"><option value="a">A</option><option value="b">B</option></select><p id="out"></p><script>s.addEventListener("change", () => { out.textContent = s.value; });</script>`),
	"/shadow": html(`<x-box></x-box><p id="out"></p><script>customElements.define("x-box", class extends HTMLElement { connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<button>Go</button>"; this.shadowRoot.querySelector("button").onclick = () => { out.textContent = "went"; }; } });</script>`),
	"/frame": html(`<iframe src="/inside"></iframe>`),
	"/inside": html(`<p id="out">inside</p>`),
	"/store": html(`<p id="out"></p><script>const n = Number(localStorage.getItem("n") ?? 0) + 1; localStorage.setItem("n", n); out.textContent = n;</script>`),
	"/css": html(`<link rel="stylesheet" href="/style.css"><p id="gone">hidden</p>`),
	"/red": html(`<style>html,body{margin:0;background:#f00}</style>`),
	"/react": html(`<div id="app"></div><script src="/react.js"></script>`),
};
const server = createServer((q, a) => {
	const path = q.url.split("?")[0];
	const send = (type, text, more = {}) => { a.writeHead(200, { "content-type": type, ...more }); a.end(text); };
	if (path === "/data") return send("application/json", JSON.stringify({ text: "late text" }));
	if (path === "/style.css") return send("text/css", "#gone{display:none}");
	if (path === "/react.js") return send("text/javascript", react);
	if (path === "/login") { let body = ""; q.on("data", (c) => { body += c; }); q.on("end", () => { a.writeHead(303, { location: "/me", ...(body === "user=ada&word=secret" && { "set-cookie": "who=ada; Path=/; HttpOnly" }) }); a.end(); }); return; }
	if (path === "/me") return send("text/html", html(`<p id="out">${/who=ada/.test(q.headers.cookie ?? "") ? "Hello ada" : "Nobody"}</p>`));
	if (SITE[path]) send("text/html", SITE[path]);
	else { a.writeHead(404); a.end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const HOME = `http://127.0.0.1:${server.address().port}`;

// --- what an agent has to be able to do
// "mutation", because the usual way asks once per painted frame, and Chrome paints no frames for a tab in the background.
const text = (page, at, value) => page.waitForFunction((s, v) => document.querySelector(s)?.textContent === v, { timeout: 4000, polling: "mutation" }, at, value);
const CHECKS = {
	"read text that a script loads": async (p) => { await p.goto(`${HOME}/late`); await text(p, "#out", "late text"); },
	"sign in with a form": async (p) => { await p.goto(`${HOME}/form`); await p.type("[name=user]", "ada"); await p.type("[name=word]", "secret"); await Promise.all([p.waitForNavigation({ timeout: 4000 }), p.click("button")]); await text(p, "#out", "Hello ada"); },
	"press a button": async (p) => { await p.goto(`${HOME}/click`); await p.click("#b"); await text(p, "#b", "1"); },
	"choose from a list": async (p) => { await p.goto(`${HOME}/select`); await p.select("#s", "b"); await text(p, "#out", "b"); },
	"press a button in a web component": async (p) => { await p.goto(`${HOME}/shadow`); await (await p.waitForSelector("x-box >>> button", { timeout: 4000 })).click(); await text(p, "#out", "went"); },
	"read a page inside a page": async (p) => { await p.goto(`${HOME}/frame`); const f = await p.waitForFrame((x) => x.url().endsWith("/inside"), { timeout: 4000 }); await f.waitForSelector("#out", { timeout: 4000 }); },
	"remember between two pages": async (p) => { await p.goto(`${HOME}/store`); await text(p, "#out", "1"); await p.goto(`${HOME}/store?2`); await text(p, "#out", "2"); },
	"know what a style sheet hides": async (p) => { await p.goto(`${HOME}/css`); if ((await p.$eval("#gone", (e) => getComputedStyle(e).display)) !== "none") throw new Error("reads hidden text as visible"); },
	"take a picture": async (p) => {
		await p.goto(`${HOME}/red`); const png = Buffer.from(await p.screenshot({ type: "png" })), parts = [];
		for (let i = 8; i < png.length; i += 12 + png.readUInt32BE(i)) if (png.toString("latin1", i + 4, i + 8) === "IDAT") parts.push(png.subarray(i + 8, i + 8 + png.readUInt32BE(i)));
		const [, r, g] = inflateSync(Buffer.concat(parts)); if (r < 200 || g > 60) throw new Error("the picture is not of the page");
	},
	"use a dialog made with React": async (p) => { await p.goto(`${HOME}/react`); await (await p.waitForSelector("#app button", { timeout: 4000 })).click(); await p.waitForSelector("[role=dialog]", { visible: true, timeout: 4000 }); },
};

// --- the browsers
const list = JSON.parse(readFileSync(".browsers/list.json", "utf8"));
const CHROME = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const chromeLike = (path) => (port, dir) => [path, ["--headless=new", "--no-sandbox", "--no-first-run", "--disable-dev-shm-usage", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", `--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, "about:blank"]];
const BROWSERS = {
	chrome: { version: execFileSync(CHROME, ["--version"], { encoding: "utf8" }).trim(), command: chromeLike(CHROME) },
	clearcote: { version: list.clearcote.version, command: chromeLike(list.clearcote.path) },
	lightpanda: { version: list.lightpanda.version, command: (port) => [list.lightpanda.path, ["serve", "--host", "127.0.0.1", "--port", `${port}`]] },
	obscura: { version: list.obscura.version, command: (port) => [list.obscura.path, ["serve", "--port", `${port}`, "--allow-private-network"]] },
};

/** Memory of a process and all its children in MB. Pss shares common pages out, so Chrome's many processes are not counted twice. */
function memory(root) {
	const parent = new Map();
	for (const pid of readdirSync("/proc").filter((d) => /^\d+$/.test(d))) try { parent.set(Number(pid), Number(readFileSync(`/proc/${pid}/stat`, "utf8").split(") ").at(-1).split(" ")[1])); } catch { /* it has ended */ }
	const mine = (pid) => { while (pid > 1) { if (pid === root) return true; pid = parent.get(pid) ?? 0; } return false; };
	let kb = 0;
	for (const pid of parent.keys()) if (mine(pid)) try { kb += Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/smaps_rollup`, "utf8"))?.[1] ?? 0); } catch { /* it has ended */ }
	return kb / 1024;
}

let next = 9300;
async function start(command) {
	const port = next++, dir = mkdtempSync(join(tmpdir(), "race-")), [path, args] = command(port, dir), t = performance.now();
	const child = spawn(path, args, { detached: true, stdio: ["ignore", "ignore", "pipe"], env: { PATH: process.env.PATH, HOME: dir, LIGHTPANDA_DISABLE_TELEMETRY: "true" } });
	let said = ""; child.stderr.on("data", (d) => { said = (said + d).slice(-400); }); child.on("error", (e) => { said += e; });
	const stop = async () => { try { if (child.pid) process.kill(-child.pid, "SIGKILL"); } catch { /* it has ended */ } await wait(150); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); };
	for (;;) {
		if (child.exitCode !== null || performance.now() - t > 20000) { await stop(); throw new Error(`does not start: ${said.replace(/\s+/g, " ").slice(-160)}`); }
		let url;
		try { url = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl; } catch { await wait(10); continue; }
		return { pid: child.pid, url: url ?? `ws://127.0.0.1:${port}`, t, stop };
	}
}
const connect = (url) => within(puppeteer.connect({ browserWSEndpoint: url, defaultViewport: null, protocolTimeout: 8000 }), 8000, "connect");

const names = Object.keys(BROWSERS), seen = Object.fromEntries(names.map((n) => [n, { start: [], pages: [], memory: [], missing: [], problem: null }]));
for (const name of names) for (const [what, check] of Object.entries(CHECKS)) {
	let run;
	try {
		run = await start(BROWSERS[name].command);
		const browser = await connect(run.url), context = await browser.createBrowserContext(), page = await context.newPage();
		await within(check(page), 12000, what);
	} catch (e) { seen[name].missing.push({ what, why: `${e.message ?? e}`.split("\n")[0].slice(0, 160) }); }
	await run?.stop();
}
for (let round = 0; round < ROUNDS; round++) for (const name of round % 2 ? [...names].reverse() : names) {
	let run;
	try {
		run = await start(BROWSERS[name].command);
		const browser = await connect(run.url), first = await (await browser.createBrowserContext()).newPage();
		await first.goto(`${HOME}/late`); await text(first, "#out", "late text");
		seen[name].start.push(performance.now() - run.t);
		let left = PAGES;
		const t = performance.now();
		// Lightpanda gives one page to a connection, so there every tab gets its own. The others share one: a driver's connection
		// watches every tab of the browser, and eight of them would each watch all eight tabs.
		await within(Promise.all(Array.from({ length: TABS }, async () => { const b = name === "lightpanda" ? await connect(run.url) : browser, p = await (await b.createBrowserContext()).newPage(); while (left-- > 0) { await p.goto(`${HOME}/late`); await text(p, "#out", "late text"); } })), 60000, `${PAGES} pages`);
		seen[name].pages.push(PAGES / ((performance.now() - t) / 1000));
		// After the clock has stopped, with all tabs still open: reading it during the run took the time away from the driver.
		seen[name].memory.push(memory(run.pid));
	} catch (e) { seen[name].problem = `${e.message ?? e}`.split("\n")[0].slice(0, 160); }
	await run?.stop();
}

// --- the drivers, in the same Chrome: sign in, press, choose
const DRIVERS = {
	"playwright-core": async (url) => { const b = await chromium.connectOverCDP(url); const p = await (await b.newContext()).newPage(); return { p, choose: (v) => p.selectOption("#s", v), type: (at, v) => p.fill(at, v), read: (at) => p.textContent(at), leave: () => p.waitForURL("**/me") }; },
	"puppeteer-core": async (url) => { const b = await connect(url); const p = await (await b.createBrowserContext()).newPage(); return { p, choose: (v) => p.select("#s", v), type: (at, v) => p.locator(at).fill(v), read: (at) => p.$eval(at, (e) => e.textContent), leave: () => p.waitForNavigation() }; },
};
const drivers = Object.fromEntries(Object.keys(DRIVERS).map((d) => [d, []]));
for (let round = 0; round < ROUNDS; round++) for (const d of round % 2 ? Object.keys(DRIVERS).reverse() : Object.keys(DRIVERS)) {
	const run = await start(BROWSERS.chrome.command);
	try {
		const x = await DRIVERS[d](run.url), t = performance.now();
		for (let i = 0; i < 20; i++) {
			await x.p.goto(`${HOME}/form`); await x.type("[name=user]", "ada"); await x.type("[name=word]", "secret"); await Promise.all([x.leave(), x.p.click("button")]);
			if ((await x.read("#out")) !== "Hello ada") throw new Error(`${d}: not signed in`);
			await x.p.goto(`${HOME}/select`); await x.choose("b"); if ((await x.read("#out")) !== "b") throw new Error(`${d}: not chosen`);
		}
		drivers[d].push((performance.now() - t) / 20);
	} finally { await run.stop(); }
}
server.close();

const r1 = (l) => (l.length ? Math.round(median(l) * 10) / 10 : null), total = Object.keys(CHECKS).length;
const candidates = names.map((n) => ({ name: n, version: BROWSERS[n].version, can: total - seen[n].missing.length, of: total, start: r1(seen[n].start), pages: r1(seen[n].pages), memory: r1(seen[n].memory), problem: seen[n].problem, missing: seen[n].missing })).sort((a, b) => b.can - a.can || a.memory - b.memory);
const version = (p) => JSON.parse(readFileSync(`node_modules/${p}/package.json`, "utf8")).version;
writeFileSync("results/agent-browsers.json", `${JSON.stringify({ race: "agent-browsers", kind: "agent-browser", title: "A browser for an agent to drive", measured: new Date().toISOString().slice(0, 10), machine: `${cpus()[0].model.trim()}, ${process.platform}, Node ${process.versions.node}`, rounds: ROUNDS, pages: PAGES, tabs: TABS, driver: `puppeteer-core ${version("puppeteer-core")}`, checks: Object.keys(CHECKS), candidates, drivers: Object.entries(drivers).map(([name, l]) => ({ name, version: version(name), time: r1(l) })) }, null, 2)}\n`);
for (const c of candidates) { console.log(`${c.name.padEnd(12)}${c.can}/${c.of}  start ${c.start} ms  ${c.pages} pages/s  ${c.memory} MB  ${c.problem ?? ""}`); for (const m of c.missing) console.log(`    cannot ${m.what}: ${m.why}`); }
for (const [d, l] of Object.entries(drivers)) console.log(`${d}: ${r1(l)} ms for one round of work`);
if (candidates.find((c) => c.name === "chrome").can !== total) { console.error("Chrome itself fails a check, so the check is wrong."); process.exitCode = 1; }
process.exit();

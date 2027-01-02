// Which browser should our own tests run in? The same small site and the same twelve jobs for all, driven by Playwright. Linux only.
// node lib/test-browsers.mjs : loads every browser into a fresh folder first, as a new test machine has to. Lightpanda and Obscura come
// from lib/get-browsers.mjs, and are left out when .browsers/list.json is missing.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { availableParallelism, cpus, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { chromium, firefox, webkit } from "playwright-core";
import { median } from "./verdict.mjs";

const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 5), TESTS = 80;
const html = (body) => `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>race</title><body>${body}</body></html>`;
const SITE = {
	"/late": html(`<main></main><script>fetch("/data").then((r) => r.json()).then((d) => { document.querySelector("main").innerHTML = "<p id=out>" + d.text + "</p>"; });</script>`),
	"/form": html(`<form method="post" action="/login"><label>User <input name="user"></label><label>Word <input name="word" type="password"></label><button>Sign in</button></form>`),
	"/select": html(`<label>Pick <select id="s"><option value="a">A</option><option value="b">B</option></select></label><p id="out"></p><script>s.addEventListener("change", () => { out.textContent = s.value; });</script>`),
	"/dialog": html(`<button id="open">Open</button><button id="behind">Behind</button><dialog aria-labelledby="t"><h2 id="t">Cancel?</h2><button>Keep</button></dialog><script>open.onclick = () => document.querySelector("dialog").showModal(); document.getElementById("open").onclick = open.onclick;</script>`),
	"/frame": html(`<iframe src="/inside"></iframe>`),
	"/inside": html(`<p id="out">inside</p>`),
	"/css": html(`<style>#gone{display:none}#wide{width:100%}@media(max-width:500px){#phone{color:rgb(1, 2, 3)}}</style><p id="gone">hidden</p><p id="wide">wide</p><p id="phone">phone</p>`),
	"/red": html(`<style>html,body{margin:0;background:#f00}</style>`),
	"/file": html(`<a href="/report.csv" download>Report</a>`),
	"/strict": html(`<p id="out">safe</p><script>out.textContent = "ran"</script>`),
	"/store": html(`<p id="out"></p><script>const n = Number(localStorage.getItem("n") ?? 0) + 1; localStorage.setItem("n", n); out.textContent = n;</script>`),
};
const server = createServer((q, a) => {
	const path = q.url.split("?")[0], send = (type, text, more = {}) => { a.writeHead(200, { "content-type": type, ...more }); a.end(text); };
	if (path === "/data") return send("application/json", JSON.stringify({ text: "late text" }));
	if (path === "/report.csv") return send("text/csv", "a,b\n1,2\n", { "content-disposition": "attachment; filename=report.csv" });
	if (path === "/login") { let body = ""; q.on("data", (c) => { body += c; }); q.on("end", () => { a.writeHead(303, { location: "/me", ...(body === "user=ada&word=secret" && { "set-cookie": "who=ada; Path=/; HttpOnly" }) }); a.end(); }); return; }
	if (path === "/me") return send("text/html", html(`<p id="out">${/who=ada/.test(q.headers.cookie ?? "") ? "Hello ada" : "Nobody"}</p>`));
	if (path === "/strict") return send("text/html", SITE[path], { "content-security-policy": "script-src 'none'" });
	if (SITE[path]) return send("text/html", SITE[path]);
	a.writeHead(404); a.end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const HOME = `http://127.0.0.1:${server.address().port}`;

const must = (ok, why) => { if (!ok) throw new Error(why); };
const text = async (p, at, want) => { const seen = await p.locator(at).textContent(); must(seen === want, `read ${JSON.stringify(seen)}`); };
async function signIn(p) { await p.goto(`${HOME}/form`); await p.getByLabel("User").fill("ada"); await p.getByLabel("Word").fill("secret"); await p.getByRole("button", { name: "Sign in" }).click(); await p.waitForURL("**/me"); await text(p, "#out", "Hello ada"); }
const CHECKS = {
	"read text that a script loads": async (p) => { await p.goto(`${HOME}/late`); await text(p, "#out", "late text"); },
	"sign in, finding fields by their labels": signIn,
	"choose from a list": async (p) => { await p.goto(`${HOME}/select`); await p.getByLabel("Pick").selectOption("b"); await text(p, "#out", "b"); },
	"keep a visitor inside an open dialog": async (p) => { await p.goto(`${HOME}/dialog`); await p.locator("#open").click(); await p.getByRole("dialog", { name: "Cancel?" }).waitFor(); const on = await p.evaluate(() => { document.getElementById("behind").focus(); return document.activeElement.id; }); must(on !== "behind", "the page behind takes the focus"); await p.keyboard.press("Escape"); await p.getByRole("dialog").waitFor({ state: "hidden" }); },
	"read a page inside a page": async (p) => { await p.goto(`${HOME}/frame`); must((await p.frameLocator("iframe").locator("#out").textContent()) === "inside", "wrong text"); },
	"know what a style sheet hides, and how wide a box is": async (p) => { await p.goto(`${HOME}/css`); must(!(await p.locator("#gone").isVisible()), "sees hidden text"); const box = await p.locator("#wide").boundingBox(), view = await p.evaluate(() => innerWidth); must(box && box.width > view * 0.8 && box.width <= view, `a box of ${box?.width} in a window of ${view}`); },
	"be a phone": async (p, b) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); const q = await c.newPage(); await q.goto(`${HOME}/css`); must((await q.locator("#phone").evaluate((e) => getComputedStyle(e).color)) === "rgb(1, 2, 3)", "ignores the width"); await q.locator("#phone").tap(); await c.close(); },
	"take a picture": async (p) => { await p.goto(`${HOME}/red`); const png = await p.screenshot(); must(png.length > 200, "an empty picture"); const colour = await p.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas").getContext("2d"); c.drawImage(i, 0, 0); return [...c.getImageData(5, 5, 1, 1).data]; }, `data:image/png;base64,${png.toString("base64")}`); must(colour[0] > 200 && colour[1] < 60, `the picture is ${colour}`); },
	"answer in place of the server": async (p) => { await p.route("**/data", (r) => r.fulfill({ json: { text: "ours" } })); await p.goto(`${HOME}/late`); await text(p, "#out", "ours"); },
	"save a file": async (p) => { await p.goto(`${HOME}/file`); const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("link").click()]); must(readFileSync(await d.path(), "utf8").startsWith("a,b"), "wrong file"); },
	"keep the page's security policy": async (p) => { await p.goto(`${HOME}/strict`); await text(p, "#out", "safe"); },
	"keep two visitors apart": async (p, b) => { await p.goto(`${HOME}/store`); await text(p, "#out", "1"); const c = await b.newContext(); const q = await c.newPage(); await q.goto(`${HOME}/store`); await text(q, "#out", "1"); await c.close(); },
};

const megabytes = (dir) => { let n = 0; for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) if (f.isFile()) n += statSync(join(f.parentPath, f.name)).size; return Math.round(n / 1e6); };
/** Loads a browser into an empty folder, as a new machine does. */
function load(...what) {
	const dir = mkdtempSync(join(tmpdir(), "browser-")), t = performance.now();
	execFileSync(process.execPath, ["node_modules/playwright-core/cli.js", "install", ...what], { env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: dir }, stdio: "ignore" });
	const seconds = (performance.now() - t) / 1000;
	const find = (part, program) => { for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) if (f.isFile() && f.parentPath.includes(part) && program.test(f.name)) return join(f.parentPath, f.name); };
	return { dir, seconds, size: megabytes(dir), find };
}
let port = 9400;
/** A browser that is not Playwright's own: started by hand, then driven over Chrome's protocol. */
const foreign = (path, args) => async () => {
	const at = port++, child = spawn(path, args(at), { stdio: "ignore", env: { PATH: process.env.PATH, HOME: tmpdir(), LIGHTPANDA_DISABLE_TELEMETRY: "true" } });
	for (const end = Date.now() + 10_000; ;) { try { await fetch(`http://127.0.0.1:${at}/json/version`); break; } catch { if (Date.now() > end) { child.kill("SIGKILL"); throw new Error("does not start"); } await new Promise((r) => setTimeout(r, 10)); } }
	try { const b = await chromium.connectOverCDP(`http://127.0.0.1:${at}`, { timeout: 8000 }); return { b, stop: async () => { await b.close().catch(() => {}); child.kill("SIGKILL"); } }; } catch (e) { child.kill("SIGKILL"); throw e; }
};
const own = (type, options) => async () => { const b = await type.launch(options); return { b, stop: () => b.close() }; };

const loaded = { small: load("--only-shell", "chromium"), both: load("chromium"), firefox: load("firefox"), webkit: load("webkit") };
const BROWSERS = {
	"chromium, small one only": { from: loaded.small, start: own(chromium, { executablePath: loaded.small.find("headless_shell", /^(chrome-)?headless[-_]shell$/) }) },
	"chromium, whole": { from: loaded.both, start: own(chromium, { executablePath: loaded.both.find(`${join(loaded.both.dir, "chromium-")}`, /^chrome$/), args: ["--headless=new"] }) },
	firefox: { from: loaded.firefox, start: own(firefox, { executablePath: loaded.firefox.find("firefox-", /^firefox$/) }) },
	webkit: { from: loaded.webkit, start: own(webkit, { executablePath: loaded.webkit.find("webkit", /^pw_run\.sh$/) }) },
};
if (existsSync(".browsers/list.json")) {
	const list = JSON.parse(readFileSync(".browsers/list.json", "utf8")), from = (x) => ({ seconds: null, size: Math.round(statSync(x.path).size / 1e6) });
	BROWSERS.obscura = { version: list.obscura.version, from: from(list.obscura), start: foreign(resolve(list.obscura.path), (p) => ["serve", "--port", `${p}`, "--allow-private-network"]) };
	BROWSERS.lightpanda = { version: list.lightpanda.version, from: from(list.lightpanda), start: foreign(resolve(list.lightpanda.path), (p) => ["serve", "--host", "127.0.0.1", "--port", `${p}`]) };
}

const within = (work, ms) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error(`no answer in ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(t)); };
const short = (e) => stripVTControlCharacters(`${e.message ?? e}`).split("\n")[0].slice(0, 140);
const names = Object.keys(BROWSERS), seen = Object.fromEntries(names.map((n) => [n, { missing: [], start: [], suite: {}, problem: null }]));
for (const name of names) for (const [what, check] of Object.entries(CHECKS)) {
	let run;
	try { run = await BROWSERS[name].start(); BROWSERS[name].version ??= run.b.version(); const c = await run.b.newContext(); c.setDefaultTimeout(4000); await within((async () => check(await c.newPage(), run.b))(), 9000); } catch (e) { seen[name].missing.push({ what, why: short(e) }); }
	await within(Promise.resolve(run?.stop()), 5000).catch(() => {});
}

// One "test" is what ours do most: a new visitor signs in, chooses and reads. So many of them run at once, each row of them in a browser of its own, as Playwright Test does.
const cores = availableParallelism(), AT_ONCE = [...new Set([1, Math.max(1, cores / 2), cores, cores * 2])];
async function suite(start, lanes) {
	let left = TESTS;
	const t = performance.now();
	await Promise.all(Array.from({ length: lanes }, async () => {
		const run = await start();
		try { while (left-- > 0) { const c = await run.b.newContext(); c.setDefaultTimeout(8000); const p = await c.newPage(); await signIn(p); await CHECKS["choose from a list"](p); await CHECKS["read text that a script loads"](p); await c.close(); } } finally { await run.stop(); }
	}));
	return performance.now() - t;
}
for (let round = 0; round < ROUNDS; round++) for (const name of round % 2 ? [...names].reverse() : names) {
	if (seen[name].missing.length) continue;
	try {
		const t = performance.now(), run = await BROWSERS[name].start(), p = await run.b.newPage();
		await CHECKS["read text that a script loads"](p);
		seen[name].start.push(performance.now() - t);
		await run.stop();
		for (const lanes of AT_ONCE) (seen[name].suite[lanes] ??= []).push(await within(suite(BROWSERS[name].start, lanes), 120_000));
	} catch (e) { seen[name].problem = short(e); }
}
server.close();
for (const { dir } of Object.values(loaded)) rmSync(dir, { recursive: true, force: true });

const total = Object.keys(CHECKS).length, whole = (l) => (l?.length ? Math.round(median(l)) : null);
const candidates = names.map((n) => ({ name: n, version: BROWSERS[n].version ?? "", can: total - seen[n].missing.length, of: total, size: BROWSERS[n].from.size, load: BROWSERS[n].from.seconds && Math.round(BROWSERS[n].from.seconds * 10) / 10, start: whole(seen[n].start), suite: Object.fromEntries(Object.entries(seen[n].suite).map(([k, l]) => [k, whole(l)])), missing: seen[n].missing, problem: seen[n].problem })).sort((a, b) => b.can - a.can || (a.suite[cores] ?? 1e9) - (b.suite[cores] ?? 1e9));
writeFileSync("results/test-browsers.json", `${JSON.stringify({ race: "test-browsers", kind: "test-browser", title: "A browser for our own tests", measured: new Date().toISOString().slice(0, 10), machine: `${cpus()[0].model.trim()}, ${cores} cores, ${process.platform}, Node ${process.versions.node}`, cores, rounds: ROUNDS, tests: TESTS, driver: `playwright-core ${JSON.parse(readFileSync("node_modules/playwright-core/package.json", "utf8")).version}`, checks: Object.keys(CHECKS), candidates }, null, "\t")}\n`);
for (const c of candidates) { console.log(`${c.name.padEnd(26)}${c.can}/${c.of}  ${c.size} MB  load ${c.load} s  start ${c.start} ms  suite ${JSON.stringify(c.suite)}  ${c.problem ?? ""}`); for (const m of c.missing) console.log(`    cannot ${m.what}: ${m.why}`); }
process.exit(candidates.find((c) => c.name.startsWith("chromium, small")).can === total ? 0 : 1);

// node lib/testing.mjs [runners|pages] : races the tools that run our tests, and the pages they test against.
// runners: what a runner must catch first, then the time to start, to run a whole suite and one file of it, and memory.
// pages: ten things a page does, in happy-dom, jsdom and a real Chromium; which answers differ from the browser's.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join, resolve } from "node:path";
import { checksFrom, measuredSuite, MISS, pageScores, runnerScores, testProposal } from "./testing-score.mjs";
import { median, noise } from "./verdict.mjs";
import runners from "../testing/runners.mjs";
import { LIB, MUST, suite, testsIn } from "../testing/suite.mjs";
import { CHECKS } from "../testing/pages.mjs";

const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 9);
// A run that is not over by then is stopped, and counts as one that did not exit within 30 s.
const LIMIT = 30_000;
const OUT = resolve(".out/testing");
const choices = JSON.parse(readFileSync("choices.json", "utf8")).choices;
const version = (name) => (existsSync(`node_modules/${name}/package.json`) ? JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8")).version : "missing");
const r1 = (v) => Math.round(v * 10) / 10;
const machine = () => `${cpus()[0].model.trim()}, ${process.platform}, Node ${process.versions.node}`;
const IMPORT = `import { ${[...LIB.matchAll(/export (?:async )?(?:const|function) (\w+)/g)].map((m) => m[1]).join(", ")} } from "./lib.mjs";\n`;

/** Writes one folder for a runner: the same bodies, with the runner's own first lines. */
function folder(where, name, files) {
	const r = runners[name];
	rmSync(where, { recursive: true, force: true });
	mkdirSync(where, { recursive: true });
	writeFileSync(join(where, "lib.mjs"), LIB);
	for (const [file, content] of Object.entries(r.config ?? {})) writeFileSync(join(where, file), content);
	for (const [file, f] of Object.entries(files)) writeFileSync(join(where, file), `${f.page ? r.page[f.page] : ""}${r.head}${IMPORT}${f.body}`);
	return Object.keys(files).sort();
}

/** The RSS of a process and all it started, from /proc: what the machine has to hold for one run. */
function treeRss(root) {
	let kids = new Map();
	for (const pid of readdirSync("/proc").filter((p) => /^\d+$/.test(p))) {
		try { const ppid = Number(readFileSync(`/proc/${pid}/stat`, "utf8").replace(/^.*\) /, "").split(" ")[1]); (kids.get(ppid) ?? kids.set(ppid, []).get(ppid)).push(Number(pid)); } catch {}
	}
	let sum = 0;
	const walk = (pid) => { try { sum += Number(readFileSync(`/proc/${pid}/statm`, "utf8").split(" ")[1]) * 4096; } catch {} for (const k of kids.get(pid) ?? []) walk(k); };
	walk(root);
	return sum;
}

/** Runs one command in a folder, as CI waits for it: from start to the end of the process, and the most memory at once. */
function run([cmd, ...args], cwd) {
	const bin = cmd.startsWith("node_modules/") ? resolve(cmd) : cmd;
	const real = args.map((a) => (a.startsWith("node_modules/") ? resolve(a) : a));
	return new Promise((done) => {
		const start = performance.now();
		const child = spawn(bin, real, { cwd, env: { ...process.env, CI: "1", NO_COLOR: "1", FORCE_COLOR: "0" }, stdio: ["ignore", "pipe", "pipe"] });
		let out = "", peak = 0, hung = false;
		child.stdout.on("data", (d) => { out += d; });
		child.stderr.on("data", (d) => { out += d; });
		const poll = process.platform === "linux" ? setInterval(() => { peak = Math.max(peak, treeRss(child.pid)); }, 20) : null;
		const stop = setTimeout(() => { hung = true; child.kill("SIGKILL"); }, LIMIT);
		child.on("close", (status) => { clearInterval(poll); clearTimeout(stop); done({ ms: performance.now() - start, status, hung, out, mb: peak ? Math.round(peak / 1048576) : undefined }); });
		child.on("error", (e) => { out += String(e); });
	});
}

const said = (r) => r.out.split("\n").map((l) => l.trim()).find((l) => /error|cannot|failed|not found/i.test(l))?.slice(0, 160) ?? `exit ${r.status}`;

/** Runs a probe folder once, from a clean start, and reads the marks its tests left. */
async function probe(cmd, at) {
	for (const f of readdirSync(at).filter((f) => f.startsWith("mark-"))) rmSync(join(at, f));
	const got = await run(cmd, at);
	const marks = Object.fromEntries(readdirSync(at).filter((f) => f.startsWith("mark-")).map((f) => [f.slice(5), readFileSync(join(at, f), "utf8")]));
	return { ...got, marks, said: got.hung ? "stopped after 30 s" : said(got) };
}

async function runnersRace() {
	const names = Object.keys(runners);
	const files = suite();
	const expected = { whole: testsIn(files), one: testsIn({ one: files[Object.keys(files).find((f) => f.startsWith("plain-07"))] }), cold: 1 };
	const work = {};
	const own = (files) => Object.fromEntries(Object.entries(files).map(([f, body]) => [f, { body }]));
	for (const name of names) {
		const at = join(OUT, "runners", name);
		const list = folder(join(at, "suite"), name, files);
		folder(join(at, "cold"), name, { "one.test.mjs": { body: 'describe("one", () => { it("is one", () => eq(1, 1)); });\n' } });
		const checks = MUST.map((m) => ({ ...m, at: join(at, m.id), list: folder(join(at, m.id), name, own(m.files)), ...(m.control && { controlAt: join(at, `${m.id}-control`), controlList: folder(join(at, `${m.id}-control`), name, own(m.control)) }) }));
		work[name] = { at, list, checks, one: list.find((f) => f.startsWith("plain-07")) };
	}
	const seen = {};
	for (const name of names) {
		const r = runners[name];
		const ownVersion = name === "bun" ? (await run(["bun", "--version"], ".")).out.trim() : process.versions.node;
		seen[name] = { versions: r.package.length ? Object.fromEntries(r.package.map((p) => [p, version(p)])) : { [name]: ownVersion } };
		const whole = await run(r.run([])[0], join(work[name].at, "suite"));
		const counted = Number(r.count(whole.out));
		seen[name].tests = counted || undefined;
		seen[name].measured = measuredSuite(whole, counted);
		seen[name].suite = !seen[name].measured ? "the initial suite run was not measured" : whole.status !== 0 ? `the suite does not pass: ${said(whole)}` : counted !== expected.whole ? `ran ${counted || "an unknown number of"} of the ${expected.whole} tests` : null;
		const verdicts = {};
		for (const c of work[name].checks) {
			const got = await probe(r.run(c.list)[0], c.at);
			const control = c.control ? await probe(r.run(c.controlList)[0], c.controlAt) : undefined;
			verdicts[c.id] = c.judge(got, control);
		}
		Object.assign(seen[name], checksFrom(MUST, verdicts));
	}
	const times = Object.fromEntries(names.map((n) => [n, { cold: [], whole: [], one: [], mb: [], dropped: 0 }]));
	// A round counts only when all three runs pass and ran every test they hold.
	const complete = (r, got, n) => got.status === 0 && !got.hung && Number(r.count(got.out)) === n;
	for (let round = 0; round < ROUNDS; round++) for (const name of round % 2 ? [...names].reverse() : names) {
		if (seen[name].suite) continue;
		const r = runners[name], w = work[name];
		const cold = await run(r.run([])[0], join(w.at, "cold"));
		const whole = await run(r.run([])[0], join(w.at, "suite"));
		const one = await run(r.run([w.one])[0], join(w.at, "suite"));
		if (!complete(r, cold, expected.cold) || !complete(r, whole, expected.whole) || !complete(r, one, expected.one)) { times[name].dropped++; continue; }
		times[name].cold.push(cold.ms);
		times[name].whole.push(whole.ms);
		if (whole.mb) times[name].mb.push(whole.mb);
		times[name].one.push(one.ms);
	}
	const candidates = names.map((name) => {
		const t = times[name], s = seen[name];
		return {
			name, versions: s.versions, problem: s.suite, checks: s.checks, why: s.why,
			...(s.measured ? {} : { suiteMeasured: false }),
			tests: s.tests, files: work[name].list.length, rounds: t.whole.length, dropped: t.dropped,
			cold: t.cold.length ? r1(median(t.cold)) : undefined, whole: t.whole.length ? r1(median(t.whole)) : undefined, one: t.one.length ? r1(median(t.one)) : undefined,
			memory: t.mb.length ? median(t.mb) : undefined, noise: t.whole.length ? Math.round(noise(t.whole) * 100) / 100 : undefined,
		};
	});
	return { title: "Run our tests", kind: "test-runner", needs: MUST.map((m) => ({ id: m.id, need: m.need, hard: Boolean(m.hard) })), miss: MISS, ...runnerScores(candidates, MUST) };
}

async function pagesRace() {
	const { Window } = await import("happy-dom");
	const { JSDOM } = await import("jsdom");
	const { chromium } = await import("playwright-core");
	// The checks are code by design: each one runs in the page under test.
	// oxlint-disable-next-line no-implied-eval
	const call = (check, document, window) => { try { return JSON.stringify(new Function("document", "window", check.run)(document, window)) ?? "undefined"; } catch (e) { return `throws ${e?.name ?? "error"}`; } };
	const envs = {
		"happy-dom": { versions: { "happy-dom": version("happy-dom") }, async open() { return null; }, async answer(_, check) { const w = new Window({ url: "http://localhost/", width: 1280, height: 720 }); w.document.write(`<!doctype html><html><body>${check.html}</body></html>`); const v = call(check, w.document, w); await w.happyDOM.close(); return v; }, async close() {} },
		jsdom: { versions: { jsdom: version("jsdom") }, async open() { return null; }, async answer(_, check) { const d = new JSDOM(`<!doctype html><html><body>${check.html}</body></html>`, { url: "http://localhost/", pretendToBeVisual: true }); const v = call(check, d.window.document, d.window); d.window.close(); return v; }, async close() {} },
		chromium: {
			versions: {},
			async open() { const b = await chromium.launch({ channel: process.env.BENCH_CHROME ?? "chrome", ...(process.env.BENCH_CHROME_PATH && { executablePath: process.env.BENCH_CHROME_PATH, channel: undefined }) }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); this.versions.chromium = b.version(); return { b, p }; },
			// The checks are code by design: each one runs in the page under test.
			// oxlint-disable-next-line no-implied-eval
			async answer({ p }, check) { await p.setContent(`<!doctype html><html><body>${check.html}</body></html>`); return p.evaluate((src) => { try { return JSON.stringify(new Function("document", "window", src)(document, window)) ?? "undefined"; } catch (e) { return `throws ${e?.name ?? "error"}`; } }, check.run); },
			async close({ b }) { await b.close(); },
		},
	};
	const answers = {}, times = {};
	for (const [name, env] of Object.entries(envs)) {
		const handle = await env.open();
		answers[name] = {};
		for (const check of CHECKS) answers[name][check.id] = await env.answer(handle, check);
		times[name] = [];
		for (let round = 0; round < ROUNDS; round++) { const t = performance.now(); for (const check of CHECKS) await env.answer(handle, check); times[name].push(performance.now() - t); }
		await env.close(handle);
	}
	const candidates = Object.entries(envs).map(([name, env]) => ({ name, versions: env.versions, answers: answers[name], time: r1(median(times[name])), noise: Math.round(noise(times[name]) * 100) / 100 }));
	return { title: "A page to test against without a browser", kind: "test-page", checks: CHECKS.map((c) => ({ id: c.id, what: c.what })), ...pageScores(candidates, "chromium") };
}

const races = { runners: ["test-runners", runnersRace], pages: ["test-pages", pagesRace] };
for (const key of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(races)) {
	const [race, go] = races[key];
	const result = await go();
	const chosen = choices.find((c) => c.race === race)?.use_in_race;
	const proposal = testProposal(result, chosen);
	mkdirSync("results", { recursive: true });
	writeFileSync(`results/${race}.json`, `${JSON.stringify({ race, title: result.title, kind: result.kind, measured: new Date().toISOString().slice(0, 10), machine: machine(), rounds: ROUNDS, ...(result.needs && { needs: result.needs, miss: result.miss, inconclusive: result.inconclusive }), ...(result.checks && { checks: result.checks }), chosen, proposal, summary: result.summary, candidates: result.ranked }, null, 2)}\n`);
	console.log(`\n${race}: ${result.title}`);
	for (const c of result.ranked) console.log(`  ${String(c.score).padEnd(5)}${c.name.padEnd(11)}${c.whole !== undefined ? `whole ${c.whole} ms  one ${c.one} ms  cold ${c.cold} ms  ${c.memory} MB  ` : ""}${c.time !== undefined ? `${c.time} ms  same as the browser ${c.same}/${c.of}  ` : ""}±${c.noise ?? "-"}  ${c.problem ?? ""}`);
	console.log(`  ${result.summary}`);
	if (proposal) console.log(`  ${proposal.look ? "LOOK" : "keep"}: ${proposal.why}`);
}

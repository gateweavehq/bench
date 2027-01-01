// node lib/race.mjs [race ...] : builds every candidate the same way, runs them in turns, writes results/<race>.json
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { brotliCompressSync } from "node:zlib";
import * as esbuild from "esbuild";
import { measure } from "./browser.mjs";
import { median, noise, propose, score } from "./verdict.mjs";

const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 9);
if (!Number.isSafeInteger(ROUNDS) || ROUNDS < 1) throw new Error("BENCH_ROUNDS must be a positive integer");
const choices = JSON.parse(readFileSync("choices.json", "utf8")).choices;
const asked = process.argv.slice(2);
const packages = (source) => [...source.matchAll(/from "([^"]+)"/g)].map((m) => m[1]).filter((n) => !n.startsWith(".")).map((n) => n.split("/").slice(0, n.startsWith("@") ? 2 : 1).join("/")).filter((n) => !["react", "react-dom"].includes(n));
// The name and version of what was measured, as the package itself says them:
// an alias such as hono4 for npm:hono@4 counts as hono, because that is what it is.
const packageSelf = (name) => {
	if (!existsSync(`node_modules/${name}/package.json`)) return [name, "missing"];
	const self = JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8"));
	return [self.name ?? name, self.version ?? "missing"];
};
const facts = existsSync("results/facts.json") ? JSON.parse(readFileSync("results/facts.json", "utf8")).packages : {};

// A race whose packages need Node's own modules leaves those out of what it builds and counts.
function nodeBuild(rules) {
	return rules.platform === "node" && { platform: "node", banner: { js: 'import{createRequire}from"node:module";const require=createRequire(import.meta.url);' } };
}

// A race with a Dockerfile runs in its own container with its own run.sh, and may cost money.
for (const race of asked.length ? asked : readdirSync("races").filter((r) => !existsSync(`races/${r}/Dockerfile`) && existsSync(`races/${r}/race.mjs`))) {
	if (!existsSync(resolve("races", race, "race.mjs"))) { console.log(`${race}: no race.mjs here; this race has its own repeatable command in its README`); continue; }
	const config = pathToFileURL(resolve("races", race, "race.mjs")).href;
	const { default: rules } = await import(config);
	// The menu race times two things and asks a combobox apart, so it brings its own runner.
	if (rules.kind === "menus") { await (await import("../races/menus/runner.mjs")).run(ROUNDS); continue; }
	mkdirSync(`.out/${race}`, { recursive: true });
	const entries = [];
	for (const file of readdirSync(`races/${race}`).filter((f) => /\.jsx?$/.test(f))) {
		const name = file.replace(/\.jsx?$/, ""), path = resolve("races", race, file);
		// What a visitor downloads for it. React is on the page already, so it is left out.
		let built, broken = null;
		try { built = await esbuild.build({ entryPoints: [path], bundle: true, minify: true, format: "esm", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, write: false, platform: "browser", ...(rules.kind === "function" && { conditions: ["workerd", "worker", "import", "module"] }), ...nodeBuild(rules), external: ["react", "react-dom", "react/jsx-runtime", "react-dom/*"], logLevel: "silent" }); } catch (e) { broken = `does not build: ${e.errors?.[0]?.text ?? e}`.slice(0, 160); }
		const out = resolve(".out", race, `${name}.mjs`);
		const code = built?.outputFiles[0].contents ?? new Uint8Array();
		writeFileSync(out, code);
		const used = packages(readFileSync(path, "utf8"));
		entries.push({ name, file: path, out, broken, size: brotliCompressSync(code).length, versions: Object.fromEntries(used.map((p) => packageSelf(p))) });
	}
	let raw;
	if (rules.kind === "function") {
		raw = Object.fromEntries(entries.map((e) => [e.name, { start: [], time: [], problems: [] }]));
		for (let round = 0; round < ROUNDS; round++) for (const e of round % 2 ? [...entries].reverse() : entries) {
			if (e.broken) continue;
			let seen;
			try { seen = JSON.parse(execFileSync(process.execPath, ["--disallow-code-generation-from-strings", "lib/child.mjs", pathToFileURL(e.out).href, config], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })); } catch (x) { raw[e.name].problems = [`does not start: ${/\w*Error: .*/.exec(String(x.stderr))?.[0] ?? "no answer"}`.slice(0, 160)]; continue; }
			raw[e.name].start.push(seen.start * 1000);
			if (seen.problem) raw[e.name].problems = [seen.problem]; else raw[e.name].time.push(seen.time);
		}
	} else raw = await measure(rules.kind, entries.filter((e) => !e.broken), ROUNDS);
	const r1 = (v) => Math.round(v * 10) / 10;
	const ranked = score(entries.map((e) => {
		const r = raw[e.name] ?? { start: [], time: [], problems: [] }, stale = Object.keys(e.versions).find((p) => facts[p]?.deprecated);
		const incomplete = r.time.length !== ROUNDS || (rules.kind === "function" && r.start.length !== ROUNDS);
		const problem = e.broken ?? r.problems[0] ?? (incomplete ? "missing measurement rounds" : null) ?? (stale ? `${stale} is no longer looked after` : null);
		return { name: e.name, versions: e.versions, right: !problem, problem, size: e.size, start: r.start.length ? r1(median(r.start)) : undefined, time: r.time.length ? r1(median(r.time)) : undefined, noise: r.time.length ? Math.round(noise(r.time) * 100) / 100 : undefined, engines: r.engines && Object.fromEntries(Object.entries(r.engines).map(([k, v]) => [k, r1(median(v))])), ...(r.late && { late: median(r.late) }) };
	}));
	const chosen = choices.find((c) => c.race === race)?.use_in_race;
	const proposal = chosen ? propose(ranked, chosen) : null;
	writeFileSync(`results/${race}.json`, `${JSON.stringify({ race, title: rules.title, kind: rules.kind, measured: new Date().toISOString().slice(0, 10), machine: `${cpus()[0].model.trim()}, ${process.platform}, Node ${process.versions.node}`, rounds: ROUNDS, chosen, proposal, candidates: ranked }, null, 2)}\n`);
	console.log(`\n${race}: ${rules.title}`);
	for (const c of ranked) console.log(`  ${String(c.score).padEnd(5)}${c.name.padEnd(22)}${(c.size / 1024).toFixed(1).padStart(6)} kB  start ${String(c.start ?? "-").padStart(8)} us  time ${String(c.time ?? "-").padStart(8)} us  ±${c.noise ?? "-"}  ${c.problem ?? ""}`);
	if (proposal) console.log(`  ${proposal.look ? "LOOK" : "keep"}: ${proposal.why}`);
}

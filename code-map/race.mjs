// The whole race on public projects: node code-map/race.mjs [folder]. It fetches them and the tools, builds each index three times and writes results/code-map.json.
// Needs git, ripgrep and about 3 GB of disk and 8 GB of memory. Nothing it fetches runs an install script.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { median } from "../lib/verdict.mjs";
import { compare, ways } from "./compare.mjs";
import { measure } from "./measure.mjs";

const here = dirname(fileURLToPath(import.meta.url)), work = resolve(process.argv[2] ?? join(tmpdir(), "code-map-race")), rounds = Number(process.env.BENCH_ROUNDS ?? 3);
const TOOLS = { "@colbymchenry/codegraph": "1.6.7", "@sourcegraph/scip-typescript": "0.6.2" };
// How each project is read: its own tsconfigs, then whatever they leave out.
const PROJECTS = {
	hono: { projects: () => ["tsconfig.build.json", "tsconfig.spec.json", "adapters/aws-lambda", "adapters/cloudflare-workers", "runtime-tests/workerd"], rest: { jsx: "react-jsx" } },
	query: { projects: (files) => files.filter((f) => /^packages\/[^/]+\/tsconfig\.json$/.test(f)), rest: { jsx: "preserve", customConditions: ["@tanstack/custom-condition"] } },
};
const win = process.platform === "win32";
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: ["ignore", "ignore", "inherit"], shell: win && command === "npx", env: { ...process.env, CI: "true" } });

mkdirSync(join(work, "tools"), { recursive: true });
if (!existsSync(join(work, "tools/node_modules"))) {
	writeFileSync(join(work, "tools/package.json"), JSON.stringify({ private: true, dependencies: TOOLS }));
	// What the two depend on waits three days as well.
	writeFileSync(join(work, "tools/bunfig.toml"), "[install]\nminimumReleaseAge = 259200\nignoreScripts = true\n");
	run("bun", ["install", "--ignore-scripts"], join(work, "tools"));
}
const modules = join(work, "tools"), scip = join(modules, "node_modules/@sourcegraph/scip-typescript/dist/src/main.js");
const platform = join(modules, `node_modules/@colbymchenry/codegraph-${process.platform}-${process.arch}`);
const codegraph = {
	command: join(platform, win ? "node.exe" : "node"),
	args: ["--liftoff-only", "--disable-warning=ExperimentalWarning", "--max-semi-space-size=16", join(platform, "lib/dist/bin/codegraph.js")],
	env: { CODEGRAPH_TELEMETRY: "0", DO_NOT_TRACK: "1", CODEGRAPH_NO_DOWNLOAD: "1", HOME: join(work, "home"), USERPROFILE: join(work, "home") },
};
mkdirSync(join(work, "home"), { recursive: true });

const settings = [], builds = { codegraph: {}, ours: {} }, sizes = [];
for (const [name, how] of Object.entries(PROJECTS)) {
	const truth = join(here, "truth", `${name}.json`), { repository, commit, functions } = JSON.parse(readFileSync(truth, "utf8")), root = join(work, name);
	if (!existsSync(join(root, ".git"))) {
		mkdirSync(root, { recursive: true });
		run("git", ["init", "-q"], root);
		run("git", ["-c", "core.autocrlf=false", "fetch", "-q", "--depth", "1", repository, commit], root);
		run("git", ["-c", "core.autocrlf=false", "checkout", "-q", commit], root);
	}
	if (execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim() !== commit) throw new Error(`${name} is not at ${commit}`);
	// The packages are there for their types. CodeGraph leaves them out by itself.
	if (!existsSync(join(root, "node_modules"))) run("npx", ["-y", JSON.parse(readFileSync(join(root, "package.json"), "utf8")).packageManager.split("+")[0], "install", "--frozen-lockfile", "--ignore-scripts"], root);
	const files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8", maxBuffer: 1e8 }).split("\n");
	const map = join(work, `${name}.sqlite`), own = join(work, `${name}.json`);
	writeFileSync(own, JSON.stringify({ root, commit, projects: how.projects(files), rest: how.rest, scip, modules }));
	const seen = { codegraph: [], ours: [] };
	for (let i = 0; i < rounds; i++) {
		// The one that starts changes with every round.
		for (const way of i % 2 ? ["ours", "codegraph"] : ["codegraph", "ours"]) {
			if (way === "codegraph") rmSync(join(root, ".codegraph"), { recursive: true, force: true });
			const m = way === "ours" ? await measure(process.execPath, [join(here, "map.mjs"), "build", own, map]) : await measure(codegraph.command, [...codegraph.args, "init", "--yes", "--local-only", root], { cwd: root, env: { ...process.env, ...codegraph.env } });
			if (m.code) throw new Error(`${way} on ${name}: ${m.stderr.slice(-600)}`);
			seen[way].push(m);
			console.log(`${name} ${way}: ${m.seconds} s, ${m.peakMB} MB`);
		}
	}
	const mb = { codegraph: readdirSync(join(root, ".codegraph")).reduce((sum, f) => sum + statSync(join(root, ".codegraph", f)).size, 0) / 1e6, ours: statSync(map).size / 1e6 };
	for (const way of Object.keys(seen)) builds[way][name] = { seconds: median(seen[way].map((m) => m.seconds)), peakMB: Math.max(...seen[way].map((m) => m.peakMB)), fileMB: Math.round(mb[way] * 10) / 10 };
	sizes.push({ name, repository, commit, files: files.filter((f) => /\.[cm]?[jt]sx?$/.test(f)).length, functions: functions.length, callers: functions.reduce((sum, f) => sum + f.callers.length, 0) });
	settings.push({ name, truth, root, map, codegraph });
}

const rows = settings.flatMap((s) => compare([s]).map((r) => ({ project: s.name, ...r })));
const count = (list, key) => list.reduce((sum, r) => sum + r[key].length, 0);
const LABEL = { ripgrep: ["ripgrep for the name", execFileSync("rg", ["--version"], { encoding: "utf8" }).split(/\s+/)[1]], codegraph: ["CodeGraph", TOOLS["@colbymchenry/codegraph"]], ours: ["ours, on scip-typescript", TOOLS["@sourcegraph/scip-typescript"]] };
const candidates = Object.keys(ways).map((way) => {
	const mine = rows.filter((r) => r.way === way);
	return { name: LABEL[way][0], version: LABEL[way][1], ours: way === "ours", exact: mine.filter((r) => !r.missed.length && !r.unresolved.length && !r.wrong.length).length, silent: mine.filter((r) => r.missed.length).length, missed: count(mine, "missed"), unresolved: count(mine, "unresolved"), wrong: count(mine, "wrong"), doubtful: count(mine, "doubtful"), askMs: Math.round(median(mine.map((r) => r.ms))), builds: builds[way] ?? null };
});
const result = { race: "code-map", kind: "code-map", title: "Who calls this function?", measured: new Date().toISOString().slice(0, 10), rounds, machine: `${process.platform} ${cpus()[0]?.model.trim()}, Node ${process.versions.node}`, projects: sizes, candidates, faults: rows.filter((r) => count([r], "missed") + count([r], "unresolved") + count([r], "wrong")).map(({ project, way, name, kind, missed, unresolved, wrong }) => ({ project, way, name, kind, missed, unresolved, wrong })) };
writeFileSync(join(here, "../results/code-map.json"), `${JSON.stringify(result, null, "\t")}\n`);
for (const c of candidates) console.log(JSON.stringify(c));

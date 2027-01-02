// node lib/touched.mjs [base] : which races a change can break, as lines for a workflow. Without a base: all of them.
// What is not known to be harmless counts for every race, so a new kind of file is never left out.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { racesHere } from "./races.mjs";

/** Read by people, by other programs of this repository or by GitHub, and never by a race. */
const HARMLESS = /\.md$|^results\/(?!facts\.json$)|^code-map\/|^\.github\/(?!workflows\/check\.yml$)|^(LICENSE|providers\.json|files-exceptions\.txt|\.gitignore|\.oxlintrc\.json)$/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The files a set of files names in quotes, and those they name: what a run of the first ones can load. */
export function reach(files, read, own = () => true) {
	const seen = new Set(files);
	for (const file of seen) {
		for (const [, name] of (read(file) ?? "").matchAll(/["'`]((?:\.\.?\/|lib\/|testing\/)[\w./-]+\.(?:mjs|jsx?|json))["'`]/g)) {
			const path = name.startsWith(".") ? posix.join(posix.dirname(file), name) : name;
			if (own(path)) seen.add(path);
		}
	}
	return seen;
}

/** "a/@b/c", the c that only a gets, is a version of "@b/c". */
const last = (key) => /(?:@[^/]+\/)?[^/]+$/.exec(key)[0];
/** bun.lock is JSON with commas after the last entry. */
export const parseLock = (text) => JSON.parse(text.replace(/,(\s*[}\]])/g, "$1"));

/** The packages whose locked version differs; null when more than versions changed. */
export function changedPackages(before, after) {
	const rest = ({ packages: _, workspaces: __, ...other }) => other;
	if (!same(rest(before), rest(after))) return null;
	return new Set([...Object.keys(before.packages), ...Object.keys(after.packages)].filter((key) => !same(before.packages[key], after.packages[key])).map(last));
}

/** What each package needs, by name: two versions of one name count as one. */
export function needsOf(lock) {
	const needs = new Map();
	for (const [key, entry] of Object.entries(lock.packages)) {
		const info = entry.find((part) => part && typeof part === "object" && !Array.isArray(part)) ?? {};
		needs.set(last(key), [...(needs.get(last(key)) ?? []), ...["dependencies", "optionalDependencies", "peerDependencies"].flatMap((kind) => Object.keys(info[kind] ?? {}))]);
	}
	return needs;
}

/** These packages and everything they bring. */
export function brings(names, needs) {
	const all = new Set(names);
	for (const name of all) for (const next of needs.get(name) ?? []) all.add(next);
	return all;
}

/** What of package.json a race can feel, besides the versions, which bun.lock has. */
const settings = ({ dependencies: _, devDependencies: __, scripts = {}, ...rest }) => ({ ...rest, race: scripts.race, testing: scripts.testing });

/**
 * `changed` are paths; `races` maps a race to its files; `before` and `after` read a file of the two states as text,
 * or give null. Answers the races to run, and whether the race of the test runners and pages is one of them.
 */
export function touched({ changed, races, testing, before, after }) {
	const names = Object.keys(races);
	const all = { races: names, testing: true };
	const everyRace = reach(["lib/race.mjs"], after, (path) => !path.startsWith("races/"));
	const work = [
		...names.map((name) => ({ name, files: new Set([...everyRace, ...reach(races[name], after)]) })),
		{ name: null, files: reach(["lib/testing.mjs", ...testing], after) },
	];
	const hit = new Set();
	const direct = Object.keys(JSON.parse(after("package.json")).dependencies);
	const uses = (files) => {
		const named = new Set([...files].flatMap((file) => Array.from((after(file) ?? "").matchAll(/(?:["'`]|node_modules\/|\.bin\/)((?:@[\w.-]+\/)?\w[\w.-]*)/g), (m) => m[1])));
		// React is in the page a race builds, whether or not a candidate names it.
		return ["react", "react-dom", ...direct.filter((name) => named.has(name))];
	};
	for (const file of changed) {
		const loaded = work.filter((w) => w.files.has(file));
		for (const w of loaded) hit.add(w.name);
		if (file === "choices.json") {
			const choices = (read) => Object.fromEntries(JSON.parse(read(file)).choices.filter((c) => c.race).map((c) => [c.race, c.use_in_race]));
			const [was, is] = [choices(before), choices(after)];
			for (const race of new Set([...Object.keys(was), ...Object.keys(is)])) if (was[race] !== is[race]) hit.add(names.includes(race) ? race : null);
		} else if (file === "package.json") {
			if (!same(settings(JSON.parse(before(file))), settings(JSON.parse(after(file))))) return all;
		} else if (file === "bun.lock") {
			const [was, is] = [parseLock(before(file)), parseLock(after(file))];
			const moved = changedPackages(was, is);
			if (!moved) return all;
			const needs = [needsOf(was), needsOf(is)];
			for (const w of work) {
				const used = uses(w.files);
				if (needs.flatMap((n) => [...brings(used, n)]).some((name) => moved.has(name))) hit.add(w.name);
			}
		} else if (!loaded.length && !HARMLESS.test(file) && !/^(lib|races)\//.test(file)) return all;
	}
	return { races: names.filter((name) => hit.has(name)), testing: hit.has(null) };
}

const filesIn = (folder) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => posix.join(f.parentPath.replaceAll("\\", "/"), f.name));

if (import.meta.main) {
	const base = process.argv[2];
	const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
	const names = racesHere();
	const found = base
		? touched({
			// Without rename detection, so a file that moved still counts where it was.
			changed: git("diff", "--name-only", "--no-renames", "-z", base, "HEAD").split("\0").filter(Boolean),
			races: Object.fromEntries(names.map((name) => [name, filesIn(`races/${name}`)])),
			testing: filesIn("testing"),
			before: (file) => { try { return git("show", `${base}:${file}`); } catch { return null; } },
			after: (file) => (existsSync(file) ? readFileSync(file, "utf8") : null),
		})
		: { races: names, testing: true };
	console.log(`races=${found.races.join(" ")}\ntesting=${found.testing}`);
}

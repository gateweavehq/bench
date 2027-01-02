import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { racesHere } from "./races.mjs";
import { brings, changedPackages, needsOf, parseLock, touched } from "./touched.mjs";

const read = new Map();
const now = (file) => { if (!read.has(file)) read.set(file, existsSync(file) ? readFileSync(file, "utf8") : null); return read.get(file); };
const races = Object.fromEntries(racesHere().map((name) => [name, readdirSync(`races/${name}`, { recursive: true }).map((file) => `races/${name}/${file.replaceAll("\\", "/")}`).filter((file) => /\.\w+$/.test(file))]));
const testing = readdirSync("testing").map((file) => `testing/${file}`);
/** What a change to these files reaches in this repository; `was` has the files that read differently before it. */
const ask = (changed, was = {}) => touched({ changed, races, testing, before: (file) => (file in was ? was[file] : now(file)), after: now });
const all = { races: racesHere(), testing: true };
const lockWith = (key) => { const lock = parseLock(now("bun.lock")); assert.ok(lock.packages[key], key); lock.packages[key] = [`${key}@0.0.1`]; return { "bun.lock": JSON.stringify(lock) }; };

test("a race's own files reach that race alone", () => {
	assert.deepEqual(ask(["races/routers/shared.mjs"]), { races: ["routers"], testing: false });
	assert.deepEqual(ask(["races/menus/parts/data.js", "races/dates/luxon.js"]), { races: ["dates", "menus"], testing: false });
	assert.deepEqual(ask(["testing/suite.mjs"]), { races: [], testing: true });
});

test("what every race runs on reaches every race", () => {
	for (const file of ["lib/race.mjs", "lib/races.mjs", "lib/child.mjs", "lib/browser.mjs", "lib/icon-gate.mjs", "lib/motion-gate.mjs"]) assert.deepEqual(ask([file]), { races: all.races, testing: false }, file);
	assert.deepEqual(ask(["lib/verdict.mjs"]), all);
	assert.deepEqual(ask(["lib/testing-score.mjs"]), { races: [], testing: true });
});

test("a file nobody has thought of, and the workflow itself, reach everything", () => {
	for (const file of ["bunfig.toml", ".github/workflows/check.yml", "results/facts.json", "new-folder/x.mjs", ".node-version"]) assert.deepEqual(ask([file]), all, file);
});

test("documents, published numbers and other programs reach no race", () => {
	assert.deepEqual(ask(["README.md", "results/dates.json", "providers.json", "code-map/map.mjs", "lib/readme.mjs", "lib/touched.test.mjs", ".github/workflows/weekly.yml"]), { races: [], testing: false });
});

test("a new version reaches the races that load it, also through another package", () => {
	assert.deepEqual(ask(["bun.lock"], lockWith("luxon")), { races: ["dates"], testing: false });
	// The Markdown race names react-markdown, which brings it.
	assert.deepEqual(ask(["bun.lock"], lockWith("remark-parse")), { races: ["markdown"], testing: false });
	assert.deepEqual(ask(["bun.lock"], lockWith("esbuild")).races, all.races);
	assert.deepEqual(ask(["bun.lock"], lockWith("react-dom")).races, all.races);
	assert.ok(ask(["bun.lock"], lockWith("playwright-core")).testing);
	assert.ok(ask(["bun.lock"], lockWith("vitest")).testing);
});

test("every race is reached by each package its files import", () => {
	const { packages } = parseLock(now("bun.lock")), importers = new Map();
	for (const [race, files] of Object.entries(races)) for (const file of files) for (const [, name] of (now(file) ?? "").matchAll(/^import .*from "((?:@[\w.-]+\/)?[\w-][\w.-]*)/gm)) {
		if (packages[name]) importers.set(name, [...(importers.get(name) ?? []), race]);
	}
	assert.ok(importers.size > 40);
	for (const [name, importing] of importers) {
		const found = ask(["bun.lock"], lockWith(name)).races;
		for (const race of importing) assert.ok(found.includes(race), `${race} imports ${name}`);
	}
});

test("more than versions in bun.lock or package.json reaches everything", () => {
	const lock = parseLock(now("bun.lock")), manifest = JSON.parse(now("package.json"));
	assert.equal(changedPackages({ ...lock, overrides: { zod: "1.0.0" } }, lock), null);
	assert.deepEqual(ask(["package.json"], { "package.json": JSON.stringify({ ...manifest, overrides: { zod: "1.0.0" } }) }), all);
	assert.deepEqual(ask(["package.json"], { "package.json": JSON.stringify({ ...manifest, scripts: { ...manifest.scripts, race: "node x.mjs" } }) }), all);
	assert.deepEqual(ask(["package.json"], { "package.json": JSON.stringify({ ...manifest, scripts: { ...manifest.scripts, readme: "node x.mjs" } }) }), { races: [], testing: false });
});

test("another candidate chosen reaches its race", () => {
	const choices = JSON.parse(now("choices.json"));
	choices.choices.find((c) => c.race === "dates").use_in_race = "luxon";
	assert.deepEqual(ask(["choices.json"], { "choices.json": JSON.stringify(choices) }), { races: ["dates"], testing: false });
});

test("a package that only another one gets counts under its own name", () => {
	const lock = { packages: { a: ["a@1", "", { dependencies: { "@b/c": "1" } }], "@b/c": ["@b/c@1", "", {}], "a/@b/c": ["@b/c@2", "", { dependencies: { d: "1" } }], d: ["d@1", "", {}] } };
	assert.deepEqual([...brings(["a"], needsOf(lock))], ["a", "@b/c", "d"]);
	assert.deepEqual([...changedPackages(lock, { packages: { ...lock.packages, "a/@b/c": ["@b/c@3", "", {}] } })], ["@b/c"]);
});

import assert from "node:assert/strict";
import test from "node:test";
import runners from "../testing/runners.mjs";
import { CHECKS } from "../testing/pages.mjs";
import { MUST, suite } from "../testing/suite.mjs";
import { MISS, pageScores, pageTable, runnerScores, runnerTable } from "./testing-score.mjs";

const needs = [{ id: "a", need: "fails on a broken assertion", hard: true }, { id: "b", need: "ends by itself" }];
const runner = (name, whole, checks = { a: true, b: true }, extra = {}) => ({ name, versions: { [name]: "1.0.0" }, checks, whole, one: whole / 5, cold: whole / 10, memory: 100, noise: 0.01, problem: null, tests: 300, files: 30, ...extra });

test("a runner that misses a hard need is not scored, however quick it is", () => {
	const { ranked, summary } = runnerScores([runner("slow", 2000), runner("quick", 200, { a: false, b: true })], needs);
	assert.deepEqual(ranked.map((c) => [c.name, c.score, c.right]), [["slow", 1, true], ["quick", 0, false]]);
	assert.equal(ranked[1].problem, "does not: fails on a broken assertion");
	assert.equal(summary, "slow scores highest. quick is not scored: it misses what a runner must do: fails on a broken assertion.");
});

test("any other miss costs the same points for every runner, and a quick runner can still lead", () => {
	const { ranked, summary } = runnerScores([runner("slow", 2000), runner("quick", 200, { a: true, b: false })], needs);
	assert.deepEqual(ranked.map((c) => [c.name, c.right, c.speed, c.costs, c.score]), [["quick", true, 1, MISS, 1 - MISS], ["slow", true, 0.1, 0, 0.1]]);
	assert.deepEqual(ranked[0].missed, ["ends by itself"]);
	assert.equal(summary, "quick scores highest, slow next.");
	const floor = runnerScores([runner("a", 200), runner("b", 2000, { a: true, b: false })], needs).ranked.find((c) => c.name === "b");
	assert.equal(floor.score, 0, "a score does not go below 0");
	assert.equal(floor.right, true, "but the runner is still scored, not excluded");
});

test("a suite that does not pass is out, and no runner is ranked by a number it does not have", () => {
	const { ranked } = runnerScores([runner("broken", undefined, undefined, { problem: "the suite does not pass: x", whole: undefined }), runner("ok", 1000)], needs);
	assert.deepEqual(ranked.map((c) => [c.name, c.score]), [["ok", 1], ["broken", 0]]);
	assert.equal(ranked[1].problem, "the suite does not pass: x");
});

test("times within the noise count as equal, and close scores are said not to separate", () => {
	const { ranked, summary } = runnerScores([runner("a", 1000), runner("b", 1015)], needs);
	assert.deepEqual(ranked.map((c) => c.score), [1, 1]);
	assert.match(summary, /score within 0\.05 of each other/);
	const apart = runnerScores([runner("a", 1000), runner("b", 2000)], needs);
	assert.deepEqual(apart.ranked.map((c) => [c.name, c.score]), [["a", 1], ["b", 0.5]]);
});

test("a page scores the share of answers it gives like the browser, and both cheap pages' misses are named", () => {
	const answers = (o) => ({ x: "1", y: "2", z: "3", ...o });
	const { ranked, summary } = pageScores([
		{ name: "happy", versions: {}, answers: answers({ y: "0" }), time: 30 },
		{ name: "js", versions: {}, answers: answers({ y: "throws TypeError", z: "0" }), time: 50 },
		{ name: "browser", versions: {}, answers: answers(), time: 20 },
	], "browser");
	assert.deepEqual(ranked.map((c) => [c.name, c.same, c.score, c.differs]), [["happy", 2, 0.67, ["y"]], ["js", 1, 0.33, ["y", "z"]], ["browser", 3, 1, []]]);
	assert.equal(summary, "happy answers like the browser in 2 of 3, js answers like the browser in 1 of 3. Neither does for: y. Test these in a browser.");
	const table = pageTable({ title: "T", measured: "2026-12-26", rounds: 3, machine: "m", summary, checks: [{ id: "x", what: "ex" }, { id: "y", what: "why" }, { id: "z", what: "zed" }], candidates: ranked });
	assert.match(table, /\| why \| \*\*"?0"?\*\* \| \*\*throws TypeError\*\* \| 2 \|/);
});

test("the runner table names every miss, the deduction and the Workers rule", () => {
	const { ranked, summary } = runnerScores([runner("vitest", 2000), runner("bun", 200, { a: true, b: false }), runner("x", 100, { a: false, b: true })], needs);
	const table = runnerTable({ title: "Run our tests", needs, miss: MISS, measured: "2026-12-26", rounds: 9, machine: "m", chosen: "vitest", summary, candidates: ranked });
	assert.match(table, /not scored \(fails on a broken assertion\)\. Three more cost 0\.15 each from the score, the same for every runner \(ends by itself\)\./);
	assert.match(table, /\| bun 1\.0\.0 \| 0\.85 \| 1 \|.*\| ends by itself \|/);
	assert.match(table, /\| \*\*vitest\*\* 1\.0\.0 \| 0\.1 \| 0\.1 \| 2\.00 s \|.*\| nothing \|/);
	assert.match(table, /\| x 1\.0\.0 \| not scored \|.*\| fails on a broken assertion \|/);
	assert.match(table, /@cloudflare\/vitest-plugin stays/);
});

test("the suite is 300 tests in 30 files, and every runner can run each of its parts", () => {
	const files = suite();
	assert.equal(Object.keys(files).length, 30);
	assert.equal(Object.values(files).reduce((n, f) => n + (f.body.match(/\n\tit\(/g) ?? []).length, 0), 300);
	for (const [name, r] of Object.entries(runners)) {
		for (const word of ["const eq", "const fn", "const calls", "const clock"]) assert.ok(r.head.includes(word), `${name} defines ${word}`);
		assert.ok(r.page["happy-dom"], `${name} has a page`);
	}
	assert.deepEqual(MUST.map((m) => [m.id, Boolean(m.hard)]), [["broken-assertion", true], ["unawaited-promise", true], ["leaked-timer", false], ["empty-file", false], ["mock-leak", false]]);
	assert.equal(CHECKS.length, 10);
});

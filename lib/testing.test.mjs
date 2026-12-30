import assert from "node:assert/strict";
import test from "node:test";
import runners from "../testing/runners.mjs";
import { CHECKS } from "../testing/pages.mjs";
import { MUST, suite, testsIn } from "../testing/suite.mjs";
import { checksFrom, measuredSuite, MISS, pageScores, pageTable, runnerScores, runnerTable, testProposal } from "./testing-score.mjs";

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
	assert.match(table, /that weight is our choice, not a measurement/);
	assert.match(table, /none of them is a cold start/);
	assert.match(table, /The same 300 tests in 30 files for each, counted from each runner's own summary/);
	assert.match(table, /none was dropped/);
	const lost = runnerTable({ title: "T", needs, miss: MISS, measured: "d", rounds: 9, machine: "m", summary, candidates: ranked.map((c) => (c.name === "bun" ? { ...c, dropped: 2 } : c)) });
	assert.match(lost, /rounds dropped: bun 2/);
});

const must = Object.fromEntries(MUST.map((m) => [m.id, m]));
const ran = (status, marks = {}, extra = {}) => ({ status, hung: false, marks, said: `exit ${status}`, ...extra });

test("a check that must fail counts only when its test ran and the same file without the bug passes", () => {
	const { judge } = must["broken-assertion"];
	assert.deepEqual(judge(ran(1, { a: "ran" }), ran(0, { a: "ran" })), { valid: true, ok: true, why: undefined });
	assert.equal(judge(ran(0, { a: "ran" }), ran(0, { a: "ran" })).ok, false, "a runner that passes it misses it");
	assert.equal(judge(ran(1), ran(0, { a: "ran" })).valid, false, "a crash before the test ran is no result");
	assert.equal(judge(ran(1, { a: "ran" }), ran(1, { a: "ran" })).valid, false, "a loader error fails the control too, and is no result");
	const late = must["unawaited-promise"].judge;
	assert.equal(late(ran(1, { a: "ran", late: "ran" }), ran(0, { a: "ran" })).valid, false, "the control must show the late code ran");
	assert.equal(late(ran(1, { a: "ran" }), ran(0, { a: "ran", late: "ran" })).valid, false, "a run that never reached the late code says nothing");
	assert.equal(late(ran(1, { a: "ran", late: "ran" }), ran(0, { a: "ran", late: "ran" })).ok, true);
	assert.equal(late(ran(null, { a: "ran" }), ran(0, { a: "ran", late: "ran" })).valid, false, "finding 70");
	assert.equal(judge(ran(null, { a: "ran" }), ran(0, { a: "ran" })).valid, false, "an exit by a signal is not the failure we look for");
	assert.equal(late(ran(null, { a: "ran", late: "ran" }), ran(0, { a: "ran", late: "ran" })).valid, false);
});

test("a timer check needs a clean exit, and an empty file must have loaded", () => {
	const timer = must["leaked-timer"].judge;
	assert.equal(timer(ran(0, { a: "ran" })).ok, true);
	assert.deepEqual(timer(ran(null, { a: "ran" }, { hung: true })), { valid: true, ok: false, why: "did not exit within 30 s" });
	assert.equal(timer(ran(1, { a: "ran" })).ok, false, "a crash is not a clean exit");
	assert.equal(timer(ran(0)).valid, false);
	const empty = must["empty-file"].judge;
	assert.equal(empty(ran(1, { a: "loaded" })).ok, true);
	assert.equal(empty(ran(0, { a: "loaded" })).ok, false);
	assert.equal(empty(ran(1)).valid, false, "a file that did not load says nothing about empty files");
});

test("a signal after the marks says nothing about any of the five checks", () => {
	for (const { id, judge, control } of MUST) {
		const marks = id === "empty-file" ? { a: "loaded" } : id === "global-leak" ? { a: "undefined", b: "function" } : { a: "ran", late: "ran" };
		const result = judge(ran(null, marks), control ? ran(0, marks) : undefined);
		assert.equal(result.valid, false, id);
		assert.match(result.why, /signal/, id);
	}
	assert.equal(must["empty-file"].judge(ran(null, { a: "loaded" }, { hung: true })).ok, false);
});

test("missing and malformed verdicts are not measured passes or misses", () => {
	for (const b of [undefined, {}, { valid: true }, { valid: true, ok: 1 }, { valid: "yes", ok: false }]) {
		const { checks } = checksFrom(needs, { a: { valid: true, ok: true }, b });
		assert.deepEqual(checks, { a: true, b: null });
	}
	for (const b of [undefined, null, 1, "false"]) {
		const { ranked, inconclusive } = runnerScores([runner("quick", 200, { a: true, b })], needs);
		assert.equal(inconclusive, true);
		assert.equal(ranked[0].costs, 0);
	}
});

test("an incomplete comparison cannot recommend keeping or replacing either runner", () => {
	for (const missing of ["a", "b"]) for (const who of ["current", "challenger"]) {
		const entries = [runner("current", 2000), runner("challenger", 200)];
		delete entries.find((c) => c.name === who).checks[missing];
		const result = runnerScores(entries, needs);
		assert.equal(result.inconclusive, true);
		assert.equal(testProposal(result, "current"), null);
		const table = runnerTable({ title: "Test", needs, measured: "d", machine: "m", rounds: 9, ...result,
			candidates: result.ranked, proposal: { look: true, why: "stale proposal" } });
		assert.doesNotMatch(table, /stale proposal|To look at/);
	}
});

test("a measured suite failure does not invalidate other evidence", () => {
	const current = runner("current", 100, { a: false, b: true });
	const failed = runner("broken", undefined, undefined, { rounds: 0, problem: "the suite does not pass" });
	const result = runnerScores([current, failed, runner("other", 1000)], needs);
	assert.equal(result.inconclusive, false);
	assert.match(testProposal(result, "current").why, /wrong answer/);
});

test("interrupted or unreadable suite summaries leave the outcome unknown", () => {
	const ok = runner("current", 200);
	for (const run of [ran(null), ran(0, {}, { hung: true }), ran(1)]) {
		const count = run.status === 1 ? NaN : 300;
		const broken = runner("other", undefined, undefined, {
			rounds: 0, problem: "suite did not finish", suiteMeasured: measuredSuite(run, count),
		});
		const result = runnerScores([ok, broken], needs);
		assert.equal(result.inconclusive, true);
		assert.equal(testProposal(result, "current"), null);
	}
	assert.equal(measuredSuite(ran(1), 300), true);
	const missing = runnerScores([runner("current", undefined, undefined, { rounds: 0 })], needs);
	assert.doesNotMatch(missing.summary, /No runner did what it must/);
});

test("a comparison needs a complete timing round for each eligible runner", () => {
	for (const extra of [{ rounds: 0, dropped: 9, whole: undefined, one: undefined, cold: undefined },
		{ rounds: 0 }, { cold: undefined }, { one: NaN }, { whole: Infinity }, { one: 0 }]) {
		const result = runnerScores([runner("current", 2000), runner("challenger", 100, undefined, extra)], needs);
		assert.equal(result.inconclusive, true);
		assert.match(result.summary, /not measured.*challenger/);
		assert.equal(testProposal(result, "current"), null);
		assert.equal(testProposal(result, "challenger"), null);
		assert.equal(result.ranked.find((c) => c.name === "current").score, 1);
	}
});

test("measured misses remain actionable, and a dropped round does not erase complete ones", () => {
	const current = runner("current", 100, { a: false, b: true });
	const challenger = runner("challenger", 900, undefined, { rounds: 8, dropped: 1 });
	const result = runnerScores([current, challenger], needs);
	assert.equal(result.inconclusive, false);
	assert.match(testProposal(result, "current").why, /wrong answer/);
	assert.equal(testProposal(result, "challenger").look, false);
	assert.equal(testProposal(result, undefined), null);
	assert.equal(testProposal({ ranked: result.ranked }, "current").look, true, "page comparisons have no runner probes");
});

test("a probe that did not run as meant is not measured: it costs nothing, and the run is inconclusive", () => {
	const all = [{ id: "a", need: "fails on a broken assertion", hard: true }, { id: "b", need: "ends by itself" }, { id: "g", need: "keeps a global out" }];
	// The global probe's files did not load: no marks, so its judge says invalid (finding 71).
	const loaderError = must["global-leak"].judge(ran(1));
	assert.equal(loaderError.valid, false);
	const quick = checksFrom(all, { a: { valid: true, ok: true }, b: { valid: true, ok: true }, g: loaderError });
	assert.deepEqual(quick.checks, { a: true, b: true, g: null });
	assert.match(quick.why.g, /^not measured: a test did not run/);
	const slow = checksFrom(all, { a: { valid: true, ok: true }, b: { valid: true, ok: true }, g: { valid: true, ok: true } });
	const { ranked, inconclusive, summary } = runnerScores([runner("quick", 200, quick.checks), runner("slow", 2000, slow.checks)], all);
	const q = ranked.find((c) => c.name === "quick");
	assert.deepEqual([q.right, q.costs, q.score, q.missed, q.unmeasured], [true, 0, 1, [], ["keeps a global out"]], "no points are taken for what was not measured");
	assert.equal(inconclusive, true);
	assert.match(summary, /^Inconclusive, not to be published as a result: not measured for quick \(keeps a global out\)\. quick scores highest/);
	const table = runnerTable({ title: "T", needs: all, miss: MISS, measured: "d", rounds: 1, machine: "m", summary, inconclusive, candidates: ranked });
	assert.match(table, /^### T\n\n\*\*Inconclusive: a check did not run as meant/);
	assert.match(table, /\| quick 1\.0\.0 \| 1 \|.*\| not measured: keeps a global out \|/);
	// A hard need that was not measured leaves the runner unscored, but not called wrong.
	const hard = runnerScores([runner("x", 200, { a: null, b: true, g: true })], all).ranked[0];
	assert.deepEqual([hard.right, hard.problem, hard.missed], [false, "not measured: fails on a broken assertion", []]);
	assert.equal(runnerScores([runner("slow", 2000, slow.checks)], all).inconclusive, false);
});

test("a global is judged from what each file saw before it set its own, in either order", () => {
	const { judge } = must["global-leak"];
	assert.equal(judge(ran(0, { a: "undefined", b: "undefined" })).ok, true);
	assert.equal(judge(ran(0, { a: "undefined", b: "function" })).ok, false);
	assert.equal(judge(ran(0, { a: "function", b: "undefined" })).ok, false);
	assert.equal(judge(ran(0, { a: "undefined" })).valid, false);
	for (const body of Object.values(MUST.find((m) => m.id === "global-leak").files)) assert.ok(body.indexOf("mark(") < body.indexOf("globalThis.leftBehind ="), "it looks before it sets");
});

test("the suite is 300 tests in 30 files, and every runner can run each of its parts", () => {
	const files = suite();
	assert.equal(Object.keys(files).length, 30);
	assert.equal(Object.values(files).reduce((n, f) => n + (f.body.match(/\n\tit\(/g) ?? []).length, 0), 300);
	for (const [name, r] of Object.entries(runners)) {
		for (const word of ["const eq", "const fn", "const calls", "const clock"]) assert.ok(r.head.includes(word), `${name} defines ${word}`);
		assert.ok(r.page["happy-dom"], `${name} has a page`);
	}
	assert.deepEqual(MUST.map((m) => [m.id, Boolean(m.hard)]), [["broken-assertion", true], ["unawaited-promise", true], ["leaked-timer", false], ["empty-file", false], ["global-leak", false]]);
	assert.equal(testsIn(files), 300);
	for (const r of Object.values(runners)) assert.equal(typeof r.count, "function");
	assert.equal(CHECKS.length, 10);
});

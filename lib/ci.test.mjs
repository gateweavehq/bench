import assert from "node:assert/strict";
import { test } from "node:test";
import { compare } from "./ci.mjs";

const job = (name, from, to, more = {}) => ({ name, conclusion: "success", created_at: "2026-01-01T00:00:00Z", started_at: `2026-01-01T00:${from}Z`, completed_at: `2026-01-01T00:${to}Z`, steps: [], ...more });

test("a way in several jobs ends with its last job and is paid for all of them", () => {
	const [way] = compare([job("run / 3 jobs / 1, a", "00:10", "01:00"), job("run / 3 jobs / 1, b", "00:20", "02:30"), job("run / 3 jobs / 1, c", "00:05", "00:15")]);
	assert.deepEqual([way.work, way.wait, way.paid], [145, 20, 5]);
});
test("a failed round is counted and its time is not used", () => {
	const [way] = compare([job("run / x64 / 1", "00:00", "00:30"), job("run / x64 / 2", "00:00", "00:01", { conclusion: "failure" })]);
	assert.deepEqual([way.work, way.rounds, way.failed], [30, 2, 1]);
});
test("where a step is timed, the step decides the order", () => {
	const step = (s) => ({ steps: [{ name: "timed: install", conclusion: "success", started_at: "2026-01-01T00:00:00Z", completed_at: `2026-01-01T00:00:${s}Z` }] });
	assert.deepEqual(compare([job("i / slow / 1", "00:00", "00:20", step("09")), job("i / quick / 1", "00:00", "00:40", step("02"))]).map((w) => w.way), ["quick", "slow"]);
});

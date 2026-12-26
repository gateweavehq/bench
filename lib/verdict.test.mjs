import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import runners from "../testing/runners.mjs";
import { median, noise, propose, score } from "./verdict.mjs";

const c = (name, size, start, time, more) => ({ name, right: true, size, start, time, noise: 0.05, ...more });

test("a wrong answer scores 0, however small and fast", () => {
	const ranked = score([c("wrong", 1, 1, 1, { right: false, problem: "case 1" }), c("right", 9000, 900, 9)]);
	assert.deepEqual(ranked.map((r) => [r.name, r.score]), [["right", 1], ["wrong", 0]]);
});
test("a lead inside the noise is no lead", () => {
	const [a, b] = score([c("a", 5000, 100, 1.0), c("b", 5000, 100, 1.08)]);
	assert.equal(a.score, b.score);
	assert.ok(score([c("a", 5000, 100, 1), c("b", 5000, 100, 2)])[1].score < 1);
});
test("we look at a move only when a candidate is clearly ahead, or ours is wrong", () => {
	const near = score([c("ours", 5000, 100, 1.2), c("other", 5000, 100, 1)]);
	assert.equal(propose(near, "ours").look, false);
	assert.equal(propose(score([c("ours", 50000, 900, 9), c("other", 5000, 100, 1)]), "ours").look, true);
	assert.equal(propose(score([c("ours", 1, 1, 1, { right: false, problem: "x" }), c("other", 5, 1, 1)]), "ours").look, true);
	assert.equal(propose(near, "gone").look, true);
});
test("median and noise", () => {
	assert.equal(median([3, 1, 2]), 2);
	assert.equal(median([4, 1, 2, 3]), 2.5);
	assert.equal(noise([5, 5, 5, 5]), 0);
});
test("every choice with a race names a candidate of it, and the others say what decided them", () => {
	const { choices } = JSON.parse(readFileSync("choices.json", "utf8"));
	const races = readdirSync("races");
	for (const x of choices) {
		assert.ok(["measured", "read", "open"].includes(x.status), x.need);
		assert.equal(x.status === "measured", Boolean(x.race), x.need);
		// A library race has a file per candidate; the race of test runners names them in testing/runners.mjs.
		const candidates = x.race === "test-runners" ? Object.keys(runners) : x.race ? readdirSync(`races/${x.race}`).map((f) => f.replace(/\.jsx?$/, "")) : [];
		if (x.race) assert.ok(candidates.includes(x.use_in_race), x.need);
	}
	// A trial shows that a race works; it decides nothing yet.
	const trial = (r) => existsSync(`results/${r}.json`) && JSON.parse(readFileSync(`results/${r}.json`, "utf8")).trial;
	for (const r of races) assert.ok(choices.some((x) => x.race === r) || trial(r), `${r} decides nothing`);
});
test("the rules stay short enough to be read every time", () => assert.ok(readFileSync("RULES.md").length < 8000));

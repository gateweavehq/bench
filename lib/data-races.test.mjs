import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { propose, score } from "./verdict.mjs";

const { choices } = JSON.parse(readFileSync("choices.json", "utf8"));
const areas = ["csv-rows", "query-values", "group-records", "graphemes", "version-order", "icons"];

for (const area of areas) {
	const { default: race } = await import("../races/" + area + "/race.mjs");
	const result = JSON.parse(readFileSync("results/" + area + ".json", "utf8"));
	const choice = choices.find((c) => c.race === area);
	test(area + " publishes the exact contender set, scores and review decision", () => {
		const candidates = readdirSync("races/" + area).filter((file) => /\.jsx?$/.test(file)).map((file) => file.split(".")[0]);
		assert.ok(candidates.length >= 2);
		assert.deepEqual(result.candidates.map((c) => c.name).sort(), candidates.sort());
		assert.equal(result.kind, race.kind);
		assert.equal(result.chosen, choice.use_in_race);
		assert.equal(result.race, area);
		assert.ok(Number.isInteger(result.rounds) && result.rounds > 0);
		assert.ok(result.candidates.some((c) => c.right));
		for (const c of result.candidates) {
			assert.ok(Object.values(c.versions).every((v) => v && v !== "missing"));
			if (c.right) {
				assert.equal(c.problem, null);
				assert.ok(c.size > 0 && c.time >= 0);
				if (race.kind === "function") assert.ok(c.start >= 0);
				else assert.equal(c.engines.chrome, c.time);
			} else {
				assert.equal(c.score, 0);
				assert.ok(c.problem);
			}
		}
		const ranked = score(result.candidates);
		assert.deepEqual(result.candidates, ranked);
		assert.deepEqual(result.proposal, propose(ranked, result.chosen));
	});

	if (race.kind !== "function") continue;
	test(area + " uses explicit expected answers and repeatable inputs", async () => {
		assert.ok(race.cases.length >= 6);
		const original = structuredClone(race.cases);
		const winner = await import("../races/" + area + "/" + choice.use_in_race + ".js");
		for (const { input, expect } of race.cases) {
			const normalise = race.normalise ?? ((x) => x);
			assert.deepEqual(normalise(winner.run(input)), expect);
			assert.deepEqual(normalise(winner.run(input)), expect);
		}
		assert.deepEqual(race.cases, original);
	});
}

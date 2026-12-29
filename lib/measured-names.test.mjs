import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { indexCatalog, measuredNames } from "./measured-names.mjs";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const input = json("choices.json");
const read = (race) => json("results/" + race + ".json");
const find = (race) => input.choices.find((c) => c.race === race);

test("every measured candidate and direct package has a current search entry", () => {
	const expected = indexCatalog(input, read);
	assert.deepEqual(input, expected, "Run bun run index:names after changing the candidate set");
	assert.deepEqual(indexCatalog(expected, read), expected);
	for (const choice of input.choices) {
		if (!choice.race) {
			assert.ok(!("measured_names" in choice));
			continue;
		}
		const names = new Set();
		for (const c of read(choice.race).candidates) {
			names.add(c.name);
			for (const p of Object.keys(c.versions)) names.add(p);
		}
		assert.deepEqual(choice.measured_names, [...names].sort());
	}
});

test("finding a package is separate from changing a recommendation", () => {
	const before = structuredClone(input);
	const indexed = indexCatalog(input, read);
	assert.deepEqual(input, before);
	for (let i = 0; i < input.choices.length; i++) {
		const { measured_names: _, ...old } = input.choices[i];
		const { measured_names: names, ...next } = indexed.choices[i];
		assert.deepEqual(next, old);
		if (old.race === "icons") assert.ok(names.includes("@tabler/icons-react") && names.includes("tabler"));
		if (old.race === "charts") assert.ok(names.includes("@visx/scale") && names.includes("@visx/shape"));
	}
});

test("failed candidates remain discoverable while trial and mismatched evidence cannot populate the index", () => {
	const item = find("graphemes");
	const data = read(item.race);
	const example = structuredClone(data);
	example.candidates.push({ name: "broken", versions: { "test-entry": "1.0.0" }, right: false });
	assert.ok(measuredNames(item, example).includes("test-entry"));
	for (const invalid of [
		{ ...data, trial: true }, { ...data, chosen: "other" }, { ...data, race: "other" },
		{ ...data, candidates: [] }, { ...data, candidates: [data.candidates[0], data.candidates[0]] },
		{ ...data, candidates: [...data.candidates, { name: "x", versions: null }] },
		{ ...data, candidates: [...data.candidates, { name: "unknown\nname", versions: {} }] },
	]) assert.throws(() => measuredNames(item, invalid));
});

test("package alternatives are backed by direct comparison data or a documented gap", () => {
	for (const c of input.choices.filter(c => c.status === "measured")) {
		const packages = new Set(read(c.race).candidates.flatMap(candidate => Object.keys(candidate.versions)));
		// Categories such as "font icons" describe a technique, not an npm package.
		const alternatives = c.instead_of.filter(name => /^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(name));
		const missing = alternatives.filter(name => !packages.has(name)).sort();
		assert.deepEqual(Object.keys(c.unmeasured ?? {}).sort(), missing, c.race + " needs either a measurement or an explicit reason");
		for (const name of missing) assert.ok(c.unmeasured[name]?.trim().length > 12);
	}
});

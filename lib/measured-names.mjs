// Search metadata comes only from the measured entries. It never picks a winner.
import { readFileSync, writeFileSync } from "node:fs";

const json = (file) => JSON.parse(readFileSync(file, "utf8"));

export function measuredNames(choice, result) {
	if (choice.status !== "measured" || !choice.race || result?.race !== choice.race ||
		result.chosen !== choice.use_in_race || result.trial || !Array.isArray(result.candidates) || result.candidates.length < 2)
		throw new Error("Missing or unrelated measurement for " + choice.need);
	const names = new Set();
	const candidates = new Set();
	for (const { name, versions } of result.candidates) {
		if (!versions || typeof versions !== "object" || Array.isArray(versions) || candidates.has(name))
			throw new Error("Incomplete candidate metadata in " + choice.race);
		candidates.add(name);
		for (const term of [name, ...Object.keys(versions)]) {
			if (typeof term !== "string" || term.length > 214 || !/^[a-z0-9@][a-z0-9./_+@-]*$/.test(term))
				throw new Error("Invalid search name in " + choice.race);
			names.add(term);
		}
	}
	if (!candidates.has(result.chosen)) throw new Error("Missing incumbent in " + choice.race);
	return [...names].sort();
}

export function indexCatalog(catalog, load) {
	return { ...catalog, choices: catalog.choices.map(({ measured_names: _, ...choice }) => {
		if (choice.status !== "measured") return choice;
		if (!/^[a-z][a-z0-9-]{0,62}$/.test(choice.race)) throw new Error("Invalid race");
		return { ...choice, measured_names: measuredNames(choice, load(choice.race)) };
	}) };
}

if (import.meta.main) {
	const source = json("choices.json");
	const indexed = indexCatalog(source, (race) => json("results/" + race + ".json"));
	// Preserve the compact first line of each choice and all the authored fields.
	const text = JSON.stringify(indexed, null, 2).replaceAll('    {\n      "need":', '    { "need":');
	if (JSON.stringify(source) !== JSON.stringify(indexed)) writeFileSync("choices.json", text + "\n");
}

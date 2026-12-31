// Three ways to find a function's callers, held against lists people wrote by reading the code.
//   node code-map/compare.mjs <settings.json>
// settings: [{ truth, root, map, codegraph: { command, args, env } }]; truth: { commit, functions: [{ name, at, kind, callers }] }
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { bindings } from "./lines.mjs";
import { who } from "./map.mjs";

/** What an answer got wrong. A caller it only calls possible counts as reported, not as missed. */
export function score(callers, { sure, unclear }) {
	const right = new Set(callers), said = new Set(sure), maybe = new Set(unclear.filter((u) => !said.has(u)));
	return {
		missed: [...right].filter((c) => !said.has(c) && !maybe.has(c)),
		unresolved: [...right].filter((c) => maybe.has(c)),
		wrong: [...said].filter((c) => !right.has(c)),
		doubtful: [...maybe].filter((c) => !right.has(c)),
	};
}

const text = (command, args, options) => {
	try {
		return execFileSync(command, args, { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"], ...options });
	} catch (error) {
		if (error.status === 1) return error.stdout; // ripgrep's word for "no match"
		throw error;
	}
};

export const ways = {
	/** Every line of code that holds the word. */
	ripgrep: ({ root }, { name }) => ({
		sure: text("rg", ["-nw", "--no-heading", "--color=never", "-g", "*.{ts,tsx,js,jsx,mjs,cjs,mts,cts}", "--", name, "."], { cwd: root })
			.split("\n").filter(Boolean).map((l) => /^(?:\.[\\/])?(.+?):(\d+):/.exec(l)).map((m) => `${m[1].replaceAll("\\", "/")}:${m[2]}`),
		unclear: [],
	}),
	codegraph: ({ root, codegraph }, { name, at }) => {
		const [file, line] = at.split(":");
		const answer = JSON.parse(text(codegraph.command, [...codegraph.args, "callers", name, "-p", root, "-f", file, "-l", "500", "-j"], { env: { ...process.env, ...codegraph.env } }));
		// Where one file holds two of that name, the one asked for is the one nearest above or on the line.
		const all = (answer.definitions ?? []).filter((d) => d.definition.filePath === file);
		const asked = all.find((d) => d.definition.startLine === Number(line)) ?? all.filter((d) => d.definition.startLine <= Number(line)).at(-1) ?? all[0];
		return { sure: (asked?.callers ?? []).flatMap((c) => c.lines.map((l) => `${c.filePath}:${l}`)), unclear: [] };
	},
	ours: ({ db }, { at }) => {
		const found = who(db, at);
		return { sure: found.flatMap((t) => t.uses.map((u) => u.at)), unclear: found.flatMap((t) => t.unclear.map((u) => u.at)) };
	},
};

export function compare(settings) {
	const rows = [];
	for (const one of settings) {
		const { functions } = JSON.parse(readFileSync(one.truth, "utf8"));
		const place = { ...one, db: new DatabaseSync(one.map, { readOnly: true }) };
		const bound = new Map();
		// Nobody has to be told that an import is not a call: taken out of every answer alike, with the definition itself.
		const isImport = (at) => {
			const cut = at.lastIndexOf(":"), file = at.slice(0, cut);
			if (!bound.has(file)) bound.set(file, bindings(readFileSync(join(one.root, file), "utf8")));
			return bound.get(file).has(Number(at.slice(cut + 1)));
		};
		for (const f of functions) for (const [way, ask] of Object.entries(ways)) {
			const started = performance.now(), answer = ask(place, f), ms = performance.now() - started;
			const keep = (list) => [...new Set(list)].filter((at) => at !== f.at && !isImport(at));
			rows.push({ way, name: f.name, kind: f.kind, callers: f.callers.length, ms, ...score(f.callers, { sure: keep(answer.sure), unclear: keep(answer.unclear) }) });
		}
	}
	return rows;
}

if (process.argv[1]?.endsWith("compare.mjs")) {
	const rows = compare(JSON.parse(readFileSync(process.argv[2], "utf8")));
	const sum = (list, key) => list.reduce((a, r) => a + r[key].length, 0);
	for (const way of Object.keys(ways)) {
		const mine = rows.filter((r) => r.way === way), times = mine.map((r) => r.ms).sort((a, b) => a - b);
		console.log(`${way}: ${mine.filter((r) => !r.missed.length && !r.wrong.length && !r.unresolved.length).length} of ${mine.length} exact, ${mine.filter((r) => r.missed.length).length} with a silent miss | of ${mine.reduce((a, r) => a + r.callers, 0)} callers: missed ${sum(mine, "missed")}, unresolved ${sum(mine, "unresolved")}, wrong ${sum(mine, "wrong")}, doubtful ${sum(mine, "doubtful")} | ${Math.round(times[times.length >> 1])} ms a question`);
	}
	if (process.argv.includes("--each")) for (const r of rows) if (r.missed.length + r.wrong.length + r.unresolved.length + r.doubtful.length) console.log(JSON.stringify({ ...r, ms: Math.round(r.ms) }));
}

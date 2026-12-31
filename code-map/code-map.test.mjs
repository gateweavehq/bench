import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { score } from "./compare.mjs";
import { bindings, isKey, passes } from "./lines.mjs";
import { codeMapTable } from "./table.mjs";
import { who } from "./map.mjs";

test("the lines that only take a name in or pass it on", () => {
	const source = 'import { a } from "./a";\nimport {\n\tb,\n} from "./b";\nb();\nexport { a } from "./a";\nexport const c = a();\nconst { d: e } = await import("./d");\ne();\n';
	assert.deepEqual([...bindings(source)].sort((a, b) => a - b), [1, 2, 3, 4, 6, 8]);
	assert.deepEqual([...passes(source)], [6]);
});

test("a key that gets another body is no call, a call and a value are none", () => {
	const at = (line, name = "send") => isKey(line, line.indexOf(name), line.indexOf(name) + name.length);
	assert.equal(at("const mail = { send: () => 1 };"), true);
	assert.equal(at("\tasync send(to) { return to; },"), true);
	assert.equal(at("\tsend(to);"), false);
	assert.equal(at("ready ? send : wait"), false);
	assert.equal(at("{ post: send }"), false);
});

test("a caller called possible is not a silent miss", () => {
	assert.deepEqual(score(["a:1", "b:2", "c:3"], { sure: ["a:1", "x:9"], unclear: ["b:2", "y:8"] }), { missed: ["c:3"], unresolved: ["b:2"], wrong: ["x:9"], doubtful: ["y:8"] });
});

test("the page puts the way that misses fewest first, and says which one is ours", () => {
	const way = (name, missed, wrong, ours = false) => ({ name, version: "1", ours, exact: 1, silent: 0, missed, unresolved: 0, wrong, doubtful: 0, askMs: 5, builds: ours ? { p: { seconds: 2, peakMB: 3, fileMB: 4 } } : null });
	const table = codeMapTable({ title: "T", measured: "d", rounds: 3, machine: "m", projects: [{ name: "p", repository: "https://example.com/p", commit: "c", files: 9, functions: 2, callers: 5 }], candidates: [way("a", 1, 0), way("b", 0, 7), way("c", 0, 1, true)] });
	assert.deepEqual([...table.matchAll(/^\| ([abc]) /gm)].map((m) => m[1]), ["c", "b", "a"]);
	assert.match(table, /\| c 1 \(ours\) \| 1 of 2 \| 0 \| 0 \| 1 \| 0 \| 2 s \| 3 MB \| 4 MB \| 5 ms \|/);
	assert.match(table, /\| a 1 \|.*\| none \| none \| none \|/);
});

test("the public lists name a commit, and every caller as file and line", () => {
	for (const name of ["hono", "query"]) {
		const { commit, functions } = JSON.parse(readFileSync(join(import.meta.dirname, "truth", `${name}.json`), "utf8"));
		assert.match(commit, /^[0-9a-f]{40}$/);
		assert.equal(functions.length, 10);
		for (const f of functions) for (const at of [f.at, ...f.callers]) assert.match(at, /^[^:]+\.\w+:\d+$/);
	}
});

// The build needs scip-typescript, which is no dependency of this repository: CODE_MAP_MODULES names a folder that has it.
test("the map finds every caller in the sample", { skip: !process.env.CODE_MAP_MODULES && "CODE_MAP_MODULES is not set" }, () => {
	const modules = process.env.CODE_MAP_MODULES, folder = mkdtempSync(join(tmpdir(), "code-map-test-")), root = join(import.meta.dirname, "sample");
	writeFileSync(join(folder, "settings.json"), JSON.stringify({ root, commit: "sample", projects: ["."], modules, scip: join(modules, "node_modules/@sourcegraph/scip-typescript/dist/src/main.js") }));
	execFileSync(process.execPath, [join(import.meta.dirname, "map.mjs"), "build", join(folder, "settings.json"), join(folder, "map.sqlite")]);
	const db = new DatabaseSync(join(folder, "map.sqlite"), { readOnly: true });
	for (const f of JSON.parse(readFileSync(join(root, "truth.json"), "utf8")).functions) {
		const found = who(db, f.at);
		const result = score(f.callers, { sure: found.flatMap((t) => t.uses.map((u) => u.at)), unclear: found.flatMap((t) => t.unclear.map((u) => u.at)) });
		assert.deepEqual([result.missed, result.wrong], [[], []], f.name);
		assert.ok(found.every((t) => t.commit === "sample"));
	}
	db.close();
});

// node lib/node-race.mjs : the same jobs on this Node. One JSON line: job -> milliseconds (median). Compared across versions by .github/workflows/node-race.yml
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import * as v from "valibot";

const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 15);
const median = (a) => a.toSorted((x, y) => x - y)[a.length >> 1];
const time = async (run, rounds = ROUNDS) => { await run(); await run(); const t = []; for (let i = 0; i < rounds; i++) { const s = performance.now(); await run(); t.push(performance.now() - s); } return Math.round(median(t) * 100) / 100; };

const dir = mkdtempSync(join(tmpdir(), "node-race-"));
writeFileSync(join(dir, "empty.mjs"), "");
writeFileSync(join(dir, "typed.ts"), "type A = { n: number };\nconst a: A[] = Array.from({ length: 1000 }, (_, n) => ({ n }));\nif (a.length !== 1000) throw new Error();\n");
writeFileSync(join(dir, "some.test.mjs"), 'import test from "node:test"; import assert from "node:assert/strict"; for (let i = 0; i < 300; i++) test(`t${i}`, () => assert.deepEqual({ i, a: [1, 2] }, { i, a: [1, 2] }));');
const child = (...args) => () => execFileSync(process.execPath, args, { stdio: "ignore", env: { PATH: process.env.PATH } });

const rows = Array.from({ length: 5000 }, (_, i) => ({ id: i, name: `Guest ${i}`, email: `g${i}@example.com`, tags: ["a", "b"], paid: i % 2 === 0 }));
const json = JSON.stringify(rows), Row = v.array(v.object({ id: v.number(), name: v.string(), email: v.pipe(v.string(), v.email()), tags: v.array(v.string()), paid: v.boolean() }));
const page = () => h("ul", null, rows.slice(0, 2000).map((r) => h("li", { key: r.id, className: "row" }, h("b", null, r.name), h("a", { href: `mailto:${r.email}` }, r.email))));
const text = readFileSync("README.md", "utf8").repeat(50);

const jobs = {
	"start, empty program": child(join(dir, "empty.mjs")),
	"start, TypeScript file": child(join(dir, "typed.ts")),
	"300 tests with node --test": child("--test", join(dir, "some.test.mjs")),
	"JSON there and back, 5,000 rows": () => JSON.stringify(JSON.parse(json)),
	"check 5,000 rows with Valibot": () => v.parse(Row, rows),
	"React page with 2,000 rows": () => renderToString(page()),
	"search and replace in a long text": () => text.replace(/\b(\w+)-(\w+)\b/g, "$2 $1").split("\n").map((l) => l.trim()).join("\n"),
	"SHA-256 of a long text": () => createHash("sha256").update(text).digest("hex"),
};
const out = {}; for (const [name, run] of Object.entries(jobs)) out[name] = await time(run);
console.log(JSON.stringify({ node: process.version, jobs: out, memoryMB: Math.round(process.memoryUsage().rss / 1048576) }));

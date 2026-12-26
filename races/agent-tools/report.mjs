// report.mjs <folder with runs.json and calls.jsonl> [--write <model>]: one row per tool, and with --write results/agent-tools.json. Model time and tokens come from the gate, not from the tools.
import { readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2], runs = JSON.parse(readFileSync(`${dir}/runs.json`)), calls = readFileSync(`${dir}/calls.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const median = (list) => { const s = list.toSorted((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rows = [...new Set(runs.map((r) => r.tool))].map((tool) => {
	const mine = runs.map((r, i) => ({ ...r, i })).filter((r) => r.tool === tool), of = calls.filter((c) => c.run.startsWith(`${tool}-`)), sum = (k) => of.reduce((a, c) => a + (c[k] ?? 0), 0), n = mine.length;
	return { tool, done: mine.filter((r) => r.done).length, n, seconds: median(mine.map((r) => r.seconds)), calls: of.length / n, tokens: (sum("in") + sum("out")) / n, fresh: (sum("in") - sum("cached")) / n, cents: (sum("cost") * 100) / n };
}).sort((a, b) => b.done - a.done || a.cents - b.cents);
console.log("| Tool | Jobs done | Median time | Model calls a job | Tokens a job | New tokens a job | Cost a job |\n|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.tool} | ${r.done}/${r.n} | ${r.seconds.toFixed(1)} s | ${r.calls.toFixed(1)} | ${Math.round(r.tokens).toLocaleString("en")} | ${Math.round(r.fresh).toLocaleString("en")} | ${r.cents.toFixed(3)} ct |`);
console.log(`\nAll runs: ${calls.length} calls, $${calls.reduce((a, c) => a + (c.cost ?? 0), 0).toFixed(3)}`);
for (const r of runs.filter((r) => !r.done)) console.log(`failed: ${r.tool}, ${r.job}: ${(r.problem ?? "the judge saw no result").slice(0, 160)}`);
if (process.argv[3] === "--write") {
	const versions = JSON.parse(readFileSync(new URL("./versions.json", import.meta.url))), round = (n, d) => Number(n.toFixed(d));
	writeFileSync("results/agent-tools.json", `${JSON.stringify({ kind: "agent-tools", title: "Tools an agent uses a browser with", trial: true, measured: new Date().toISOString().slice(0, 10), model: process.argv[4], jobs: [...new Set(runs.map((r) => r.job))], rounds: Math.max(...runs.map((r) => r.round)) + 1, candidates: rows.map((r) => ({ name: r.tool, version: versions[r.tool], done: r.done, of: r.n, seconds: round(r.seconds, 1), calls: round(r.calls, 1), tokens: Math.round(r.tokens), fresh: Math.round(r.fresh), cents: round(r.cents, 3) })) }, null, "\t")}\n`);
}

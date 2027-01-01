// Runs one candidate in a fresh process, with the rule of Cloudflare Workers that no code is made from text.
import { performance as p } from "node:perf_hooks";
const [, , file, race] = process.argv;
const { default: r } = await import(race);
// Browser bundles may refer to self at import time. Node has no such alias.
// Give every candidate the same worker global before the clock starts.
if (typeof self === "undefined") Object.defineProperty(globalThis, "self", { value: globalThis, configurable: true });
const t0 = p.now();
const { run } = await import(file);
const start = p.now() - t0;
const same = r.normalise ?? ((x) => x);
let problem = null;
for (const [i, c] of r.cases.entries()) {
	let got;
	try { const answer = run(c.input); got = same(answer?.then ? await answer : answer); } catch (e) { got = `${e}`; }
	if (got !== c.expect && !problem) problem = `case ${i + 1}: ${JSON.stringify(got)}`.slice(0, 160);
}
if (problem) console.log(JSON.stringify({ start, problem }));
else {
	// Only an answer that comes later is awaited.
	const all = async () => { for (const c of r.cases) { const answer = run(c.input); if (answer?.then) await answer; } };
	for (let end = p.now() + 60; p.now() < end; ) await all();
	let n = 0; const t = p.now();
	while (p.now() - t < 120) { await all(); n++; }
	console.log(JSON.stringify({ start, time: ((p.now() - t) / n / r.cases.length) * 1000 }));
}

// node lib/node.mjs <folder with the runs' node-race.jsonl files> : writes results/node.json. The folder comes from `gh run download <id> -D <folder>`.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { median } from "./verdict.mjs";

/** One line per job, one number per Node: the middle of all turns on all machines. */
export function compare(turns) {
	const nodes = [...new Set(turns.map((t) => t.node))].toSorted((a, b) => a.localeCompare(b, "en", { numeric: true }));
	const middle = (of) => Object.fromEntries(nodes.map((n) => [n, Math.round(median(turns.filter((t) => t.node === n).map(of)) * 100) / 100]));
	return { nodes, turns: turns.length / nodes.length, jobs: [...Object.keys(turns[0].jobs).map((job) => ({ job, unit: "ms", by: middle((t) => t.jobs[job]) })), { job: "memory at the end", unit: "MB", by: middle((t) => t.memoryMB) }] };
}

export const nodeTable = (r) => `### The same jobs on each Node\n\n| Job | ${r.nodes.join(" | ")} |\n|---|${r.nodes.map(() => "---|").join("")}\n${r.jobs.map(({ job, unit, by }) => { const best = Math.min(...Object.values(by)); return `| ${job} | ${r.nodes.map((n) => (by[n] === best ? `**${by[n]} ${unit}**` : `${by[n]} ${unit}`)).join(" | ")} |`; }).join("\n")}\n\nMeasured ${r.measured} on ${r.machines} machines of GitHub, ${r.turns} turns for each Node in changing order. The middle value counts. We build and run with ${r.we_use}: ${r.why}`;

if (process.argv[1]?.endsWith("node.mjs")) {
	const folder = process.argv[2], machines = readdirSync(folder);
	const turns = machines.flatMap((m) => readFileSync(join(folder, m, "node-race.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)));
	const old = (() => { try { return JSON.parse(readFileSync("results/node.json", "utf8")); } catch { return {}; } })();
	writeFileSync("results/node.json", `${JSON.stringify({ kind: "node", measured: new Date().toISOString().slice(0, 10), machines: machines.length, we_use: old.we_use ?? "Node 26", why: old.why ?? "it is the newest version with long support. 27 is a test version and waits until it is stable.", ...compare(turns) }, null, "\t")}\n`);
}

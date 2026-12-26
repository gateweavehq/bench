// node lib/ci.mjs <run id> : how long each way of running CI took, by GitHub's own clock. Writes results/ci-strategies.json.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { median } from "./verdict.mjs";

const seconds = (from, to) => (Date.parse(to) - Date.parse(from)) / 1000;

/** One line per way: the middle of its rounds. A way in several jobs ends with its last job and is paid for all of them. */
export function compare(jobs) {
	const rounds = new Map();
	for (const job of jobs) {
		const [question, way, round] = job.name.replace(/ \(.*\)$/, "").split(" / ");
		if (!round) continue;
		const key = JSON.stringify([question, way, round.split(",")[0]]);
		rounds.set(key, [...(rounds.get(key) ?? []), job]);
	}
	const ways = new Map();
	for (const [key, group] of rounds) {
		const [question, way] = JSON.parse(key), id = JSON.stringify([question, way]), seen = ways.get(id) ?? { rounds: 0, failed: 0, wait: [], work: [], paid: [], timed: [] };
		seen.rounds++;
		if (group.some((job) => job.conclusion !== "success")) seen.failed++;
		else {
			const first = group.map((job) => job.started_at).sort()[0], last = group.map((job) => job.completed_at).sort().at(-1);
			seen.wait.push(Math.max(...group.map((job) => seconds(job.created_at, job.started_at))));
			seen.work.push(seconds(first, last));
			// GitHub rounds every job up to a whole minute.
			seen.paid.push(group.reduce((sum, job) => sum + Math.ceil(seconds(job.started_at, job.completed_at) / 60), 0));
			const timed = group.flatMap((job) => job.steps ?? []).filter((step) => step.name.startsWith("timed: ") && step.conclusion === "success");
			if (timed.length) seen.timed.push(timed.reduce((sum, step) => sum + seconds(step.started_at, step.completed_at), 0));
		}
		ways.set(id, seen);
	}
	const middle = (list) => (list.length ? Math.round(median(list) * 10) / 10 : null);
	return [...ways].map(([id, seen]) => { const [question, way] = JSON.parse(id); return { question, way, rounds: seen.rounds, failed: seen.failed, wait: middle(seen.wait), work: middle(seen.work), step: middle(seen.timed), paid: middle(seen.paid) }; }).sort((a, b) => a.question.localeCompare(b.question) || (a.step ?? a.work ?? Infinity) - (b.step ?? b.work ?? Infinity));
}

if (process.argv[2]) {
	const run = process.argv[2], repo = process.env.GITHUB_REPOSITORY ?? "gateweavehq/bench";
	const jobs = execFileSync("gh", ["api", "--paginate", `repos/${repo}/actions/runs/${run}/jobs?per_page=100`, "--jq", ".jobs[] | {name, conclusion, created_at, started_at, completed_at, steps}"], { encoding: "utf8", maxBuffer: 1e8 }).trim().split("\n").map((line) => JSON.parse(line));
	const ways = compare(jobs);
	writeFileSync("results/ci-strategies.json", `${JSON.stringify({ race: "ci-strategies", kind: "ci", title: "Ways to run CI", measured: new Date().toISOString().slice(0, 10), provider: "GitHub Actions", run: `https://github.com/${repo}/actions/runs/${run}`, ways }, null, 2)}\n`);
	for (const w of ways) console.log(`${w.question} | ${w.way}: step ${w.step ?? "-"} s, work ${w.work} s, wait ${w.wait} s, paid ${w.paid} min, failed ${w.failed}/${w.rounds}`);
}

// How the test races turn numbers into a ranking. Kept apart from the race so that a test can feed it made-up numbers.
import { median } from "./verdict.mjs";

const WEIGHT = { whole: 0.5, one: 0.25, cold: 0.25 };

/** A runner that misses a need is shown with all its numbers and not scored: a quick runner that lets a fault through is no help. */
export function runnerScores(candidates, needs) {
	const judged = candidates.map((c) => {
		const missed = needs.filter((n) => !c.checks?.[n.id]).map((n) => n.need);
		const problem = c.problem ?? (missed.length ? `does not: ${missed.join("; ")}` : null);
		return { ...c, missed, right: !problem, problem };
	});
	const right = judged.filter((c) => c.right && typeof c.whole === "number");
	const best = Object.fromEntries(Object.keys(WEIGHT).map((k) => [k, Math.min(...right.map((c) => c[k]).filter((v) => typeof v === "number"))]));
	const ranked = judged.map((c) => {
		if (!c.right || typeof c.whole !== "number") return { ...c, score: 0 };
		let sum = 0;
		for (const [k, share] of Object.entries(WEIGHT)) {
			const same = c[k] <= best[k] * (1 + 2 * (c.noise ?? 0));
			sum += share * (same ? 1 : best[k] / c[k]);
		}
		return { ...c, score: Math.round(sum * 100) / 100 };
	}).sort((a, b) => b.score - a.score || (a.right ? -1 : 1));
	return { ranked, summary: runnerSummary(ranked) };
}

function runnerSummary(ranked) {
	const right = ranked.filter((c) => c.score > 0);
	const quickest = ranked.filter((c) => typeof c.whole === "number").sort((a, b) => a.whole - b.whole)[0];
	const [first, second] = right;
	const lead = !first ? "No runner did everything it must." : !second ? `Only ${first.name} did everything it must.` : second.whole <= first.whole * (1 + 2 * Math.max(first.noise ?? 0, second.noise ?? 0)) ? `${first.name} and ${second.name} are within the noise of each other on the whole suite: these numbers do not separate them.` : `${first.name} leads, ${second.name} next.`;
	const quick = quickest && first && !quickest.right ? ` ${quickest.name} runs the whole suite ${Math.round((first.whole / quickest.whole) * 10) / 10} times as fast as ${first.name}, but misses what the table names.` : "";
	return lead + quick;
}

/** A page is as good as the share of answers it gives like the real browser; time only orders the equal ones. */
export function pageScores(candidates, reference) {
	const ref = candidates.find((c) => c.name === reference);
	const ids = Object.keys(ref.answers);
	const ranked = candidates.map((c) => {
		const differs = ids.filter((id) => c.answers[id] !== ref.answers[id]);
		return { ...c, reference: c.name === reference || undefined, same: ids.length - differs.length, of: ids.length, differs, right: true, problem: null, score: Math.round(((ids.length - differs.length) / ids.length) * 100) / 100 };
	}).sort((a, b) => (a.reference ? 1 : 0) - (b.reference ? 1 : 0) || b.score - a.score || a.time - b.time);
	const cheap = ranked.filter((c) => !c.reference);
	const both = ids.filter((id) => cheap.every((c) => c.differs.includes(id)));
	const summary = `${cheap.map((c) => `${c.name} answers like the browser in ${c.same} of ${c.of}`).join(", ")}.${both.length ? ` Neither does for: ${both.join(", ")}. Test these in a browser.` : ""}`;
	return { ranked, summary };
}

export { median };

const cell = (text) => String(text ?? "").replaceAll("|", "\\|").replace(/[\r\n<>]+/g, " ");
const ms = (v) => (v === undefined ? "-" : v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`);
const versions = (c) => cell(Object.values(c.versions).join(", "));

/** The README table of the runner race. */
export function runnerTable(r) {
	return `### ${r.title}\n\nThe same ${r.candidates[0]?.tests ?? 300} tests in ${r.candidates[0]?.files ?? 30} files for each: plain functions, a fake clock with mocks, and a page from happy-dom. Each runner first has to do what a test runner is for: ${cell(r.needs.map((n) => n.need).join("; "))}. One that does not is shown with its numbers and not scored. Code that runs on Workers is not in this race: \`bun test\` cannot run there, so @cloudflare/vitest-plugin stays.\n\n| Runner | Score | Whole suite | One file | Start | Memory | Misses |\n|---|---|---|---|---|---|---|\n${r.candidates.map((c) => `| ${c.name === r.chosen ? `**${cell(c.name)}**` : cell(c.name)} ${versions(c)} | ${c.score} | ${ms(c.whole)} | ${ms(c.one)} | ${ms(c.cold)} | ${c.memory ?? "-"} MB | ${c.problem ? cell(c.problem.replace(/^does not: /, "")) : "nothing"} |`).join("\n")}\n\nStart is one file with one test, memory is what all processes of a whole run hold at most at once. Measured ${r.measured}, ${r.rounds} rounds in changing order, middle value, ${cell(r.machine)}. ${cell(r.summary)}${r.proposal ? ` ${cell(`${r.proposal.look ? "To look at: " : ""}${r.proposal.why}`)}.` : ""}`;
}

/** The README table of the page race. */
export function pageTable(r) {
	const ref = r.candidates.find((c) => c.reference);
	return `### ${r.title}\n\nTen things our pages do, with the same HTML and code in each; the real browser's answer is the right one.\n\n| Check | ${r.candidates.map((c) => `${cell(c.name)} ${versions(c)}`).join(" | ")} |\n|---|${r.candidates.map(() => "---|").join("")}\n${r.checks.map((k) => `| ${cell(k.what)} | ${r.candidates.map((c) => (c.reference ? cell(c.answers[k.id]) : c.differs.includes(k.id) ? `**${cell(c.answers[k.id])}**` : "same")).join(" | ")} |`).join("\n")}\n| Time for all ten | ${r.candidates.map((c) => ms(c.time)).join(" | ")} |\n\nA bold answer differs from ${cell(ref?.name)}. Measured ${r.measured}, ${r.rounds} rounds, ${cell(r.machine)}. ${cell(r.summary)}`;
}

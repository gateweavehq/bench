// How the test races turn numbers into a ranking. Kept apart from the race so that a test can feed it made-up numbers.
import { median, propose } from "./verdict.mjs";

const WEIGHT = { whole: 0.5, one: 0.25, cold: 0.25 };

/** What each miss that does not exclude costs, the same for every runner. */
export const MISS = 0.15;

/**
 * Each probe's verdict as a check: true, false for a measured miss, or null when the probe did not run as meant,
 * which says nothing about the runner. `why` says what was missed, or why it was not measured.
 */
export function checksFrom(needs, verdicts) {
	const checks = {}, why = {};
	for (const n of needs) {
		const v = verdicts?.[n.id];
		if (v?.valid !== true || typeof v.ok !== "boolean") { checks[n.id] = null; why[n.id] = `not measured: ${v?.why ?? "no answer"}`; continue; }
		checks[n.id] = v.ok;
		if (!v.ok && v.why) why[n.id] = v.why;
	}
	return { checks, why };
}

/** A failing suite with a known test count is evidence. A signal, timeout or unreadable count is not. */
export function measuredSuite(run, count) {
	return !run.hung && Number.isInteger(run.status) && Number.isSafeInteger(count) && count > 0;
}

function completeTiming(c) {
	return (c.rounds === undefined || (Number.isSafeInteger(c.rounds) && c.rounds > 0))
		&& Object.keys(WEIGHT).every((k) => Number.isFinite(c[k]) && c[k] > 0);
}

/**
 * A runner that misses a hard need is shown with all its numbers and not scored: it tells you something false.
 * Every other miss takes MISS off its score. A need that was not measured costs nothing, but leaves a hard one
 * unscored, and makes the whole run inconclusive: it is not to be published as a result.
 * Speed counts the whole suite most, then one file and a start.
 */
export function runnerScores(candidates, needs) {
	const judged = candidates.map((c) => {
		const missed = needs.filter((n) => c.checks?.[n.id] === false);
		const unmeasured = needs.filter((n) => typeof c.checks?.[n.id] !== "boolean");
		const hard = missed.filter((n) => n.hard).map((n) => n.need);
		const hardUnmeasured = unmeasured.filter((n) => n.hard).map((n) => n.need);
		// A measured failure rules a runner out before timing. A runner still
		// competing for speed needs all three timings from a complete round.
		const gap = c.suiteMeasured === false ? "the initial suite run"
			: !c.problem && !hard.length && !completeTiming(c) ? "a complete timing round" : null;
		if (gap) {
			unmeasured.push({ need: gap });
			hardUnmeasured.push(gap);
		}
		const problem = hardUnmeasured.length ? `not measured: ${hardUnmeasured.join("; ")}`
			: c.problem ?? (hard.length ? `does not: ${hard.join("; ")}` : null);
		return { ...c, missed: missed.map((n) => n.need), unmeasured: unmeasured.map((n) => n.need), costs: Math.round(missed.filter((n) => !n.hard).length * MISS * 100) / 100, right: !problem, problem };
	});
	const right = judged.filter((c) => c.right);
	const best = Object.fromEntries(Object.keys(WEIGHT).map((k) => [k, Math.min(...right.map((c) => c[k]))]));
	const ranked = judged.map((c) => {
		if (!c.right) return { ...c, score: 0 };
		let sum = 0;
		for (const [k, share] of Object.entries(WEIGHT)) {
			const same = c[k] <= best[k] * (1 + 2 * (c.noise ?? 0));
			sum += share * (same ? 1 : best[k] / c[k]);
		}
		return { ...c, speed: Math.round(sum * 100) / 100, score: Math.max(0, Math.round((sum - c.costs) * 100) / 100) };
	}).sort((a, b) => b.score - a.score || (a.right ? -1 : 1));
	const inconclusive = ranked.some((c) => c.unmeasured.length);
	return { ranked, inconclusive, summary: runnerSummary(ranked) };
}

/** Incomplete probes are neither evidence to change tools nor evidence to keep one. */
export function testProposal({ ranked, inconclusive }, chosen) {
	return chosen && !inconclusive ? propose(ranked, chosen) : null;
}

function runnerSummary(ranked) {
	const gaps = ranked.filter((c) => c.unmeasured.length).map((c) => `${c.name} (${c.unmeasured.join("; ")})`);
	const warn = gaps.length ? `Inconclusive, not to be published as a result: not measured for ${gaps.join(", ")}. ` : "";
	const scored = ranked.filter((c) => c.right);
	const [first, second] = scored;
	if (!first) return warn ? `${warn}No comparison is available.` : "No runner did what it must.";
	const close = second && Math.abs(first.score - second.score) < 0.05;
	const lead = close ? `${first.name} and ${second.name} score within 0.05 of each other: these numbers do not separate them.` : `${first.name} scores highest${second ? `, ${second.name} next` : ""}.`;
	const out = ranked.filter((c) => !c.right).map((c) => ` ${c.name} is not scored: ${c.problem.replace(/^does not: /, "it misses what a runner must do: ")}.`).join("");
	return warn + lead + out;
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
	const hard = r.needs.filter((n) => n.hard).map((n) => n.need), soft = r.needs.filter((n) => !n.hard).map((n) => n.need);
	const misses = (c) => cell([...c.missed, ...(c.unmeasured ?? []).map((n) => `not measured: ${n}`)].join("; ")) || "nothing";
	const counted = [...new Set(r.candidates.map((c) => c.tests).filter(Boolean))];
	const dropped = r.candidates.filter((c) => c.dropped).map((c) => `${c.name} ${c.dropped}`);
	return `### ${r.title}

${r.inconclusive ? "**Inconclusive: a check did not run as meant, so these numbers are not a result.**\n\n" : ""}The same ${counted.length === 1 ? counted[0] : counted.join(" or ")} tests in ${r.candidates[0]?.files ?? 30} files for each, counted from each runner's own summary: plain functions, a fake clock with mocks, and a page from happy-dom. Two checks come first: a runner that misses one tells you something false, and is shown with its numbers but not scored (${cell(hard.join("; "))}). Three more cost ${r.miss ?? MISS} each from the score, the same for every runner (${cell(soft.join("; "))}). Each check runs once in a folder of its own; a check counts only when its test left a mark that it ran, and a check that must fail also needs the same file without the bug to pass, so a crash or a file that does not load is not read as a result. Code that runs on Workers is not in this race: \`bun test\` cannot run there, so @cloudflare/vitest-plugin stays.

| Runner | Score | Speed | Whole suite | One file | A file with one test | Memory | Does not |
|---|---|---|---|---|---|---|---|
${r.candidates.map((c) => `| ${c.name === r.chosen ? `**${cell(c.name)}**` : cell(c.name)} ${versions(c)} | ${c.right ? c.score : "not scored"} | ${c.speed ?? "-"} | ${ms(c.whole)} | ${ms(c.one)} | ${ms(c.cold)} | ${c.memory ?? "-"} MB | ${misses(c)} |`).join("\n")}

The times are the wall time of each tool's default command, warm: in each round a file with one test, the whole suite and one file of it run one after another in the same folders, and what a tool keeps between runs stays. They do not compare equal isolation (node starts a process for each file, bun runs all files in one, Vitest and Jest each load a file their own way), and none of them is a cold start. A round counts only when all three runs pass and ran every test they hold${dropped.length ? `; rounds dropped: ${cell(dropped.join(", "))}` : "; none was dropped"}. Speed is 1 for the quickest; the whole suite counts half, one file and a file with one test a quarter each. The score is speed less ${r.miss ?? MISS} for each miss: that weight is our choice, not a measurement. Memory is what all processes of a whole run hold at most at once. Measured ${r.measured}, ${r.rounds} rounds in changing order, middle value, ${cell(r.machine)}. ${cell(r.summary)}${!r.inconclusive && r.proposal ? ` ${cell(`${r.proposal.look ? "To look at: " : ""}${r.proposal.why}`)}.` : ""}`;
}

/** The README table of the page race. */
export function pageTable(r) {
	const ref = r.candidates.find((c) => c.reference);
	return `### ${r.title}\n\nTen things our pages do, with the same HTML and code in each; the real browser's answer is the right one.\n\n| Check | ${r.candidates.map((c) => `${cell(c.name)} ${versions(c)}`).join(" | ")} |\n|---|${r.candidates.map(() => "---|").join("")}\n${r.checks.map((k) => `| ${cell(k.what)} | ${r.candidates.map((c) => (c.reference ? cell(c.answers[k.id]) : c.differs.includes(k.id) ? `**${cell(c.answers[k.id])}**` : "same")).join(" | ")} |`).join("\n")}\n| Time for all ten | ${r.candidates.map((c) => ms(c.time)).join(" | ")} |\n\nA bold answer differs from ${cell(ref?.name)}. Measured ${r.measured}, ${r.rounds} rounds, ${cell(r.machine)}. ${cell(r.summary)}`;
}

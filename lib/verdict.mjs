// The rule that turns numbers into a proposal. It is the same for every race, and it never decides alone:
// a candidate that gives a wrong answer is out, and a lead smaller than the noise is no lead.
export const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

/** Half of the middle half of the values, as a share of the median: how much the same thing differs from itself. */
export const noise = (list) => { const s = [...list].sort((a, b) => a - b); const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]; const m = median(s); return m ? (at(0.75) - at(0.25)) / 2 / m : 0; };

const WEIGHT = { size: 0.5, start: 0.25, time: 0.25 };

/** 1 is the best value of each measure; less is worse. Times that differ by less than their noise count as equal. */
export function score(candidates) {
	const right = candidates.filter((c) => c.right);
	const best = {};
	for (const key of Object.keys(WEIGHT)) best[key] = Math.min(...right.map((c) => c[key]).filter((v) => typeof v === "number"));
	return candidates.map((c) => {
		if (!c.right) return { ...c, score: 0 };
		let sum = 0, weight = 0;
		for (const [key, share] of Object.entries(WEIGHT)) {
			if (typeof c[key] !== "number" || !Number.isFinite(best[key])) continue;
			const floor = key === "size" ? 1024 : 0; // below one kilobyte nobody notices a difference
			const same = key !== "size" && c[key] <= best[key] * (1 + 2 * (c.noise ?? 0));
			sum += share * (same ? 1 : (best[key] + floor) / (c[key] + floor));
			weight += share;
		}
		return { ...c, score: weight ? Math.round((sum / weight) * 100) / 100 : 0 };
	}).sort((a, b) => b.score - a.score);
}

/** What to do about the choice we have: keep it, or look at another one that is clearly ahead. */
export function propose(ranked, chosen) {
	const ours = ranked.find((c) => c.name === chosen), first = ranked[0];
	if (!ours) return { look: true, why: `${chosen} was not in the race` };
	if (!ours.right) return { look: true, why: `${chosen} gives a wrong answer: ${ours.problem}` };
	// Scores are published in hundredths. Adding 0.15 in binary can skip an exact tie at the threshold.
	if (first.name !== chosen && Math.round(first.score * 100) - Math.round(ours.score * 100) >= 15) return { look: true, why: `${first.name} scores ${first.score}, ${chosen} ${ours.score}` };
	return { look: false, why: first.name === chosen ? `${chosen} leads` : `${first.name} leads by too little to move` };
}

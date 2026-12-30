import assert from "node:assert/strict";
import { test } from "node:test";
import { propose } from "./verdict.mjs";

test("every lead of fifteen hundredths requests review", () => {
	for (let ours = 0; ours <= 85; ours++) {
		for (const gap of [14, 15]) {
			const ranked = [{ name: "other", score: (ours + gap) / 100, right: true }, { name: "chosen", score: ours / 100, right: true }];
			assert.equal(propose(ranked, "chosen").look, gap === 15, "score " + ours + " and gap " + gap);
		}
	}
});

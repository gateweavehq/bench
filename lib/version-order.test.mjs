import assert from "node:assert/strict";
import { test } from "node:test";
import compare from "semver/functions/compare.js";
import { run } from "../races/version-order/exact.js";

test("ordinary precedence agrees with the package comparator in both directions", () => {
	const versions = [];
	for (const core of ["0.0.0", "1.2.3", "1.2.10", "1.12.0", "10.0.0"]) {
		for (const tail of ["", "+ci", "-0", "-2", "-11", "-0a", "-A", "-a", "-a.0", "-a.0.0", "-a.b", "-a-b", "-a-b.2+ci.4"]) {
			versions.push(core + tail);
		}
	}
	for (const a of versions) for (const b of versions) {
		assert.equal(run([a, b]), Math.sign(compare(a, b)), a + " vs " + b);
	}
});

test("numeric precedence stays exact in core and prerelease segments", () => {
	const ids = [0n, 9n, 10n, 2n ** 53n - 1n, 2n ** 53n, 2n ** 53n + 1n, 10n ** 100n - 1n, 10n ** 100n, 10n ** 100n + 1n];
	for (const pair of [(n) => n + ".0.0", (n) => "0." + n + ".0", (n) => "0.0." + n, (n) => "1.2.3-rc." + n]) {
		for (const a of ids) for (const b of ids) {
			assert.equal(run([pair(a), pair(b)]), a === b ? 0 : a < b ? -1 : 1);
		}
	}
});

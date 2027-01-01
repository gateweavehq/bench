import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = file => JSON.parse(readFileSync(file, "utf8"));
const { dependencies } = read("package.json");
const { choices } = read("choices.json");

// CI installs the frozen lock before this test. Manifest ranges alone cannot
// establish which release produced the published measurement.
test("measured package versions match the frozen installation", () => {
	const mismatches = [];
	for (const { status, race } of choices) {
		if (status !== "measured") continue;
		assert.match(race, /^[a-z][a-z0-9-]{0,62}$/);
		const result = read("results/" + race + ".json");
		assert.equal(result.race, race);
		for (const { name, versions } of result.candidates) {
			// A whole-site candidate installs its own packages, so its own manifest
			// must pin the measured release exactly.
			const own = "races/" + race + "/" + name + "/package.json";
			const pinned = existsSync(own) ? read(own).dependencies : null;
			for (const [pkg, measured] of Object.entries(versions)) {
				assert.match(pkg, /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/);
				// Built-in runners report the host runtime. Only installed
				// packages (including Jest and Vitest) are locked by bun.lock.
				if (race === "test-runners" && pkg === name && ["bun", "node"].includes(pkg)) {
					assert.match(measured, /^\d+\.\d+\.\d+$/);
					continue;
				}
				if (pinned) {
					if (pinned[pkg] !== measured) mismatches.push({ race, name, pkg, measured, pinned: pinned[pkg] });
					continue;
				}
				if (!Object.hasOwn(dependencies, pkg)) {
					// Two majors of one package cannot share its name: an npm: alias such as
					// hono4 for npm:hono@4 is the direct dependency then, pinned exactly.
					const aliases = Object.values(dependencies).filter((spec) => typeof spec === "string" && spec.startsWith("npm:" + pkg + "@"));
					assert.ok(aliases.length, pkg + " must be a direct dependency");
					// Each alias pins its own release: hono4 and hono5 side by side. The measured
					// release must be one of them.
					if (!aliases.some((spec) => spec.slice(("npm:" + pkg + "@").length) === measured)) {
						mismatches.push({ race, name, pkg, measured, pinned: aliases.map((spec) => spec.slice(("npm:" + pkg + "@").length)).join(" or ") });
					}
					continue;
				}
				const installed = read("node_modules/" + pkg + "/package.json");
				assert.equal(installed.name, pkg);
				assert.ok(typeof installed.version === "string" && installed.version.length);
				if (installed.version !== measured) {
					mismatches.push({ race, name, pkg, measured, installed: installed.version });
				}
			}
		}
	}
	assert.deepEqual(mismatches, [], "Re-run affected races with the frozen lock, then regenerate the tables");
});

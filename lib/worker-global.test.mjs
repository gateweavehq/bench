import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

const moduleUrl = (code) => "data:text/javascript," + encodeURIComponent(code);

test("the isolated function runner supports a worker's self without exposing a DOM", () => {
	const candidate = moduleUrl("const scope = self; export const run = () => scope === globalThis && typeof document === 'undefined';");
	const fixture = moduleUrl("export default {cases:[{ input:null, expect:true }]};");
	const result = JSON.parse(execFileSync(process.execPath, ["--disallow-code-generation-from-strings", "lib/child.mjs", candidate, fixture],
		{ encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }));
	assert.equal(result.problem, undefined);
	assert.ok(Number.isFinite(result.start) && Number.isFinite(result.time));
});

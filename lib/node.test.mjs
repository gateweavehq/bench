import assert from "node:assert/strict";
import { test } from "node:test";
import { compare, nodeTable } from "./node.mjs";

const turn = (node, ms, memoryMB) => ({ node, memoryMB, jobs: { start: ms } });

test("the middle of all turns counts, and versions stand in order", () => {
	const r = compare([turn("v26.1.0", 9, 80), turn("v24.0.0", 20, 100), turn("v26.1.0", 1, 90), turn("v24.0.0", 10, 100), turn("v26.1.0", 5, 70), turn("v24.0.0", 30, 100)]);
	assert.deepEqual(r.nodes, ["v24.0.0", "v26.1.0"]);
	assert.equal(r.turns, 3);
	assert.deepEqual(r.jobs[0].by, { "v24.0.0": 20, "v26.1.0": 5 });
	assert.match(nodeTable({ ...r, machines: 1, measured: "today", we_use: "x", why: "y" }), /\| start \| 20 ms \| \*\*5 ms\*\* \|/);
});

// The gate of the agent tool race has to answer a request it cannot read, not stop: every later call of the race goes through it.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("the gate survives a request it cannot read", async () => {
	const free = createServer().listen(0, "127.0.0.1");
	await once(free, "listening");
	const { port } = free.address();
	free.close();
	const gate = spawn(process.execPath, [fileURLToPath(new URL("../races/agent-tools/gate.mjs", import.meta.url))], { env: { PORT: String(port), WORD: "word" }, stdio: ["ignore", "pipe", "ignore"] });
	try {
		await once(gate.stdout, "data");
		const url = `http://127.0.0.1:${port}/word`;
		const bad = await fetch(`${url}/run/chat/completions`, { method: "POST", body: "not json" });
		assert.equal(bad.status, 500);
		assert.equal((await fetch(`${url}/spent`)).status, 200);
	} finally {
		gate.kill();
	}
});

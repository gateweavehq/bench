// Runs inside the container. Same model, same words, same number of steps for every tool.
import { execFile, spawn } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { localBrowser, Stagehand } from "@browserbasehq/stagehand";
import { JOBS, site } from "./site.mjs";
const { GATE, MODEL } = process.env, STEPS = Number(process.env.STEPS ?? 15), ROUNDS = Number(process.env.ROUNDS ?? 3), LIMIT_MS = 180000;
const run = promisify(execFile), only = process.env.ONLY?.split(",");
const RULE = "You drive a web browser. Do the job with as few steps as you can. When it is finished, answer in one short sentence without calling a tool.";
/** One loop for every tool that brings no agent of its own. */
async function loop(base, tools, call, task, rule = RULE) {
	const note = `/out/${base.split("/").at(-2)}.txt`;
	const messages = [{ role: "system", content: rule }, { role: "user", content: task }];
	for (let step = 1; step <= STEPS; step++) {
		const r = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages, tools, max_tokens: 2000 }) }), body = await r.json();
		if (!r.ok) throw new Error(`model: ${JSON.stringify(body).slice(0, 200)}`);
		const m = body.choices[0].message; messages.push({ role: "assistant", content: m.content ?? "", ...(m.tool_calls?.length && { tool_calls: m.tool_calls }) });
		if (!m.tool_calls?.length) return m.content ?? "";
		for (const c of m.tool_calls) { let out; try { out = await call(c.function.name, JSON.parse(c.function.arguments || "{}")); } catch (e) { out = `error: ${e.message}`; } messages.push({ role: "tool", tool_call_id: c.id, content: `${out}`.slice(0, 20000) }); appendFileSync(note, `> ${c.function.name} ${c.function.arguments}\n${`${out}`.slice(0, 600)}\n`); }
	}
	throw new Error(`not finished after ${STEPS} steps`);
}
const words = (line) => [...line.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g)].map((m) => m[1]?.replace(/\\(.)/g, "$1") ?? m[2] ?? m[3]);
/** A command line tool: the model gets one tool that runs its commands, and the tool's own help as the manual. */
async function commandLine(bin, first, help, base, task, session) {
	const env = { ...process.env, GATE: "", HOME: `/tmp/${session}`, AGENT_BROWSER_EXECUTABLE_PATH: "/usr/local/bin/chrome", AGENT_BROWSER_ARGS: "--no-sandbox", PLAYWRIGHT_MCP_EXECUTABLE_PATH: "/usr/local/bin/chrome", PLAYWRIGHT_MCP_SANDBOX: "false" };
	const go = async (args) => { try { const r = await run(bin, [...first, ...args], { env, timeout: 40000, maxBuffer: 5e6 }); return `${r.stdout}${r.stderr}`.trim() || "ok"; } catch (e) { return `error: ${`${e.stdout ?? ""}${e.stderr ?? ""}`.trim() || e.message}`; } };
	const manual = await go(help), name = bin.split("/").at(-1);
	const tools = [{ type: "function", function: { name: "run", description: `Run one ${name} command and get what it prints.`, parameters: { type: "object", properties: { command: { type: "string", description: `The command, starting with ${name}` } }, required: ["command"] } } }];
	try { return await loop(base, tools, (_, { command }) => { const w = words(command); if (w[0] === name) w.shift(); return go(w); }, task, `${RULE}\n\nThe manual of ${name}:\n${manual}`); } finally { await go(["close"]); }
}
const TOOLS = {
	"playwright-mcp": async (base, task) => {
		const client = new Client({ name: "race", version: "1" }), t = new StdioClientTransport({ command: "node_modules/.bin/playwright-mcp", args: ["--headless", "--isolated", "--no-sandbox", "--executable-path", "/usr/local/bin/chrome"], stderr: "ignore" });
		await client.connect(t);
		try { const { tools } = await client.listTools(); return await loop(base, tools.map((x) => ({ type: "function", function: { name: x.name, description: x.description, parameters: x.inputSchema } })), async (name, args) => (await client.callTool({ name, arguments: args })).content.map((c) => c.text ?? "").join("\n"), task); } finally { await client.close(); }
	},
	"playwright-cli": (base, task, id) => commandLine("/race/node_modules/.bin/playwright-cli", [], ["--help"], base, task, id),
	"agent-browser": (base, task, id) => commandLine("/race/node_modules/.bin/agent-browser", ["--session", id], ["skills", "get", "core"], base, task, id),
	// Stagehand 4 has no agent of its own: it acts on and reads a page from a sentence, with a model call for each. So the loop calls it.
	"stagehand": async (base, task) => {
		const browser = await localBrowser.launch({ executablePath: "/usr/local/bin/chrome", headless: true, chromiumSandbox: false });
		const generate = async (q) => {
			const { name, schema } = q.responseFormat, list = q.messages.map((m) => ({ role: m.role, content: [m.content].flat().map((c) => c.text ?? "").join("\n") }));
			const r = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: [{ role: "system", content: q.systemPrompt }, ...list], response_format: { type: "json_schema", json_schema: { name, schema, strict: true } }, max_tokens: 2000 }) }), body = await r.json();
			if (!r.ok) throw new Error(`model: ${JSON.stringify(body).slice(0, 200)}`);
			return { role: "assistant", content: { type: "text", text: body.choices[0].message.content }, outputFormat: "json_schema", structuredContent: JSON.parse(body.choices[0].message.content) };
		};
		let stagehand;
		try {
			stagehand = await Stagehand.create({ browser, model: { generate } });
			const [page] = await browser.context.pages(), one = (name, description, key) => ({ type: "function", function: { name, description, parameters: { type: "object", properties: { [key]: { type: "string" } }, required: [key] } } });
			return await loop(base, [one("goto", "Open an address.", "url"), one("act", "Do one thing on the page, said in one sentence, such as: type ada into the user name field.", "instruction"), one("extract", "Read something from the page, said in one sentence.", "instruction")], async (name, x) => {
				if (name === "goto") { await page.goto(x.url); return "opened"; }
				return JSON.stringify((await stagehand[name](x.instruction)).data ?? "ok");
			}, task);
		} finally { await stagehand?.close().catch(() => {}); await browser.close().catch(() => {}); }
	},
	"browser-use": async (base, task) => { const { stdout } = await run("/py/bin/python", ["browser_use_run.py", task], { env: { ...process.env, BASE: base, STEPS: `${STEPS}` }, timeout: LIMIT_MS, maxBuffer: 5e6 }); return /^ANSWER (.*)$/m.exec(stdout)?.[1] ?? ""; },
};
const s = await site(), results = [], names = Object.keys(TOOLS).filter((n) => !only || only.includes(n));
for (let round = 0; round < ROUNDS; round++) for (const [job, j] of Object.entries(JOBS)) for (const tool of round % 2 ? [...names].reverse() : names) {
	const id = `${tool}-${Object.keys(JOBS).indexOf(job)}-${round}`, t = performance.now(); let answer = "", problem = null; s.clear();
	try { answer = await Promise.race([TOOLS[tool](`${GATE}/${id}/v1`, `Open ${s.home}${j.start} . ${j.say}`, id, s.home + j.start), new Promise((_, no) => setTimeout(() => no(new Error("no answer in time")), LIMIT_MS))]); } catch (e) { problem = `${e.stderr || e.message}`.trim().split("\n").at(-1).slice(0, 200); }
	const done = Boolean(j.judge(s.seen(), `${answer}`)); results.push({ id, tool, job, round, done, seconds: Math.round((performance.now() - t) / 100) / 10, answer: `${answer}`.slice(0, 160), problem });
	console.log(done ? "yes" : "NO ", tool.padEnd(15), job.padEnd(20), `${results.at(-1).seconds} s`, problem ?? "");
	writeFileSync("/out/runs.json", JSON.stringify(results, null, 1));
}
process.exit(0);

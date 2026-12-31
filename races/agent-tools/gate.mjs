// The only way to the model. It runs outside the container, adds the key, counts what every tool uses, and ends the race at the limit.
// The tools see an address and a made-up key, so none of them ever holds ours.
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";
const { ACCOUNT, TOKEN, MODEL, PRICE_IN, PRICE_CACHED, PRICE_OUT, LIMIT = "1", LOG, WORD } = process.env;
let spent = 0;
// A request that fails is answered and logged; unheard, it would end the whole race.
const heard = (answer) => (q, a) => {
	answer(q, a).catch((error) => {
		console.error(error);
		if (!a.headersSent) a.writeHead(500);
		a.end();
	});
};
createServer(heard(async (q, a) => {
	const send = (code, body) => { a.writeHead(code, { "content-type": "application/json" }); a.end(JSON.stringify(body)); };
	const [, word, run, ...rest] = q.url.split("/");
	if (word !== WORD) return send(404, {});
	if (run === "spent") return send(200, { spent });
	let text = ""; for await (const c of q) text += c;
	if (rest.at(-1) === "models") return send(200, { object: "list", data: [{ id: MODEL, object: "model" }] });
	if (spent >= Number(LIMIT)) return send(402, { error: { message: "the race has reached its limit" } });
	const ask = JSON.parse(text); const stream = ask.stream; delete ask.stream; delete ask.stream_options; delete ask.store; delete ask.metadata;
	const t = performance.now(); let r, body;
	for (let i = 0; i < 3; i++) {
		r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai/v1/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json", "x-session-affinity": run }, body: JSON.stringify({ ...ask, model: MODEL, temperature: 0 }) });
		body = await r.json().catch(() => ({ error: { message: `answer ${r.status} is not JSON` } }));
		if (r.status !== 429 && r.status < 500) break; await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
	}
	const u = body.usage ?? {}, cached = u.prompt_tokens_details?.cached_tokens ?? 0, cost = (((u.prompt_tokens ?? 0) - cached) * PRICE_IN + cached * PRICE_CACHED + (u.completion_tokens ?? 0) * PRICE_OUT) / 1e6;
	spent += cost;
	appendFileSync(LOG, `${JSON.stringify({ run, status: r.status, in: u.prompt_tokens ?? 0, cached, out: u.completion_tokens ?? 0, cost, ms: Math.round(performance.now() - t), ...(r.ok ? {} : { why: JSON.stringify(body).slice(0, 300) }) })}\n`);
	if (!stream || !r.ok) return send(r.status, body);
	a.writeHead(200, { "content-type": "text/event-stream" });
	const m = body.choices[0].message; const base = { id: body.id, object: "chat.completion.chunk", created: body.created, model: MODEL };
	a.write(`data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: { ...m, tool_calls: m.tool_calls?.map((c, index) => ({ index, ...c })) }, finish_reason: null }] })}\n\n`);
	a.write(`data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: {}, finish_reason: body.choices[0].finish_reason }], usage: body.usage })}\n\n`); a.end("data: [DONE]\n\n");
})).listen(Number(process.env.PORT ?? 8799), "127.0.0.1", () => console.log("ready"));

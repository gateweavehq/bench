// The platform alone: URLPattern for the routes, everything else by hand.
import { routes, body, LIMIT, toRequest, told } from "./shared.mjs";

const table = routes.map((r) => ({ ...r, match: new URLPattern({ pathname: r.pattern }) }));
const blob = new URLPattern({ pathname: "/blob/:blobone" });

const answer = (status, text, extra) =>
	new Response(text, { status, headers: { "access-control-allow-origin": "*", ...extra } });

const handle = async (request) => {
	const method = request.method;
	let path = new URL(request.url).pathname;
	if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);

	// A preflight is answered before any route.
	if (method === "OPTIONS" && request.headers.get("origin")) return answer(204, null);

	const encode = (status, text) => answer(status, method === "HEAD" ? null : text);

	try {
		if (path === "/session" && method === "GET") {
			const headers = new Headers({ "access-control-allow-origin": "*" });
			headers.append("set-cookie", "one=1; Path=/");
			headers.append("set-cookie", "two=2; Path=/");
			return new Response("ok", { status: 200, headers });
		}
		if (path === "/boom" && method === "GET") throw new Error("boom");
		const up = blob.exec({ pathname: path });
		if (up && method === "POST") {
			// The limit holds without or before reading: past it, the rest is never taken.
			if (Number(request.headers.get("content-length") ?? 0) > LIMIT) return encode(413, "too large");
			let size = 0;
			const pieces = [];
			let over = false;
			for await (const piece of request.body) {
				size += piece.length;
				if (size > LIMIT) { over = true; break; }
				pieces.push(piece);
			}
			if (over) return encode(413, "too large");
			return encode(200, `blob:${decodeURIComponent(up.pathname.groups.blobone)}:${size}`);
		}
		let wrongMethod = false;
		for (const route of table) {
			const found = route.match.exec({ pathname: path });
			if (!found) continue;
			if (route.method !== method && !(method === "HEAD" && route.method === "GET")) {
				wrongMethod = true;
				continue;
			}
			const params = Object.fromEntries(
				Object.entries(found.pathname.groups).map(([k, v]) => [k, decodeURIComponent(v)]),
			);
			return encode(200, body(route.id, params, route.params));
		}
		if (wrongMethod) return encode(405, "method not allowed");
		return encode(404, "not found");
	} catch {
		return encode(500, "internal error");
	}
};

export const run = async (input) => told(await handle(toRequest(input)));

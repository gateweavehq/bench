// itty-router 5, used the way its documentation shows: AutoRouter with the cors helper,
// a catch and a missing answer, before and finally stages for what the library leaves open.
import { AutoRouter, cors, text } from "itty-router";
import { routes, body, LIMIT, toRequest, told } from "./shared.mjs";

const { preflight, corsify } = cors();

const router = AutoRouter({
	before: [preflight],
	catch: () => text("internal error", { status: 500 }),
	missing: () => text("not found", { status: 404 }),
	format: text,
	finally: [corsify],
});

const notAllowed = () => text("method not allowed", { status: 405 });
for (const route of routes) {
	// itty hands the parameters over still encoded; the API answers them decoded.
	const handler = (request) => {
		const source = request.params ?? request;
		const params = Object.fromEntries(route.params.map((n) => [n, decodeURIComponent(source[n] ?? "")]));
		return text(body(route.id, params, route.params));
	};
	if (route.method === "GET") router.get(route.pattern, handler);
	else router.post(route.pattern, handler);
	// A method the route does not allow falls through to this one.
	router.all(route.pattern, notAllowed);
}

router.get("/session", () => {
	const headers = new Headers();
	headers.append("set-cookie", "one=1; Path=/");
	headers.append("set-cookie", "two=2; Path=/");
	return new Response("ok", { status: 200, headers });
});
router.get("/boom", () => {
	throw new Error("boom");
});
router.post("/blob/:blobone", async (request) => {
	if (Number(request.headers.get("content-length") ?? 0) > LIMIT) return text("too large", { status: 413 });
	let size = 0;
	let over = false;
	for await (const piece of request.body) {
		size += piece.length;
		if (size > LIMIT) { over = true; break; }
	}
	if (over) return text("too large", { status: 413 });
	return text(`blob:${request.params?.blobone ?? request.blobone}:${size}`);
});

export const run = async (input) => {
	const request = toRequest(input);
	// A Request's method cannot be rewritten, so a HEAD is routed as the GET it answers like,
	// and its body stays home here.
	if (request.method !== "HEAD") return told(await router.fetch(request));
	const headers = new Headers(request.headers);
	const asGet = new Request(request.url, { method: "GET", headers });
	const response = await router.fetch(asGet);
	return told(new Response(null, { status: response.status, headers: response.headers }));
};

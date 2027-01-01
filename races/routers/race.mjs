// Answer web requests on a Worker: one API of 60 routes with parameters, the same for every
// candidate. What the app must answer is fixed here; how a candidate gets there is its own.
import { routes, body } from "./shared.mjs";

const say = (route, values) => body(route.id, Object.fromEntries(route.params.map((n, i) => [n, values[i]])), route.params);

// Hits across the table: the first, middle and last registered routes, shallow and deep.
const hit = (i, values) => {
	const route = routes[i];
	const path = route.pattern.replace(/:([\w]+)/g, (_, n) => values[route.params.indexOf(n)]);
	return {
		input: { method: route.method, path, body: route.method === "POST" ? "x".repeat(40) : undefined },
		expect: `200|sc0|acao:*|${say(route, values)}`,
	};
};

const big = "y".repeat(1_500_000);
export default {
	title: "Answer web requests on a Worker",
	kind: "function",
	cases: [
		hit(0, ["abc"]),
		hit(1, ["abc", "x9"]),
		hit(15, ["deep", "d2"]),
		hit(29, ["a", "b"]),
		hit(30, ["mid"]),
		hit(44, ["q"]),
		hit(45, ["wide", "w2"]),
		hit(58, ["last"]),
		hit(59, ["zulu", "omega"]),
		hit(2, ["poster"]),
		// A parameter with encoded characters arrives decoded.
		{ input: { method: "GET", path: "/items/caf%C3%A9" }, expect: "200|sc0|acao:*|0|x0=café" },
		// A trailing slash answers as the path without it.
		{ input: { method: "GET", path: "/items/abc/" }, expect: "200|sc0|acao:*|0|x0=abc" },
		// A method the route does not allow is a 405, not a 404.
		{ input: { method: "DELETE", path: "/items/abc" }, expect: "405|sc0|acao:*|method not allowed" },
		// Two cookies set on one answer both arrive.
		{ input: { method: "GET", path: "/session" }, expect: "200|sc2|acao:*|ok" },
		// A CORS preflight answers 204 and repeats the asked headers.
		{ input: { method: "OPTIONS", path: "/items/abc", headers: { Origin: "https://shop.example", "Access-Control-Request-Headers": "x-token, content-type" } }, expect: "204|sc0|acao:*|" },
		// An error thrown in a handler is a plain 500, nothing inside leaks.
		{ input: { method: "GET", path: "/boom" }, expect: "500|sc0|acao:*|internal error" },
		// A body over the size limit is a 413; a small one passes.
		{ input: { method: "POST", path: "/blob/abc", body: big }, expect: "413|sc0|acao:*|too large" },
		{ input: { method: "POST", path: "/blob/abc", body: "hello" }, expect: "200|sc0|acao:*|blob:abc:5" },
		// HEAD answers like GET with nobody home.
		{ input: { method: "HEAD", path: "/items/abc" }, expect: "200|sc0|acao:*|" },
		// A path nothing claims is a plain 404.
		{ input: { method: "GET", path: "/nowhere" }, expect: "404|sc0|acao:*|not found" },
	],
};

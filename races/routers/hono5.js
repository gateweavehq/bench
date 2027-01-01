// Hono 5, used the way its documentation shows: cors, body-limit,
// trailing-slash and method-not-allowed middleware, onError and notFound.
import { Hono } from "hono5";
import { cors } from "hono5/cors";
import { bodyLimit } from "hono5/body-limit";
import { methodNotAllowed } from "hono5/method-not-allowed";
import { setCookie } from "hono5/cookie";
import { routes, body, LIMIT, toRequest, told } from "./shared.mjs";

const app = new Hono();
app.use("*", cors());
app.use(methodNotAllowed({ app, onMethodNotAllowed: (c) => c.text("method not allowed", 405) }));
app.use("/blob/*", bodyLimit({ maxSize: LIMIT, onError: (c) => c.text("too large", 413) }));

for (const route of routes) {
	const handler = (c) => c.text(body(route.id, c.req.param(), route.params));
	if (route.method === "GET") app.get(route.pattern, handler);
	else app.post(route.pattern, handler);
}

app.get("/session", (c) => {
	setCookie(c, "one", "1", { path: "/" });
	setCookie(c, "two", "2", { path: "/" });
	return c.text("ok");
});
app.get("/boom", () => {
	throw new Error("boom");
});
app.post("/blob/:blobone", async (c) => {
	const text = await c.req.text();
	return c.text(`blob:${c.req.param("blobone")}:${text.length}`);
});

app.onError((err, c) => c.text("internal error", 500));
app.notFound((c) => {
	// A trailing slash answers as the path without it: route the trimmed path again.
	const path = new URL(c.req.url).pathname;
	if ((c.req.method === "GET" || c.req.method === "HEAD") && path.length > 1 && path.endsWith("/")) {
		return app.fetch(new Request(new URL(c.req.url).origin + path.slice(0, -1), { method: c.req.method, headers: c.req.raw.headers }));
	}
	return c.text("not found", 404);
});

export const run = async (input) => told(await app.fetch(toRequest(input)));

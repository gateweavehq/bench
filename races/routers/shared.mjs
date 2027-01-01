// The one API every candidate answers, and how a request descriptor becomes a Request.
// Imported by each candidate, so it is bundled into every one of them the same way.

// Sixty routes with parameters, as a small store API would have them. The pattern syntax
// (:name) is the one every candidate here reads. `says` is what the route answers:
// the route's number, then each parameter in the order the pattern names it.
// Sixty resources, so every route's first segment is its own and no two shapes repeat.
const nouns = "items shops orders parts users crates shelves vendors labels boxes tokens quilts anchors beams chains docks eagles flames grapes houses irons jeeps kites lemons metals nurses olives pears quills rivers stones tigers units violets wheels xenon yards zebras apples breads clouds drifts edges forks grains harps inlets jewels knots linens mists notes oaks pipes quests reefs sails thorns urns vines wolfs yarns zephyr".split(" ");
export const routes = [];
for (let i = 0; i < 60; i++) {
	const kind = i % 4;
	const a = nouns[i], b = nouns[(i * 7 + 3) % 60], c = nouns[(i * 13 + 7) % 60];
	const x = `x${i}`, y = `y${i}`;
	if (kind === 0) routes.push({ id: i, method: "GET", pattern: `/${a}/:${x}`, params: [x] });
	if (kind === 1) routes.push({ id: i, method: "GET", pattern: `/${a}/:${x}/${b}/:${y}`, params: [x, y] });
	if (kind === 2) routes.push({ id: i, method: "POST", pattern: `/${a}/:${x}/${b}`, params: [x] });
	if (kind === 3) routes.push({ id: i, method: "GET", pattern: `/${a}/:${x}/${b}/:${y}/${c}`, params: [x, y] });
}

// What a route answers: its number and the parameters in pattern order.
export const body = (id, params, names) => `${id}|${names.map((n) => `${n}=${params[n]}`).join("|")}`;

// The behavior routes beside the sixty.
export const LIMIT = 1_000_000; // POST /blob/:blobone takes at most one megabyte

// A request descriptor becomes the Request a Worker would receive.
export function toRequest(input) {
	const headers = new Headers(input.headers ?? {});
	const body = input.body == null || input.method === "GET" || input.method === "HEAD" ? undefined : input.body;
	if (typeof body === "string" && !headers.has("content-length")) headers.set("content-length", String(body.length));
	return new Request(`https://api.example.test${input.path}`, {
		method: input.method ?? "GET",
		headers,
		body,
	});
}

// The answer as one comparable string: status, how many cookies were set,
// the CORS answer to everybody, and the body.
export async function told(response) {
	const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie().length : 0;
	const text = await response.text();
	return `${response.status}|sc${cookies}|acao:${response.headers.get("access-control-allow-origin") ?? "-"}|${text}`;
}

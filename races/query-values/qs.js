import { parse } from "qs";

export function run(input) {
	const { tag } = parse(input, { depth: 0, plainObjects: true, arrayLimit: 100, ignoreQueryPrefix: true });
	return tag === undefined ? [] : Array.isArray(tag) ? tag : [tag];
}

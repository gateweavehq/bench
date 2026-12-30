import queryString from "query-string";

export function run(input) {
	const { tag } = queryString.parse(input, { sort: false });
	return tag === undefined ? [] : Array.isArray(tag) ? tag : [tag];
}

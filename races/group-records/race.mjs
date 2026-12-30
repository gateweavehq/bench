// Build a string-keyed index. Input order within each group matters. Key order does not.
const record = (key, id) => ({ key, id });
const cases = [
	[[], []],
	[[record("in review", 1), record("next", 2), record("in review", 3)], [["in review", [1, 3]], ["next", [2]]]],
	[[record("10", 2), record("2", 3), record("10", 4)], [["10", [2, 4]], ["2", [3]]]],
	[[record("toString", 1), record("__proto__", 2), record("constructor", 3)], [["__proto__", [2]], ["constructor", [3]], ["toString", [1]]]],
	[[record("İ", 6), record("i", 7), record("", 8)], [["", [8]], ["i", [7]], ["İ", [6]]]],
	[[record("x", 4), record("x", 4)], [["x", [4, 4]]]],
];
const ids = Array.from({ length: 32 }, (_, i) => i);
cases.push([ids.flatMap((id) => [record("a", id), record("b", id), record("c", id)]), [["a", ids], ["b", ids], ["c", ids]]]);
export default {
	title: "Group records by a string key",
	kind: "function",
	cases: cases.map(([input, values]) => ({ input, expect: JSON.stringify(values) })),
	normalise(groups) {
		const entries = groups instanceof Map ? [...groups] : Object.entries(groups);
		return JSON.stringify(entries.map(([key, rows]) => [key, rows.map((r) => r.id)])
			.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
	},
};

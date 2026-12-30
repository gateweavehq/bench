// Read one repeated filter from a well-formed form-encoded query, in input order.
const repeated = (count) => {
	const values = Array.from({ length: count }, (_, i) => String(i));
	return [values.map((value) => "tag=" + value).join("&"), values];
};
export default {
	title: "Read a repeated URL filter",
	kind: "function",
	normalise: JSON.stringify,
	cases: [
		["", []],
		["category=tag&text=tag%3Ddemo", []],
		["tag=day&tag=night&tag=day", ["day", "night", "day"]],
		["tag=", [""]],
		["?tag=A&tag=B", ["A", "B"]],
		repeated(21),
		repeated(100),
		["tag=one+two&lang=en&tag=%2B&tag=", ["one two", "+", ""]],
		["tag=%26%3D%23%2C%25", ["&=#,%"]],
		["%74ag=%C4%B0zmir&tag=%E0%B9%84%E0%B8%97%E0%B8%A2", ["İzmir", "ไทย"]],
		["tag=1&tag=false&tag=null", ["1", "false", "null"]],
		["Tag=A&tag=B&tags=C", ["B"]],
		["tag=x&tag%5B%5D=y&tag%5B1%5D=z", ["x"]],
	].map(([input, values]) => ({ input, expect: JSON.stringify(values) })),
};

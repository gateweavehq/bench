// One form, checked the way a sign-up or a booking is. Every candidate must accept and refuse the same inputs.
const good = { email: "a@example.com", name: "Ada", age: 33, lang: "en", tags: ["a", "b"], address: { city: "Muğla", zip: "09400" } };
export default {
	title: "Check data from a form or an API",
	kind: "function",
	cases: [
		{ input: good, expect: true },
		{ input: { ...good, note: "late arrival" }, expect: true },
		{ input: { ...good, age: -1 }, expect: false },
		{ input: { ...good, email: "nobody" }, expect: false },
		{ input: { ...good, lang: "xx" }, expect: false },
		{ input: { ...good, tags: Array(11).fill("a") }, expect: false },
		{ input: { ...good, address: { city: "", zip: "x" } }, expect: false },
		{ input: null, expect: false },
	],
};

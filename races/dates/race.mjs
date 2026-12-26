// What our booking pages do with a date: add days across the end of a year, count nights, write it out.
export default {
	title: "Work with a calendar date",
	kind: "function",
	cases: [
		{ input: ["2026-12-26", 7], expect: "2027-01-02 7 2 January 2027" },
		{ input: ["2028-02-28", 2], expect: "2028-03-01 2 1 March 2028" },
		{ input: ["2026-03-28", 3], expect: "2026-03-31 3 31 March 2026" },
	],
};

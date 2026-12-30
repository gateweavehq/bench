// User-perceived characters. The fixture boundaries are explicit, independent of the contenders.
const examples = [
	[], ["A", "B", "C"], ["\r\n", "a", "\n"], ["e\u0301", "ñ", "a\u0308\u0301"],
	["ก้", "ปิ"], ["İ", "s", "t", "a", "n", "b", "u", "l"], ["\u1100\u1161\u11a8", "한"],
	["👍🏽", "👩🏿‍💻", "✈️"], ["🇹🇷", "🇲🇾", "🇸🇬", "🇮🇩"], ["#️⃣", "1️⃣"],
	["👨‍👩‍👧‍👦", " ", "👨‍👧"], ["क्ष"],
	Array.from({ length: 48 }, (_, i) => i % 2 ? "🏝️" : "o\u0308"),
];
export default {
	title: "Split labels at grapheme boundaries",
	kind: "function",
	normalise: JSON.stringify,
	cases: examples.map((parts) => ({ input: parts.join(""), expect: JSON.stringify(parts) })),
};

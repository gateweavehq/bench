// A CSV file somebody uploads, read into rows of text. The app knows the separator. A file with a quote that
// never closes is refused, not guessed at. A case gives the text whole, or the bytes in the parts they arrive in.
const bytes = (text) => new TextEncoder().encode(text);
const cut = (text, ...at) => {
	const all = bytes(text);
	return [0, ...at].map((from, i) => all.slice(from, at[i] ?? all.length));
};
// Where the bytes of `part` start, so that a cut falls where it is meant to.
const byteAt = (text, part) => bytes(text.slice(0, text.indexOf(part))).length;
const cutInside = (text, ...places) => cut(text, ...places.map(([part, offset]) => byteAt(text, part) + offset));

const big = Array.from({ length: 50_000 }, (_, i) => [String(i), `Guest ${i}`, i % 10 ? "paid" : "open, to pay", i % 7 ? "" : 'said "yes"']);
const bigText = big.map(([a, b, c, d]) => `${a},${b},${c.includes(",") ? `"${c}"` : c},${d ? `"${d.replaceAll('"', '""')}"` : ""}\r\n`).join("");

const split = 'id,name\r\n1,Çeşme\r\n2,"ไทย 😀 ""x"""\r\n3,son\r\n';

const text = (name, value, rows, delimiter = ",") => ({ name, input: { text: value, delimiter }, rows });
const parts = (name, value, rows, delimiter = ",") => ({ name, input: { parts: value, delimiter }, rows });

const cases = [
	text("CRLF", "name,city\r\nAda,Berlin\r\nCan,İzmir\r\n", [["name", "city"], ["Ada", "Berlin"], ["Can", "İzmir"]]),
	text("LF", "name,city\nAda,Berlin\n", [["name", "city"], ["Ada", "Berlin"]]),
	text("quotes inside quotes", '"say ""yes""","""","a,""b"""\r\n', [['say "yes"', '"', 'a,"b"']]),
	text("line breaks inside a cell", 'id,note\r\n1,"one\ntwo"\r\n2,"three\r\nfour"\r\n', [["id", "note"], ["1", "one\ntwo"], ["2", "three\r\nfour"]]),
	text("semicolons, German Excel", 'Name;Betrag;Notiz\r\nMüller;1.234,50;"a; b"\r\n', [["Name", "Betrag", "Notiz"], ["Müller", "1.234,50", "a; b"]], ";"),
	text("tabs, Turkish Excel", 'Ad\tTutar\tNot\r\nŞükrü\t12,50\t"""acil"""\r\n', [["Ad", "Tutar", "Not"], ["Şükrü", "12,50", '"acil"']], "\t"),
	text("byte order mark", '\uFEFF"Ad";"Şehir"\r\nIşıl;Muğla\r\n', [["Ad", "Şehir"], ["Işıl", "Muğla"]], ";"),
	text("empty cells and an empty row of cells", "a,,c\r\n,,\r\n,b,\r\n", [["a", "", "c"], ["", "", ""], ["", "b", ""]]),
	text("a quote that never closes", 'id,name\r\n1,"Ada\r\n2,Can\r\n', "refused"),
	text("last line without an end", "a,b\r\n1,2", [["a", "b"], ["1", "2"]]),
	text("50,000 rows", bigText, big),
	// Inside Ç (2 bytes), a Thai letter (3) and an emoji (4).
	parts("cut inside a character", cutInside(split, ["Ç", 1], ["ไ", 2], ["😀", 2]), [["id", "name"], ["1", "Çeşme"], ["2", 'ไทย 😀 "x"'], ["3", "son"]]),
	parts("cut between CR and LF and between two quotes", cutInside(split, ["\r\n1", 1], ['""x', 1], ["son", 1]), [["id", "name"], ["1", "Çeşme"], ["2", 'ไทย 😀 "x"'], ["3", "son"]]),
];

export default {
	title: "Read an uploaded CSV file",
	kind: "function",
	// Two of the parsers are built on Node's streams. On Workers that needs nodejs_compat.
	platform: "node",
	normalise: (answer) => (typeof answer === "string" ? answer : JSON.stringify(answer)),
	cases: cases.map(({ name, input, rows }) => ({ name, input, expect: typeof rows === "string" ? rows : JSON.stringify(rows) })),
};

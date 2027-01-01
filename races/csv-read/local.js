// This reader takes no parts: the platform's decoder joins them, keeping a cut character whole.
const decode = (parts) => {
	const decoder = new TextDecoder();
	return parts.map((part) => decoder.decode(part, { stream: true })).join("") + decoder.decode();
};

// RFC 4180 with any one-character separator. A byte order mark and blank lines are skipped.
function rows(text, delimiter) {
	const out = [];
	const end = text.length;
	const plain = new RegExp(`[${delimiter === "\t" ? "\\t" : `\\${delimiter}`}\\r\\n]`, "g");
	let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
	let row = [];
	while (at < end) {
		let value;
		if (text[at] === '"') {
			value = "";
			let from = at + 1;
			for (;;) {
				const quote = text.indexOf('"', from);
				if (quote < 0) throw new Error("a quote never closes");
				value += text.slice(from, quote);
				at = quote + 1;
				if (text[at] !== '"') break;
				value += '"';
				from = at + 1;
			}
			if (at < end && text[at] !== delimiter && text[at] !== "\r" && text[at] !== "\n") throw new Error("text after a closing quote");
		} else {
			plain.lastIndex = at;
			const stop = plain.exec(text)?.index ?? end;
			value = text.slice(at, stop);
			const blank = !row.length && !value && text[stop] !== delimiter;
			at = stop;
			if (blank) {
				at += text[at] === "\r" && text[at + 1] === "\n" ? 2 : 1;
				continue;
			}
		}
		row.push(value);
		if (text[at] === delimiter) {
			at++;
			if (at === end) row.push("");
			else continue;
		}
		out.push(row);
		row = [];
		at += text[at] === "\r" && text[at + 1] === "\n" ? 2 : 1;
	}
	return out;
}

export const run = ({ text, parts, delimiter }) => {
	try {
		return rows(text ?? decode(parts), delimiter);
	} catch {
		return "refused";
	}
};

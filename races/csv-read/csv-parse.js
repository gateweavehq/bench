import { parse as stream } from "csv-parse";
import { parse } from "csv-parse/sync";

const options = (delimiter) => ({ delimiter, bom: true, skip_empty_lines: true });

const read = (parts, delimiter) =>
	new Promise((resolve, reject) => {
		const rows = [];
		const parser = stream(options(delimiter));
		parser.on("data", (row) => rows.push(row)).on("end", () => resolve(rows)).on("error", reject);
		for (const part of parts) parser.write(Buffer.from(part));
		parser.end();
	});

export const run = ({ text, parts, delimiter }) => {
	if (parts) return read(parts, delimiter);
	try {
		return parse(text, options(delimiter));
	} catch {
		return "refused";
	}
};

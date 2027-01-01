import Papa from "papaparse";

const options = (delimiter) => ({ delimiter, skipEmptyLines: true });

// Parts go the documented way of Node: a stream of bytes piped into Papa.NODE_STREAM_INPUT.
const stream = (parts, delimiter) =>
	new Promise((resolve, reject) => {
		const rows = [];
		const parser = Papa.parse(Papa.NODE_STREAM_INPUT, options(delimiter));
		parser.on("data", (row) => rows.push(row)).on("end", () => resolve(rows)).on("error", reject);
		for (const part of parts) parser.write(Buffer.from(part));
		parser.end();
	});

export const run = ({ text, parts, delimiter }) => {
	if (parts) return stream(parts, delimiter);
	const { data, errors } = Papa.parse(text, options(delimiter));
	return errors.length ? "refused" : data;
};

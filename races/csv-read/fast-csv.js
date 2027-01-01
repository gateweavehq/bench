import { parse } from "@fast-csv/parse";

export const run = ({ text, parts, delimiter }) =>
	new Promise((resolve) => {
		const rows = [];
		const parser = parse({ delimiter });
		parser.on("data", (row) => rows.push(row)).on("end", () => resolve(rows)).on("error", () => resolve("refused"));
		for (const part of parts ?? [text]) parser.write(parts ? Buffer.from(part) : part);
		parser.end();
	});

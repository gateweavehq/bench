import Papa from "papaparse";

export const run = (rows) => Papa.unparse(rows, { header: false, newline: "\n" });

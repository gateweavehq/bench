import { group } from "d3-array";

export const run = (rows) => group(rows, (row) => row.key);

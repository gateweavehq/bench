import groupBy from "lodash-es/groupBy.js";

export const run = (rows) => groupBy(rows, (row) => row.key);

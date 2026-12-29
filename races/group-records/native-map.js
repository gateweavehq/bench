export const run = (rows) => Map.groupBy(rows, (row) => row.key);

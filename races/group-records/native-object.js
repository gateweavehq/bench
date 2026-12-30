export const run = (rows) => Object.groupBy(rows, (row) => row.key);

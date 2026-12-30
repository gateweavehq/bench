// This encoder assumes trusted text cells. Spreadsheet formula policy belongs at the export boundary.
const field = (value) => /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
export const run = (rows) => rows.map((row) => row.map(field).join(",")).join("\n");

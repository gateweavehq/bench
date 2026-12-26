// No library: a calendar date is a day in UTC, and Intl writes it.
const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const run = ([from, days]) => { const a = Date.parse(from), b = a + days * 864e5; return `${new Date(b).toISOString().slice(0, 10)} ${(b - a) / 864e5} ${long.format(b)}`; };

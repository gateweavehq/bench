import { DateTime } from "luxon";
export const run = ([from, days]) => { const a = DateTime.fromISO(from, { zone: "utc" }), b = a.plus({ days }); return `${b.toISODate()} ${b.diff(a, "days").days} ${b.setLocale("en-GB").toFormat("d MMMM yyyy")}`; };

import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
export const run = ([from, days]) => { const a = parseISO(from), b = addDays(a, days); return `${format(b, "yyyy-MM-dd")} ${differenceInCalendarDays(b, a)} ${format(b, "d MMMM yyyy")}`; };

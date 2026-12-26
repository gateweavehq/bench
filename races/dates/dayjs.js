import dayjs from "dayjs";
export const run = ([from, days]) => { const a = dayjs(from), b = a.add(days, "day"); return `${b.format("YYYY-MM-DD")} ${b.diff(a, "day")} ${b.format("D MMMM YYYY")}`; };

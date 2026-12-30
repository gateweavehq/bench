import moment from "moment";

export const run = ([from, days]) => {
	const a = moment.utc(from), b = a.clone().add(days, "days");
	return `${b.format("YYYY-MM-DD")} ${b.diff(a, "days")} ${b.format("D MMMM YYYY")}`;
};

import * as y from "yup";

const schema = y.object({
	email: y.string().email().required(),
	name: y.string().min(1).max(80).defined(),
	age: y.number().integer().min(0).max(120).defined(),
	lang: y.string().oneOf(["en", "th", "tr"]).defined(),
	tags: y.array(y.string().max(20).defined()).max(10).defined(),
	address: y.object({ city: y.string().min(1).defined(), zip: y.string().matches(/^\d{4,6}$/).defined() }).defined(),
	note: y.string().optional(),
}).defined();

export const run = (input) => schema.isValidSync(input, { strict: true });

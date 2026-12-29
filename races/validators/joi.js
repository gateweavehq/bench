import Joi from "joi";

const schema = Joi.object({
	email: Joi.string().email({ tlds: { allow: false } }).required(),
	name: Joi.string().min(1).max(80).required(),
	age: Joi.number().integer().min(0).max(120).required(),
	lang: Joi.string().valid("en", "th", "tr").required(),
	tags: Joi.array().items(Joi.string().allow("").max(20)).max(10).required(),
	address: Joi.object({ city: Joi.string().min(1).required(), zip: Joi.string().pattern(/^\d{4,6}$/).required() }).unknown().required(),
	note: Joi.string().allow(""),
}).unknown().required();

export const run = (input) => !schema.validate(input, { convert: false }).error;

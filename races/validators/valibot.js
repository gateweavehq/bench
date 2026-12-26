import * as v from "valibot";
const S = v.object({ email: v.pipe(v.string(), v.email()), name: v.pipe(v.string(), v.minLength(1), v.maxLength(80)), age: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(120)), lang: v.picklist(["en", "th", "tr"]), tags: v.pipe(v.array(v.pipe(v.string(), v.maxLength(20))), v.maxLength(10)), address: v.object({ city: v.pipe(v.string(), v.minLength(1)), zip: v.pipe(v.string(), v.regex(/^\d{4,6}$/)) }), note: v.optional(v.string()) });
export const run = (input) => v.safeParse(S, input).success;

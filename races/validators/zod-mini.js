import * as z from "zod/mini";
const S = z.object({ email: z.email(), name: z.string().check(z.minLength(1), z.maxLength(80)), age: z.int().check(z.minimum(0), z.maximum(120)), lang: z.enum(["en", "th", "tr"]), tags: z.array(z.string().check(z.maxLength(20))).check(z.maxLength(10)), address: z.object({ city: z.string().check(z.minLength(1)), zip: z.string().check(z.regex(/^\d{4,6}$/)) }), note: z.optional(z.string()) });
export const run = (input) => S.safeParse(input).success;

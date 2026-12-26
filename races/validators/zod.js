import { z } from "zod";
const S = z.object({ email: z.email(), name: z.string().min(1).max(80), age: z.number().int().min(0).max(120), lang: z.enum(["en", "th", "tr"]), tags: z.array(z.string().max(20)).max(10), address: z.object({ city: z.string().min(1), zip: z.string().regex(/^\d{4,6}$/) }), note: z.string().optional() });
export const run = (input) => S.safeParse(input).success;

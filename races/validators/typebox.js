import { Type as T } from "typebox";
import { Check } from "typebox/value";
const S = T.Object({ email: T.String({ pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$" }), name: T.String({ minLength: 1, maxLength: 80 }), age: T.Integer({ minimum: 0, maximum: 120 }), lang: T.Union([T.Literal("en"), T.Literal("th"), T.Literal("tr")]), tags: T.Array(T.String({ maxLength: 20 }), { maxItems: 10 }), address: T.Object({ city: T.String({ minLength: 1 }), zip: T.String({ pattern: "^\\d{4,6}$" }) }), note: T.Optional(T.String()) });
export const run = (input) => Check(S, input);

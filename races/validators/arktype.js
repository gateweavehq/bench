import { type } from "arktype";
const S = type({ email: "string.email", name: "1 <= string <= 80", age: "0 <= number.integer <= 120", lang: "'en' | 'th' | 'tr'", tags: "(string <= 20)[] <= 10", address: { city: "string >= 1", zip: /^\d{4,6}$/ }, "note?": "string" });
export const run = (input) => !(S(input) instanceof type.errors);

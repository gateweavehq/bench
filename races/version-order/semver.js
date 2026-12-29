import compare from "semver/functions/compare.js";

export const run = ([a, b]) => compare(a, b);

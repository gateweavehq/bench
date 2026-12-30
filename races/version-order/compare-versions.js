import { compareVersions } from "compare-versions";

export const run = ([a, b]) => compareVersions(a, b);

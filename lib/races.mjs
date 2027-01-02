// The races `bun run race` can run by itself. One with a Dockerfile runs in its own container with its own run.sh,
// and may cost money; one without a race.mjs has its own repeatable command in its README.
import { existsSync, readdirSync } from "node:fs";

export const racesHere = () => readdirSync("races").filter((r) => !existsSync(`races/${r}/Dockerfile`) && existsSync(`races/${r}/race.mjs`));

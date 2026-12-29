import { splitGraphemes } from "unicode-segmenter/grapheme";

export const run = (text) => [...splitGraphemes(text)];

import Graphemer from "graphemer";

const segmenter = new Graphemer.default();
export const run = (text) => segmenter.splitGraphemes(text);

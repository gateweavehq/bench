const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });

export const run = (text) => Array.from(segmenter.segment(text), (part) => part.segment);

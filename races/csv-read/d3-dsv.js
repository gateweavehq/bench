import { dsvFormat } from "d3-dsv";

// This reader takes no parts: the platform's decoder joins them, keeping a cut character whole.
const decode = (parts) => {
	const decoder = new TextDecoder();
	return parts.map((part) => decoder.decode(part, { stream: true })).join("") + decoder.decode();
};

export const run = ({ text, parts, delimiter }) => dsvFormat(delimiter).parseRows(text ?? decode(parts));

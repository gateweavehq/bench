import { correction, generate } from "lean-qr";
import { toSvgSource } from "lean-qr/extras/svg";
// It raises the level when there is room, unless told the most it may use. The quiet zone is its default.
export const run = ({ text, level }) => {
	try {
		const code = generate(text, { minCorrectionLevel: correction[level], maxCorrectionLevel: correction[level] });
		return toSvgSource(code);
	} catch { return null; }
};

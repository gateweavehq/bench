import { renderSVG } from "uqr";
// Its quiet zone is 1 module unless asked; 4 is what a code needs.
export const run = ({ text, level }) => {
	try { return renderSVG(text, { ecc: level, border: 4 }); } catch { return null; }
};

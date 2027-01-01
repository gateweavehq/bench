import qrcode from "qrcode-generator";
// Its README: replace stringToBytes to encode text beyond one byte a character.
const encoder = new TextEncoder();
qrcode.stringToBytes = (text) => [...encoder.encode(text)];
// The quiet zone of 4 modules is its default.
export const run = ({ text, level }) => {
	try {
		const code = qrcode(0, level);
		code.addData(text);
		code.make();
		return code.createSvgTag({ scalable: true });
	} catch { return null; }
};

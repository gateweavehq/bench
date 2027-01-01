import QRCodeStyling from "qr-code-styling";
// It draws into a page: the race gives it one, as a browser would. Its margin is in pixels, and 40 of
// 300 leaves at least 4 modules at every size.
export const run = async ({ text, level }) => {
	try {
		const code = new QRCodeStyling({ type: "svg", width: 300, height: 300, margin: 40, data: text, qrOptions: { errorCorrectionLevel: level } });
		return await (await code.getRawData("svg")).text();
	} catch { return null; }
};

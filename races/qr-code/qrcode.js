import QRCode from "qrcode";
// The quiet zone of 4 modules is its default.
export const run = async ({ text, level }) => {
	try { return await QRCode.toString(text, { type: "svg", errorCorrectionLevel: level }); } catch { return null; }
};

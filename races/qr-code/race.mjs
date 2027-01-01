// Draw a QR code as SVG from text. The answer is read back by programs of other authors: resvg draws the
// SVG, jsQR reads the picture, and the error level and the quiet zone are taken from the drawn modules.
//
// Not measured: phone cameras, print, logos and other styling (what qr-code-styling is for), text that is
// only digits or capitals beyond what a library picks by itself, and drawing in a real browser: this runs
// in Node, and qr-code-styling draws into jsdom. "One run" is the mean over the cases, so the two largest
// codes weigh most in it; a short link takes each of them about a millisecond or less.
import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import { JSDOM } from "jsdom";

// qr-code-styling draws into a page. A visitor's browser has one already, so it is not counted as sent.
const { window } = new JSDOM("<!doctype html>");
globalThis.window ??= window;
for (const name of ["document", "XMLSerializer", "Image", "Node"]) globalThis[name] ??= window[name];

// The two bits of the format information that name the error level, after its mask.
const LEVELS = { "01": "L", "00": "M", "11": "Q", "10": "H" };

function read(svg) {
	if (svg === null) return "refused";
	// A browser takes url('#id'), resvg only url(#id): the same picture, written its way.
	const drawn = svg.replace(/url\('([^']*)'\)/g, "url($1)");
	// jsQR misses some clean pictures at one size and reads them at another, as a camera gets more than
	// one look: the first of three sizes it can read counts.
	let image, found;
	for (const size of [1480, 900, 600]) {
		image = new Resvg(drawn, { background: "white", fitTo: { mode: "width", value: size } }).render();
		found = jsQR(new Uint8ClampedArray(image.pixels), image.width, image.height, { inversionAttempts: "dontInvert" });
		if (found) break;
	}
	if (!found) return "cannot be read";
	const { width, height, pixels } = image;
	const dark = (x, y) => pixels[(Math.floor(y) * width + Math.floor(x)) * 4] < 128;
	let left = width, top = height, right = 0, bottom = 0;
	for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (dark(x, y)) {
		left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
	}
	const count = 17 + 4 * found.version, module = (right - left) / count;
	const bit = (column) => Number(dark(left + (column + 0.5) * module, top + 8.5 * module));
	const level = LEVELS[`${bit(0) ^ 1}${bit(1)}`];
	const quiet = Math.min(left, top, width - right, height - bottom) / module;
	let text;
	try { text = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(found.binaryData)); } catch { return "bytes that are not UTF-8"; }
	// A drawn edge can fall between two pixels, so a little under 4 is 4.
	return `${quiet < 3.9 ? "quiet zone under 4 modules, " : ""}${level} ${text}`;
}

const link = "https://example.com/r/a1B2c3";
const long = `https://example.com/search?${"q=phuket+island+tour&".repeat(20)}`.slice(0, 300);
const answers = (text, level = "M") => ({ input: { text, level }, expect: `${level} ${text}` });

export default {
	title: "Draw a QR code as SVG from text",
	kind: "function",
	normalise: read,
	cases: [
		answers(link),
		answers(long),
		answers("İstanbul'da şoför: ılık çığ, ĞÜŞİÖÇ"),
		answers("ยินดีต้อนรับสู่ภูเก็ต ราคา ๑,๒๐๐ บาท"),
		answers("Your table is ready 🎉👨‍👩‍👧🇹🇭"),
		answers(link, "L"),
		answers(link, "Q"),
		answers(link, "H"),
		// The most bytes the largest code holds, at the lowest and the highest level, and one byte too many.
		answers("a".repeat(2953), "L"),
		answers("a".repeat(1273), "H"),
		{ input: { text: "a".repeat(2954), level: "L" }, expect: "refused" },
	],
};

// Races that need a page. Chrome gives the time that counts; the others must give the same right answers.
import { chromium, firefox, webkit } from "playwright-core";
import * as esbuild from "esbuild";
import { icons } from "./icon-gate.mjs";
import { motion } from "./motion-gate.mjs";

// BENCH_CHROME_PATH names a Chrome that is already on the machine.
const chrome = process.env.BENCH_CHROME_PATH ? { executablePath: process.env.BENCH_CHROME_PATH } : { channel: process.env.BENCH_CHROME ?? "chrome" };

/** WebKit is the engine of Safari, not Safari itself. The phone is Chrome with a processor made four times slower. */
const ENGINES = {
	chrome: { type: chromium, options: chrome },
	phone: { type: chromium, options: chrome, slower: 4 },
	firefox: { type: firefox },
	webkit: { type: webkit },
};
const wanted = (process.env.BENCH_ENGINES ?? "chrome").split(",");

const page$ = `import { createRoot } from "react-dom/client"; import { createElement as h } from "react"; import C from "ENTRY";
const data = Array.from({ length: 90 }, (_, x) => ({ x, y: 50 + Math.round(40 * Math.sin(x / 7)) })); window.data = data;
window.start = () => new Promise((done) => { const t = performance.now(); createRoot(document.getElementById("app")).render(h(C, { data })); const look = () => document.querySelector("#app svg path, #app canvas, #app button") ? done(performance.now() - t) : requestAnimationFrame(look); look(); });`;

async function dialog(page) {
	const problems = [];
	await page.evaluate(() => window.start());
	const box = page.getByRole("dialog");
	const time = await page.evaluate(() => new Promise((done) => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent === "Open"); b.focus(); const t = performance.now(); const seen = () => { const d = document.querySelector("[role=dialog],dialog[open]"); return d?.getBoundingClientRect().height ? done(performance.now() - t) : requestAnimationFrame(seen); }; b.click(); seen(); }));
	const must = async (what, test) => { try { if (!(await test())) problems.push(what); } catch { problems.push(what); } };
	await must("has no name for a screen reader", async () => (await page.getByRole("dialog", { name: "Cancel the booking?" }).count()) === 1);
	await must("the focus does not move into it", () => page.waitForFunction(() => !!document.activeElement?.closest("[role=dialog],dialog"), null, { timeout: 1500 }));
	await must("Tab leaves it for the page behind", async () => { for (let i = 0; i < 5; i++) await page.keyboard.press("Tab"); return page.evaluate(() => document.activeElement?.id !== "behind"); });
	await must("the page behind can still be read or pressed", () => page.evaluate(() => { const b = document.getElementById("behind"); return !!b.closest("[inert],[aria-hidden=true]") || !!document.querySelector("dialog:modal, [role=dialog][aria-modal=true]"); }));
	await page.keyboard.press("Escape");
	await must("Escape does not close it", async () => { await box.waitFor({ state: "hidden", timeout: 1500 }); return true; });
	await must("the focus does not go back to the button", () => page.waitForFunction(() => document.activeElement?.textContent === "Open", null, { timeout: 1500 }));
	return { time, problems };
}

// The motion race builds its own page, with no React on it.
const moving = (file) => `import c from ${JSON.stringify(file)}; window.motion = c;`;

export async function measure(kind, entries, rounds) {
	const out = Object.fromEntries(entries.map((e) => [e.name, { start: [], time: [], problems: [], engines: {} }]));
	for (const e of entries) e.page = (await esbuild.build({ stdin: { contents: kind === "motion" ? moving(e.file.replaceAll("\\", "/")) : page$.replace("ENTRY", e.file.replaceAll("\\", "/")), resolveDir: process.cwd(), loader: "jsx" }, bundle: true, minify: true, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, write: false })).outputFiles[0].text;
	for (const engine of wanted) {
		const { type, options, slower } = ENGINES[engine];
		const browser = await type.launch(options);
		try { for (let round = 0; round < rounds; round++) for (const e of round % 2 ? [...entries].reverse() : entries) {
			if (kind === "motion") {
				const seen = await motion(browser, e.page, round);
				(out[e.name].engines[engine] ??= []).push(seen.time * 1000);
				(out[e.name].late ??= []).push(seen.late);
				out[e.name].problems = [...new Set([...out[e.name].problems, ...seen.problems.map((p) => `${engine}: ${p}`)])];
				continue;
			}
			const context = await browser.newContext(); const page = await context.newPage(); const errors = [];
			page.on("pageerror", (x) => errors.push(`${x}`.slice(0, 120)));
			if (slower) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slower });
			await page.setContent('<!doctype html><html lang="en"><title>race</title><div id="app"></div><button id="behind">Behind</button>');
			await page.addScriptTag({ content: e.page });
			const seen = kind === "dialog" ? await dialog(page) : kind === "icons" ? await icons(page) : { time: await page.evaluate(() => window.start()), problems: [] };
			if (Number.isFinite(seen.time)) (out[e.name].engines[engine] ??= []).push(seen.time * 1000);
			out[e.name].problems = [...new Set([...out[e.name].problems, ...[...seen.problems, ...errors].map((p) => `${engine}: ${p}`)])];
			await context.close();
		} } finally { await browser.close(); }
	}
	for (const r of Object.values(out)) r.time = r.engines.chrome ?? [];
	return out;
}

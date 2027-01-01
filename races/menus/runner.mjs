// Builds the four, asks every case, times the long list, writes results/menus.json. lib/race.mjs calls it.
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { brotliCompressSync } from "node:zlib";
import * as esbuild from "esbuild";
import { chromium } from "playwright-core";
import { median, noise, propose, score } from "../../lib/verdict.mjs";
import { cases, comboboxCases, page, timeLong } from "./gate.mjs";
import rules from "./race.mjs";

const NAMES = ["native", "radix-ui", "base-ui", "react-aria"];
const COMBOBOXES = ["base-ui", "react-aria"];
const PACKAGES = { native: [], "radix-ui": ["radix-ui"], "base-ui": ["@base-ui/react"], "react-aria": ["react-aria-components"] };
const versions = (name) => Object.fromEntries(PACKAGES[name].map((p) => [p, JSON.parse(readFileSync(`node_modules/${p}/package.json`, "utf8")).version]));
// What a visitor downloads, built as the other races build it. React is on the page already.
const sent = async (file) => brotliCompressSync((await esbuild.build({ entryPoints: [`races/menus/${file}`], bundle: true, minify: true, format: "esm", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, write: false, external: ["react", "react-dom", "react/jsx-runtime", "react-dom/*"], logLevel: "silent" })).outputFiles[0].contents).length;

export async function run(rounds) {
	const chrome = process.env.BENCH_CHROME_PATH ? { executablePath: process.env.BENCH_CHROME_PATH } : { channel: process.env.BENCH_CHROME ?? "chrome" };
	const browser = await chromium.launch(chrome);
	const r1 = (v) => Math.round(v * 10) / 10;
	try {
		const all = {};
		for (const name of NAMES) all[name] = { script: await page(name), start: [], chrome: [], phone: [] };
		for (let round = 0; round < rounds; round++) for (const name of round % 2 ? [...NAMES].reverse() : NAMES) {
			const fast = await timeLong(browser, all[name].script);
			all[name].start.push(fast.start * 1000);
			all[name].chrome.push(fast.open * 1000);
			all[name].phone.push((await timeLong(browser, all[name].script, 4)).open * 1000);
		}
		const candidates = [];
		for (const name of NAMES) {
			const failed = await cases(browser, all[name].script);
			candidates.push({ name, versions: versions(name), right: !failed.length, problem: failed.map(String).join("; ") || null, size: await sent(`${name}.jsx`), start: r1(median(all[name].start)), time: r1(median(all[name].chrome)), noise: Math.round(noise(all[name].chrome) * 100) / 100, engines: { chrome: r1(median(all[name].chrome)), phone: r1(median(all[name].phone)) } });
		}
		const combobox = [];
		for (const name of COMBOBOXES) {
			const failed = await comboboxCases(browser, await page(name, true));
			combobox.push({ name, versions: versions(name), right: !failed.length, problem: failed.map(String).join("; ") || null, size: await sent(`parts/combobox-${name}.jsx`) });
		}
		const ranked = score(candidates);
		const chosen = JSON.parse(readFileSync("choices.json", "utf8")).choices.find((c) => c.race === "menus")?.use_in_race ?? "radix-ui";
		const result = { race: "menus", title: rules.title, kind: rules.kind, measured: new Date().toISOString().slice(0, 10), machine: `${cpus()[0].model.trim()}, ${process.platform}, Node ${process.versions.node}, Chrome ${browser.version()}`, rounds, chosen, proposal: propose(ranked, chosen), candidates: ranked, combobox };
		writeFileSync("results/menus.json", `${JSON.stringify(result, null, 2)}\n`);
		for (const c of ranked) console.log(`${String(c.score).padEnd(5)}${c.name.padEnd(12)}${(c.size / 1024).toFixed(1).padStart(6)} kB  start ${(c.start / 1000).toFixed(1)} ms  chrome ${(c.time / 1000).toFixed(1)} ms ±${c.noise}  phone ${(c.engines.phone / 1000).toFixed(1)} ms  ${c.problem ?? ""}`);
		for (const c of combobox) console.log(`combobox ${c.name.padEnd(12)}${(c.size / 1024).toFixed(1).padStart(6)} kB  ${c.problem ?? "right"}`);
		console.log(result.proposal.why);
	} finally {
		await browser.close();
	}
}

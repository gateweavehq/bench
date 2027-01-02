// The checks have to be able to say no, and the platform's own select shows they can say yes.
import assert from "node:assert/strict";
import { availableParallelism } from "node:os";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import { COMBOBOX_COUNT, COUNT, cases, comboboxCases, page } from "./gate.mjs";

const chrome = process.env.BENCH_CHROME_PATH ? { executablePath: process.env.BENCH_CHROME_PATH } : { channel: process.env.BENCH_CHROME ?? "chrome" };
let browser;
before(async () => { browser = await chromium.launch(chrome); });
after(() => browser?.close());

// Looks like the four widgets and does nothing a keyboard or a screen reader can use.
const divs = `window.show = ({ widget }) => { document.getElementById("app").innerHTML = '<div data-t="' + widget + '">Country</div>'; };`;

test("widgets made of div elements fail every case", async () => {
	// Each of them waits until its time is up and does nothing else, so they all wait together.
	assert.equal((await cases(browser, divs, COUNT)).length, COUNT);
	assert.equal((await comboboxCases(browser, divs, COMBOBOX_COUNT)).length, COMBOBOX_COUNT);
});

test("a popover of buttons is not a menu, and a customizable select passes", async () => {
	const failed = await cases(browser, await page("native"), availableParallelism());
	assert.ok(failed.includes("menu: arrow keys do not move between the entries"));
	assert.deepEqual(failed.filter((what) => !what.startsWith("menu:")), []);
});

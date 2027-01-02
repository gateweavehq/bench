// What a keyboard, a screen reader, a phone and a right to left page get. Every case asks about what
// a person meets, not about how a library builds it.
import * as esbuild from "esbuild";
import { ACTIONS, CITIES, COUNTRIES, LONG } from "./parts/data.js";

const WAIT = 1500;
const here = import.meta.dirname.replaceAll("\\", "/");

/** One page for a candidate: `window.show({ widget, items, dialog, dir })` puts one widget on it. */
export async function page(name, combobox) {
	const contents = `import { createRoot } from "react-dom/client"; import { createElement as h, Fragment, useState } from "react";
${combobox ? `import Box from "${here}/parts/combobox-${name}.jsx"; const C = {};` : `import * as C from "${here}/${name}.jsx"; const Box = null;`}
import Dialog from "${here}/parts/dialog-${name}.jsx";
function One({ widget, items }) { const [value, set] = useState(widget === "select" ? items[0] : ""); const pick = (v) => { window.picked = v; set(v); };
 return widget === "menu" ? h(C.Menu, { items, onPick: pick }) : widget === "select" ? h(C.Select, { items, value, onPick: pick }) : h(Box, { items, onPick: pick }); }
window.show = ({ widget, items, dialog, dir }) => { const P = C.Provider ?? Fragment; const one = h(One, { widget, items });
 createRoot(document.getElementById("app")).render(h(P, P === Fragment ? {} : { dir }, dialog ? h(Dialog, {}, one) : one)); };`;
	const built = await esbuild.build({ stdin: { contents, resolveDir: process.cwd(), loader: "jsx" }, bundle: true, minify: true, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, write: false, logLevel: "silent" });
	return built.outputFiles[0].text;
}

// The same few rules for all: a list is white, and no taller than the room the library says there is.
const CSS = "body{font:16px/1.4 sans-serif;margin:0}#app{padding:8px;text-align:end}.list{background:#fff;border:1px solid #000;overflow:auto;max-height:var(--radix-dropdown-menu-content-available-height,var(--radix-select-content-available-height,var(--available-height,60vh)))}.list [data-t=item],.list button{display:block;padding:6px 12px}dialog{margin:auto}.sheet{position:fixed;top:20px;left:20px;right:20px;background:#fff;padding:12px}";

async function open(browser, script, { widget, items, dialog = false, dir = "ltr", phone = false, slower = 0, later = false }) {
	const context = await browser.newContext(phone ? { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true } : { viewport: { width: 1200, height: 800 } });
	const tab = await context.newPage();
	if (slower) await (await context.newCDPSession(tab)).send("Emulation.setCPUThrottlingRate", { rate: slower });
	tab.errors = [];
	tab.on("pageerror", (x) => tab.errors.push(`${x}`.slice(0, 120)));
	await tab.setContent(`<!doctype html><html lang="${dir === "rtl" ? "ar" : "en"}" dir="${dir}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>race</title><style>${CSS}</style><div id="app"></div><button id="after">After</button>`);
	await tab.addScriptTag({ content: script });
	if (later) return tab;
	await tab.evaluate((o) => window.show(o), { widget, items, dialog, dir });
	await tab.locator(`[data-t=${widget}]`).waitFor({ timeout: WAIT });
	return tab;
}

const trigger = (tab, widget) => tab.locator(`[data-t=${widget}]`);
const shown = (tab) => tab.locator("[data-t=item]:visible").count();
const until = async (tab, test, arg) => tab.waitForFunction(test, arg, { timeout: WAIT }).then(() => true, () => false);
const opened = (tab) => until(tab, () => [...document.querySelectorAll("[data-t=item]")].some((x) => x.checkVisibility({ visibilityProperty: true }) && x.getBoundingClientRect().height));
const closed = (tab) => until(tab, () => ![...document.querySelectorAll("[data-t=item]")].some((x) => x.checkVisibility({ visibilityProperty: true }) && x.getBoundingClientRect().height));
/** The entry the keyboard is on: the active descendant where focus stays put, else the focused one. */
const on = (tab) => tab.evaluate(() => { const a = document.activeElement; const id = a?.getAttribute("aria-activedescendant"); const e = id ? document.getElementById(id) : a; return e?.closest("[data-t=item]")?.textContent ?? null; });
const onIs = (tab, text) => until(tab, (want) => { const a = document.activeElement; const id = a?.getAttribute("aria-activedescendant"); const e = id ? document.getElementById(id) : a; return e?.closest("[data-t=item]")?.textContent === want; }, text);
const back = (tab, widget) => until(tab, (w) => document.activeElement?.closest(`[data-t=${w}]`), widget);
const settle = (tab) => tab.waitForTimeout(250);

/** Name, value and description of an element, from the tree a screen reader is given. */
async function heard(tab, selector) {
	const cdp = await tab.context().newCDPSession(tab);
	const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
	const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
	const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
	return { role: nodes[0].role?.value, text: [nodes[0].name?.value, nodes[0].value?.value, nodes[0].description?.value].filter(Boolean).join(" | ") };
}

async function openByKey(tab, widget) {
	await trigger(tab, widget).focus();
	await tab.keyboard.press("Enter");
	const ok = await opened(tab);
	await settle(tab);
	return ok;
}

/** Nothing is cut off: the list and its first entry are inside the window. */
const inside = (tab) => tab.evaluate(() => { const item = [...document.querySelectorAll("[data-t=item]")].find((x) => x.getBoundingClientRect().height); const box = item?.closest(".list") ?? item?.parentElement; if (!box) return false; const r = box.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; });

const MENU = {
	"Enter does not open it onto the first entry": async (tab) => (await openByKey(tab, "menu")) && onIs(tab, ACTIONS[0]),
	"arrow keys do not move between the entries": async (tab) => { await openByKey(tab, "menu"); await tab.keyboard.press("ArrowDown"); if (!(await onIs(tab, ACTIONS[1]))) return false; await tab.keyboard.press("ArrowUp"); return onIs(tab, ACTIONS[0]); },
	"typing a letter does not go to the entry": async (tab) => { await openByKey(tab, "menu"); await tab.keyboard.press("s"); return onIs(tab, "Send receipt"); },
	"Enter on an entry does not choose it": async (tab) => { await openByKey(tab, "menu"); await tab.keyboard.press("Enter"); return until(tab, (w) => window.picked === w, ACTIONS[0]); },
	"Escape does not close it and give the focus back": async (tab) => { await openByKey(tab, "menu"); await tab.keyboard.press("Escape"); return (await closed(tab)) && back(tab, "menu"); },
	"Tab leaves an open list behind": async (tab) => { if (!(await openByKey(tab, "menu"))) return false; await tab.keyboard.press("Tab"); await settle(tab); return (await shown(tab)) === 0 || (await on(tab)) !== null; },
	"a screen reader is not told it is a menu": async (tab) => { await openByKey(tab, "menu"); return (await tab.getByRole("menu").count()) === 1 && (await tab.getByRole("menuitem").count()) === ACTIONS.length; },
};

const SELECT = {
	"a screen reader does not get the name and the chosen value": async (tab) => { const h = await heard(tab, "[data-t=select]"); return h.text.includes("Country") && h.text.includes("Austria"); },
	"arrow keys and Enter do not choose": async (tab) => { if (!(await openByKey(tab, "select"))) return false; await tab.keyboard.press("ArrowDown"); await tab.keyboard.press("Enter"); return (await until(tab, () => window.picked === "Belgium")) && (await closed(tab)) && back(tab, "select"); },
	"typing a letter does not go to the entry": async (tab) => { await openByKey(tab, "select"); await tab.keyboard.press("j"); return onIs(tab, "Japan"); },
	"Escape does not close it and give the focus back": async (tab) => { await openByKey(tab, "select"); await tab.keyboard.press("Escape"); return (await closed(tab)) && back(tab, "select"); },
	"Tab leaves an open list behind": async (tab) => { if (!(await openByKey(tab, "select"))) return false; await tab.keyboard.press("Tab"); await settle(tab); return (await shown(tab)) === 0 || (await on(tab)) !== null; },
};

/** The cases that need a page of their own kind: a long list, a dialog, right to left, a phone. */
const AROUND = [
	["1,000 entries: End does not reach the last one and show it", { widget: "select", items: LONG }, async (tab) => { await openByKey(tab, "select"); await tab.keyboard.press("End"); return (await onIs(tab, "Entry 1000")) && until(tab, () => { const e = [...document.querySelectorAll("[data-t=item]")].find((x) => x.textContent === "Entry 1000"); const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("[data-t=item]") === e; }); }],
	["in a dialog: an entry cannot be clicked, or the dialog closes", { widget: "select", items: COUNTRIES, dialog: true }, async (tab) => { await trigger(tab, "select").click(); if (!(await opened(tab))) return false; await settle(tab); await tab.locator("[data-t=item]", { hasText: "Denmark" }).click({ timeout: WAIT }); await settle(tab); return (await until(tab, () => window.picked === "Denmark")) && (await trigger(tab, "select").isVisible()); }],
	["in a dialog: Escape closes more than the list", { widget: "menu", items: ACTIONS, dialog: true }, async (tab) => { if (!(await openByKey(tab, "menu"))) return false; await tab.keyboard.press("Escape"); const list = await closed(tab); await settle(tab); return list && (await trigger(tab, "menu").isVisible()); }],
	["right to left: the menu is not right to left or not in the window", { widget: "menu", items: ACTIONS, dir: "rtl" }, async (tab) => { await openByKey(tab, "menu"); return (await tab.locator("[data-t=item]").first().evaluate((e) => getComputedStyle(e).direction, null, { timeout: WAIT })) === "rtl" && inside(tab); }],
	["right to left: the select is not right to left or not in the window", { widget: "select", items: COUNTRIES, dir: "rtl" }, async (tab) => { await openByKey(tab, "select"); return (await tab.locator("[data-t=item]").first().evaluate((e) => getComputedStyle(e).direction, null, { timeout: WAIT })) === "rtl" && inside(tab); }],
	["phone: the menu is cut off or a tap does not choose", { widget: "menu", items: ACTIONS, phone: true }, async (tab) => { await trigger(tab, "menu").tap(); if (!(await opened(tab))) return false; await settle(tab); if (!(await inside(tab))) return false; await tab.locator("[data-t=item]", { hasText: "Duplicate" }).tap({ timeout: WAIT }); return until(tab, () => window.picked === "Duplicate"); }],
	["phone: the long select is cut off or a tap does not choose", { widget: "select", items: LONG, phone: true }, async (tab) => { await trigger(tab, "select").tap(); if (!(await opened(tab))) return false; await settle(tab); if (!(await inside(tab))) return false; await tab.locator("[data-t=item]").nth(2).tap({ timeout: WAIT }); return until(tab, () => window.picked === "Entry 3"); }],
];

const COMBOBOX = [
	["a screen reader does not get its name", async (tab) => { const h = await heard(tab, "[data-t=combobox]"); return h.role === "combobox" && h.text.includes("City"); }],
	["typing does not narrow the list, or the arrows and Enter do not choose", async (tab) => { await tab.keyboard.type("ber"); await opened(tab); await settle(tab); if ((await shown(tab)) !== 1) return false; await tab.keyboard.press("ArrowDown"); await tab.keyboard.press("Enter"); return until(tab, () => window.picked === "Berlin" && document.querySelector("[data-t=combobox]").value === "Berlin"); }],
	["'sao' does not find São Paulo", async (tab) => { await tab.keyboard.type("sao"); await settle(tab); return (await tab.locator("[data-t=item]:visible", { hasText: "São Paulo" }).count()) === 1; }],
	["'izm' does not find İzmir", async (tab) => { await tab.keyboard.type("izm"); await settle(tab); return (await tab.locator("[data-t=item]:visible", { hasText: "İzmir" }).count()) === 1; }],
	["Escape does not close the list and keep the focus", async (tab) => { await tab.keyboard.type("an"); if (!(await opened(tab))) return false; await tab.keyboard.press("Escape"); return (await closed(tab)) && back(tab, "combobox"); }],
	["Tab leaves an open list behind", async (tab) => { await tab.keyboard.type("an"); if (!(await opened(tab))) return false; await tab.keyboard.press("Tab"); return closed(tab); }],
];

async function one(browser, script, setup, test) {
	let tab;
	try {
		tab = await open(browser, script, setup);
		const ok = await test(tab);
		return ok && tab.errors.length === 0;
	} catch {
		return false;
	} finally {
		await tab?.context().close();
	}
}

/** Asks `atOnce` cases at a time, each in a browser context of its own, and gives the names of those that fail. */
async function failing(asked, atOnce) {
	const ok = [];
	let next = 0;
	await Promise.all(Array.from({ length: atOnce }, async () => { while (next < asked.length) { const i = next++; ok[i] = await asked[i].ask(); } }));
	return asked.filter((_, i) => !ok[i]).map(({ what }) => what);
}

/** The names of the cases a candidate fails. A race asks one at a time, so no case waits for a busy machine. */
export async function cases(browser, script, atOnce = 1) {
	const plain = (widget, set, items) => Object.entries(set).map(([what, test]) => ({ what: `${widget}: ${what}`, ask: () => one(browser, script, { widget, items }, test) }));
	return failing([
		...plain("menu", MENU, ACTIONS),
		...plain("select", SELECT, COUNTRIES),
		...AROUND.map(([what, setup, test]) => ({ what, ask: () => one(browser, script, setup, test) })),
	], atOnce);
}

export async function comboboxCases(browser, script, atOnce = 1) {
	return failing(COMBOBOX.map(([what, test]) => ({ what, ask: () => one(browser, script, { widget: "combobox", items: CITIES }, async (tab) => { await tab.locator("[data-t=combobox]").focus(); return test(tab); }) })), atOnce);
}

export const COUNT = Object.keys(MENU).length + Object.keys(SELECT).length + AROUND.length;
export const COMBOBOX_COUNT = COMBOBOX.length;

/**
 * Milliseconds for a page with a closed select of 1,000 entries to appear (start), and for focusing
 * it and opening it (open). Focus is counted because a library may build its entries then and not
 * on the key press.
 */
export async function timeLong(browser, script, slower = 0) {
	const tab = await open(browser, script, { widget: "select", items: LONG, slower, later: true });
	try {
		const start = await tab.evaluate((items) => new Promise((done) => { const t = performance.now(); const seen = new MutationObserver(() => { if (!document.querySelector("[data-t=select]")) return; seen.disconnect(); setTimeout(() => { document.body.getBoundingClientRect(); done(performance.now() - t); }); }); seen.observe(document.body, { childList: true, subtree: true }); window.show({ widget: "select", items, dir: "ltr" }); }), LONG);
		await tab.waitForTimeout(200);
		const focus = await tab.evaluate(() => new Promise((done) => { const t = performance.now(); document.querySelector("[data-t=select]").focus(); setTimeout(() => { document.body.getBoundingClientRect(); done(performance.now() - t); }); }));
		await tab.waitForTimeout(200);
		await tab.evaluate(() => { document.addEventListener("keydown", () => { const t = performance.now(); const look = () => { const all = document.querySelectorAll("[data-t=item]"); const first = all[0]; if (all.length >= 1000 && first.checkVisibility({ visibilityProperty: true }) && first.getBoundingClientRect().height) setTimeout(() => { window.took = performance.now() - t; }); else requestAnimationFrame(look); }; requestAnimationFrame(look); }, { capture: true, once: true }); });
		await tab.keyboard.press("Enter");
		await tab.waitForFunction(() => window.took !== undefined, null, { timeout: 30_000 });
		return { start, open: focus + (await tab.evaluate(() => window.took)) };
	} finally {
		await tab.context().close();
	}
}

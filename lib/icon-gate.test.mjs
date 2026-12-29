import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { icons, inspectIcons, names } from "./icon-gate.mjs";
import race from "../races/icons/race.mjs";

const files = [
	["lucide-react", "lucide-react", "Calendar Copy Download Lock Mail Pencil Plus Search Settings Trash2 Upload User"],
	["react-icons", "react-icons/fi", "FiCalendar FiCopy FiDownload FiLock FiMail FiEdit2 FiPlus FiSearch FiSettings FiTrash2 FiUpload FiUser"],
	["tabler", "@tabler/icons-react", "IconCalendar IconCopy IconDownload IconLock IconMail IconPencil IconPlus IconSearch IconSettings IconTrash IconUpload IconUser"],
];
const adapter = (file) => readFileSync(new URL("../races/icons/" + file + ".jsx", import.meta.url), "utf8");
function checkAdapter(text, source, expected) {
	const imports = [...text.matchAll(/import\s*{([^}]+)}\s*from "([^"]+)";/g)];
	assert.deepEqual(imports.map((m) => m[2]), ["react", source]);
	assert.doesNotMatch(text, /import\s*(\*|\()|require\s*\(/);
	const pairs = imports[1][1].split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.split(/\s+as\s+/));
	assert.deepEqual(pairs.map((a) => a[0]), expected.split(" "));
	assert.deepEqual(pairs.map((a) => a.at(-1)), "Calendar Copy Download Lock Mail Pencil Plus Search Settings Trash Upload User".split(" "));
	const actions = [...text.matchAll(/\["([^"]+)", (\w+)\]/g)];
	assert.deepEqual(actions.map((a) => a[1]), names);
	assert.deepEqual(actions.map((a) => a[2]), "Search Plus Pencil Copy Trash Download Upload Mail Calendar User Lock Settings".split(" "));
	return text.slice(text.indexOf("const actions"));
}

test("the same twelve actions mount from static named exports", () => {
	assert.equal(race.kind, "icons");
	const bodies = files.map(([file, source, expected]) => checkAdapter(adapter(file), source, expected));
	assert.equal(new Set(bodies).size, 1);
});

test("each action must use the intended glyph, even when the import set stays the same", () => {
	const [file, source, expected] = files[1];
	const text = adapter(file);
	const swapped = text.replace("FiSearch as Search", "FiSearch as Settings").replace("FiSettings as Settings", "FiSettings as Search");
	const mislabelled = text.replace('["Add", Plus]', '["Add", Pencil]').replace('["Edit", Pencil]', '["Edit", Plus]');
	for (const bad of [swapped, mislabelled]) assert.throws(() => checkAdapter(bad, source, expected), assert.AssertionError);
});

// A fresh realm catches accidental captures of Node bindings in the page callback.
const inspect = runInNewContext("(" + inspectIcons.toString() + ")", {
	getComputedStyle: (node) => ({ display: "block", visibility: "visible", opacity: "1",
		stroke: "black", fill: "none", strokeOpacity: "1", fillOpacity: "1", strokeWidth: "2px", ...node.css }),
});
const shape = (i) => ({
	localName: "line", getAttribute: (a) => ({ x1: String(i), x2: String(Number(i) + 10), y1: "12", y2: "12" })[a] ?? null,
	getBBox: () => ({ x: Number(i), y: 12, width: 10, height: 0 }),
	getBoundingClientRect: () => ({ left: Number(i), right: Number(i) + 10, top: 12, bottom: 12 }),
});
const path = (d, css) => ({
	localName: "path", css, getAttribute: (a) => a === "d" ? d : null,
	getBBox: () => ({ x: 2, y: 3, width: 12, height: 12 }),
	getBoundingClientRect: () => ({ left: 2, right: 14, top: 3, bottom: 15 }),
});
function fixture() {
	return { children: names.map((name, i) => {
		const parts = [shape(i)];
		const svg = { localName: "svg", hasAttribute: () => false, querySelector: () => null,
			getAttribute: (a) => ({ "aria-hidden": "true", focusable: "false" })[a] ?? null,
			getBoundingClientRect: () => ({ left: 0, right: 24, top: 0, bottom: 24, width: 24, height: 24 }), querySelectorAll: () => parts };
		return { localName: "button", type: "button", tabIndex: 0, disabled: false,
			getAttribute: (a) => a === "aria-label" ? name : null, childNodes: [svg], firstElementChild: svg };
	}) };
}

test("a genuinely stroked horizontal line can be the only glyph", () => {
	assert.equal(inspect(fixture(), names).length, 0);
});

test("partly transparent fills and geometrically different paths are visible", () => {
	const group = fixture();
	group.children[0].firstElementChild.querySelectorAll = () => [
		path("M2 3 L14 3 L14 15 Z", { stroke: "none", fill: "rgba(25, 30, 45, 0.5)" }),
	];
	group.children[1].firstElementChild.querySelectorAll = () => [
		path("M2 3 L2 15 L14 15 Z", { stroke: "rgb(0 0 0 / 30%)" }),
	];
	assert.equal(inspect(group, names).length, 0);
});

for (const paint of ["transparent", "rgba(0, 0, 0, 0)", "rgb(12 30 55 / 0%)", "color(srgb 0.3 0.2 0 / 0)"]) {
	test("rejects transparent paint on either stroke or fill: " + paint, () => {
		for (const mode of ["fill", "stroke"]) {
			const group = fixture();
			group.children[0].firstElementChild.querySelectorAll = () => [
				path("M2 3 L14 3 L14 15 Z", { fill: "none", stroke: "none", [mode]: paint }),
			];
			assert.match(inspect(group, names)[0], /no visible shape/);
		}
	});
}

test("path separators, decimal precision and exponents cannot disguise a repeated glyph", () => {
	const group = fixture();
	group.children[0].firstElementChild.querySelectorAll = () => [path("M2,3 L14,3 L14,15 Z")];
	group.children[1].firstElementChild.querySelectorAll = () => [path("M 2.0 3L1.4e1 3.0L14 15Z")];
	assert.match(inspect(group, names)[0], /repeats a previous glyph/);
});

for (const [reason, change] of [
	["missing button", (g) => g.children.pop()],
	["wrong label", (_, b) => { b.getAttribute = () => "Wrong"; }],
	["disabled button", (_, b) => { b.disabled = true; }],
	["extra text in a button", (_, b) => b.childNodes.push("more")],
	["exposed image", (_, b, s) => { s.getAttribute = () => null; }],
	["focusable SVG", (_, b, s) => { s.hasAttribute = () => true; }],
	["invisible SVG", (_, b, s) => { s.css = { opacity: "0" }; }],
	["wrong dimensions", (_, b, s) => { s.getBoundingClientRect = () => ({ width: 16, height: 16 }); }],
	["empty SVG", (_, b, s) => { s.querySelectorAll = () => []; }],
	["invisible sizing path only", (_, b, s) => {
		s.querySelectorAll = () => [{ ...shape(80), localName: "path", css: { stroke: "none", fill: "none" } }];
	}],
	["repeated geometry", (_, b, s) => { s.querySelectorAll = () => [shape(1)]; }],
	["same line with different numeric spelling", (_, b, s) => { s.querySelectorAll = () => [shape("1.0")]; }],
	["line outside the viewport", (_, b, s) => { s.querySelectorAll = () => [shape(50)]; }],
	["line without a stroke", (_, b, s) => { s.querySelectorAll()[0].css = { stroke: "none", fill: "black" }; }],
]) test("rejects " + reason, () => {
	const group = fixture(), button = group.children[0];
	change(group, button, button.firstElementChild);
	assert.equal(inspect(group, names).length, 1);
});

function control({ time = 3.75, missing, tab = true, broken = false, skip, brokenAt, initial = "" } = {}) {
	const events = [];
	let current = -1, value = initial;
	const button = (name) => ({
		count: () => name === missing ? 0 : 1,
		focus: () => { current = names.indexOf(name); events.push("focus " + name); },
		evaluate: () => names[current] === name && (current === 0 || tab),
	});
	const group = {
		count: () => 1,
		evaluate: () => inspect(fixture(), names),
		getByRole: (_, opts) => button(opts.name),
	};
	const app = {
		getByRole: (role) => role === "group" ? group : { count: () => role === "button" ? 12 : 0 },
		locator: (selector) => selector === "output" ? { count: () => 1, textContent: () => value } : { count: () => 12 },
	};
	return { events, page: {
		evaluate: () => time, locator: () => app,
		keyboard: { press: (key) => {
			events.push(key);
			if (key === "Tab") {
				current++;
				if (skip && names[current] === skip) current++;
			} else if (["Enter", "Space"].includes(key) && !broken && names[current] !== brokenAt) value = names[current];
		} },
		waitForFunction: (_, name) => { if (value !== name) throw Error(); events.push("observed " + name); },
	} };
}

test("mount timing excludes the accessibility and activation checks", async () => {
	const { page, events } = control();
	const result = await icons(page);
	assert.equal(result.time, 3.75);
	assert.equal(result.problems.length, 0);
	assert.deepEqual(events.slice(0, 6), ["focus Search", "Enter", "observed Search", "Tab", "Space", "observed Add"]);
	assert.equal(events.filter((e) => e === "Tab").length, names.length - 1);
	assert.deepEqual(events.filter((e) => e === "Enter" || e === "Space"), names.map((_, i) => i % 2 ? "Space" : "Enter"));
	assert.deepEqual(events.filter((e) => e.startsWith("observed ")), names.map((name) => "observed " + name));
});

test("late focus, activation and stale output failures cannot pass", async () => {
	for (const [change, problem] of [
		[{ skip: "Mail" }, "focus did not reach Mail"],
		[{ brokenAt: "Settings" }, "Settings did not activate"],
		[{ initial: "Search", brokenAt: "Search" }, "unexpected output before Search"],
	]) {
		const result = await icons(control(change).page);
		assert.deepEqual(result.problems, [problem]);
	}
});

test("incomplete mounts, inaccessible names, broken focus and missing activation cannot pass", async () => {
	for (const change of [{ time: null }, { missing: "Settings" }, { tab: false }, { broken: true }]) {
		const result = await icons(control(change).page);
		assert.equal(result.problems.length, 1);
		if (change.time === null) assert.equal(result.time, null);
	}
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { icons, inspectIcons, names } from "./icon-gate.mjs";
import race from "../races/icons/race.mjs";

test("the same twelve actions mount from static named exports", () => {
	assert.equal(race.kind, "icons");
	const files = [
		["lucide-react", "lucide-react", "Calendar Copy Download Lock Mail Pencil Plus Search Settings Trash2 Upload User"],
		["react-icons", "react-icons/fi", "FiCalendar FiCopy FiDownload FiLock FiMail FiEdit2 FiPlus FiSearch FiSettings FiTrash2 FiUpload FiUser"],
		["tabler", "@tabler/icons-react", "IconCalendar IconCopy IconDownload IconLock IconMail IconPencil IconPlus IconSearch IconSettings IconTrash IconUpload IconUser"],
	];
	const bodies = files.map(([file, source, expected]) => {
		const text = readFileSync(new URL("../races/icons/" + file + ".jsx", import.meta.url), "utf8");
		const imports = [...text.matchAll(/import\s*{([^}]+)}\s*from "([^"]+)";/g)];
		assert.deepEqual(imports.map((m) => m[2]), ["react", source]);
		assert.doesNotMatch(text, /import\s*(\*|\()|require\s*\(/);
		const pairs = imports[1][1].split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.split(/\s+as\s+/));
		assert.deepEqual(pairs.map((a) => a[0]), expected.split(" "));
		const actions = [...text.matchAll(/\["([^"]+)", (\w+)\]/g)];
		assert.deepEqual(actions.map((a) => a[1]), names);
		assert.deepEqual(actions.map((a) => a[2]).sort(), pairs.map((a) => a.at(-1)).sort());
		return text.slice(text.indexOf("const actions"));
	});
	assert.equal(new Set(bodies).size, 1);
});

// A fresh realm catches accidental captures of Node bindings in the page callback.
const inspect = runInNewContext("(" + inspectIcons.toString() + ")", {
	getComputedStyle: (node) => ({ display: "block", visibility: "visible", opacity: "1",
		stroke: "black", fill: "none", strokeOpacity: "1", fillOpacity: "1", strokeWidth: "2px", ...node.css }),
});
const shape = (i) => ({
	localName: "line", getAttribute: (a) => a === "x1" ? String(i) : null,
	getBBox: () => ({ width: 10, height: 0 }),
});
function fixture() {
	return { children: names.map((name, i) => {
		const parts = [shape(i)];
		const svg = { localName: "svg", hasAttribute: () => false, querySelector: () => null,
			getAttribute: (a) => ({ "aria-hidden": "true", focusable: "false" })[a] ?? null,
			getBoundingClientRect: () => ({ width: 24, height: 24 }), querySelectorAll: () => parts };
		return { localName: "button", type: "button", tabIndex: 0, disabled: false,
			getAttribute: (a) => a === "aria-label" ? name : null, childNodes: [svg], firstElementChild: svg };
	}) };
}

test("a genuinely stroked horizontal line can be the only glyph", () => {
	assert.equal(inspect(fixture(), names).length, 0);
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
]) test("rejects " + reason, () => {
	const group = fixture(), button = group.children[0];
	change(group, button, button.firstElementChild);
	assert.equal(inspect(group, names).length, 1);
});

function control({ time = 3.75, missing, tab = true, broken = false } = {}) {
	const events = [];
	const button = (name) => ({
		count: () => name === missing ? 0 : 1,
		focus: () => events.push("focus " + name),
		evaluate: () => tab,
	});
	const group = {
		count: () => 1,
		evaluate: () => inspect(fixture(), names),
		getByRole: (_, opts) => button(opts.name),
	};
	const app = {
		getByRole: (role) => role === "group" ? group : { count: () => role === "button" ? 12 : 0 },
		locator: () => ({ count: () => 12 }),
	};
	return { events, page: {
		evaluate: () => time, locator: () => app,
		keyboard: { press: (key) => events.push(key) },
		waitForFunction: (_, name) => { if (broken) throw Error(); events.push("observed " + name); },
	} };
}

test("mount timing excludes the accessibility and activation checks", async () => {
	const { page, events } = control();
	const result = await icons(page);
	assert.equal(result.time, 3.75);
	assert.equal(result.problems.length, 0);
	assert.deepEqual(events, ["focus Search", "Enter", "observed Search", "Tab", "Space", "observed Add"]);
});

test("incomplete mounts, inaccessible names, broken focus and missing activation cannot pass", async () => {
	for (const change of [{ time: null }, { missing: "Settings" }, { tab: false }, { broken: true }]) {
		const result = await icons(control(change).page);
		assert.equal(result.problems.length, 1);
		if (change.time === null) assert.equal(result.time, null);
	}
});

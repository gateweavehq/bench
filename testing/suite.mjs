// A made-up suite like ours: 300 small tests in 30 files. 20 files test plain functions, 5 use a fake clock and mocks,
// 5 need a page, from happy-dom. The same body runs in every runner; see runners.mjs.
// The page is happy-dom for all: bun and node have no documented way to load jsdom (global-jsdom keeps Node's own
// Event and FormData, and the tests fail). jsdom is compared with happy-dom and a browser in the page race.
export const LIB = `export const slug = (s) => s.normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const total = (lines, vat) => Math.round(lines.reduce((s, l) => s + l.cents * l.qty, 0) * (1 + vat));
export const nights = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
export const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
export const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
export const groupBy = (list, key) => list.reduce((m, x) => ((m[x[key]] ??= []).push(x), m), {});
export const parseQuery = (q) => Object.fromEntries(new URLSearchParams(q));
export const money = (cents, cur) => new Intl.NumberFormat("en", { style: "currency", currency: cur }).format(cents / 100);
export async function retry(task, times, wait) { for (let i = 1; ; i++) { try { return await task(); } catch (e) { if (i >= times) throw e; await new Promise((r) => setTimeout(r, wait * i)); } } }
export function debounce(f, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }
export function expires(at, now = Date.now()) { return at <= now ? "expired" : at - now < 36e5 ? "soon" : "later"; }
`;

const logic = (i) => {
	const n = i + 1;
	return `describe("plain ${n}", () => {
	it("slug", () => eq(slug("Çok Güzel Oda ${n}"), "cok-guzel-oda-${n}"));
	it("total", () => eq(total([{ cents: ${100 * n}, qty: 2 }, { cents: 50, qty: ${n} }], 0.2), ${Math.round((200 * n + 50 * n) * 1.2)}));
	it("nights", () => eq(nights("2026-12-${String(1 + (i % 20)).padStart(2, "0")}", "2027-01-0${1 + (i % 9)}"), ${(Date.parse(`2027-01-0${1 + (i % 9)}`) - Date.parse(`2026-12-${String(1 + (i % 20)).padStart(2, "0")}`)) / 864e5}));
	it("addDays", () => eq(addDays("2026-12-28", ${n}), "${new Date(Date.parse("2026-12-28") + n * 864e5).toISOString().slice(0, 10)}"));
	it("chunk", () => eq(chunk([...Array(${n + 3}).keys()], 3).length, ${Math.ceil((n + 3) / 3)}));
	it("groupBy", () => eq(Object.keys(groupBy([{ k: "a" }, { k: "b" }, { k: "a${n}" }], "k")).sort(), ["a", "a${n}", "b"]));
	it("parseQuery", () => eq(parseQuery("?room=${n}&guests=2"), { room: "${n}", guests: "2" }));
	it("money", () => eq(money(${1234 * n}, "EUR"), "${new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }).format((1234 * n) / 100)}"));
	it("deep equal", () => eq({ id: ${n}, tags: ["x", "y"], at: { day: ${n} } }, { id: ${n}, tags: ["x", "y"], at: { day: ${n} } }));
	it("async", async () => eq(await retry(async () => ${n}, 1, 0), ${n}));
});
`;
};

const clocked = (i) => `describe("clock ${i + 1}", () => {
	it("debounce calls once", () => { clock.install(); const f = fn(); const d = debounce(f, 100); d(1); d(2); d(3); clock.tick(99); eq(calls(f), 0); clock.tick(1); eq(calls(f), 1); clock.restore(); });
	it("debounce passes the last value", () => { clock.install(); const seen = []; const d = debounce((x) => seen.push(x), 50); d("a"); d("b"); clock.tick(50); eq(seen, ["b"]); clock.restore(); });
	it("expires soon", () => { clock.install(); clock.tick(1000); eq(expires(1000 + 18e5), "soon"); clock.restore(); });
	it("expires later", () => { clock.install(); eq(expires(72e5), "later"); clock.restore(); });
	it("expired", () => { clock.install(); clock.tick(5000); eq(expires(4000), "expired"); clock.restore(); });
	it("a mock answers", () => { const f = fn(() => ${i + 41}); eq(f(), ${i + 41}); eq(calls(f), 1); });
	it("a mock counts", () => { const f = fn(); [1, 2, 3].forEach((x) => f(x)); eq(calls(f), 3); });
	it("retry waits and succeeds", async () => { clock.install(); let n = 0; const p = retry(async () => { if (++n < 3) throw new Error("no"); return "yes"; }, 3, 100); for (let t = 0; t < 30 && n < 3; t++) { for (let k = 0; k < 5; k++) await null; clock.tick(100); } clock.restore(); eq(await p, "yes"); });
	it("setInterval ticks", () => { clock.install(); const f = fn(); const t = setInterval(f, 10); clock.tick(55); clearInterval(t); eq(calls(f), 5); clock.restore(); });
	it("Date moves with the clock", () => { clock.install(); clock.tick(864e5); eq(new Date().toISOString().slice(0, 10), "1970-01-02"); clock.restore(); });
});
`;

const paged = (i) => `describe("page ${i + 1}", () => {
	const set = (html) => { document.body.innerHTML = html; };
	it("finds by text", () => { set("<ul><li>a</li><li>Room ${i}</li></ul>"); eq([...document.querySelectorAll("li")].map((l) => l.textContent), ["a", "Room ${i}"]); });
	it("a click runs the handler", () => { set("<button>Book</button>"); let n = 0; document.querySelector("button").addEventListener("click", () => n++); document.querySelector("button").click(); eq(n, 1); });
	it("a form value", () => { set('<form><input name="guests" value="2"></form>'); eq(new FormData(document.querySelector("form")).get("guests"), "2"); });
	it("a checkbox", () => { set('<input type="checkbox" id="c">'); const c = document.getElementById("c"); c.click(); eq(c.checked, true); });
	it("attributes", () => { set('<a href="/rooms/${i}" aria-label="Room">x</a>'); eq(document.querySelector("a").getAttribute("aria-label"), "Room"); });
	it("classList", () => { set("<div></div>"); const d = document.querySelector("div"); d.classList.add("open"); d.classList.toggle("shut"); eq(d.className, "open shut"); });
	it("dataset", () => { set('<div data-room-id="${i}"></div>'); eq(document.querySelector("div").dataset.roomId, "${i}"); });
	it("an input event", () => { set("<input>"); const n = document.querySelector("input"); let seen = ""; n.addEventListener("input", () => { seen = n.value; }); n.value = "Ada"; n.dispatchEvent(new Event("input", { bubbles: true })); eq(seen, "Ada"); });
	it("a custom event", () => { set("<div></div>"); let got; document.addEventListener("pick", (e) => { got = e.detail; }); document.querySelector("div").dispatchEvent(new CustomEvent("pick", { detail: ${i}, bubbles: true })); eq(got, ${i}); });
	it("a select", () => { set('<select><option value="a">A</option><option value="b" selected>B</option></select>'); eq(document.querySelector("select").value, "b"); });
});
`;

/** name -> { page?: "happy-dom", body } */
export function suite() {
	const files = {};
	for (let i = 0; i < 20; i++) files[`plain-${String(i + 1).padStart(2, "0")}.test.mjs`] = { body: logic(i) };
	for (let i = 0; i < 5; i++) files[`clock-${i + 1}.test.mjs`] = { body: clocked(i) };
	for (let i = 0; i < 5; i++) files[`page-${i + 1}.test.mjs`] = { page: "happy-dom", body: paged(i) };
	return files;
}

// A probe file writes a mark when its test has run, so a crash or a file that does not load is not read as a result.
const MARK = 'import { writeFileSync } from "node:fs";\nconst mark = (name, value) => writeFileSync(`mark-${name}`, String(value));\n';

const signaled = (run) => ({ valid: false, why: `ended by a signal (${run.said})` });

/**
 * What a runner must do, each in a folder of its own, run once. `judge` gets the run, its control (the same file
 * with the bug taken out, where there is one) and the marks, and says whether the runner did it; `valid: false`
 * when the probe itself did not run as meant.
 * `hard`: a runner that misses it tells you something false, and is not scored. Any other miss costs points (MISS in testing-score.mjs).
 */
export const MUST = [
	{
		id: "broken-assertion", need: "fails on a broken assertion", hard: true,
		files: { "a.test.mjs": `${MARK}describe("x", () => { it("one is two", () => { mark("a", "ran"); eq(1, 2); }); });\n` },
		control: { "a.test.mjs": `${MARK}describe("x", () => { it("one is one", () => { mark("a", "ran"); eq(1, 1); }); });\n` },
		judge: (run, control) => expectFailure(run, control, ["a"]),
	},
	{
		id: "unawaited-promise", need: "fails on a promise nobody awaits that goes wrong", hard: true,
		files: { "a.test.mjs": `${MARK}describe("x", () => { it("forgets to wait", () => { mark("a", "ran"); (async () => { await null; mark("late", "ran"); eq(1, 2); })(); }); });\n` },
		control: { "a.test.mjs": `${MARK}describe("x", () => { it("forgets to wait", () => { mark("a", "ran"); (async () => { await null; mark("late", "ran"); eq(1, 1); })(); }); });\n` },
		judge: (run, control) => expectFailure(run, control, ["a", "late"]),
	},
	{
		id: "leaked-timer", need: "exits within 30 s in our one-file probe when a test leaves a timer running",
		files: { "a.test.mjs": `${MARK}describe("x", () => { it("leaves a timer", () => { mark("a", "ran"); setInterval(() => {}, 1000); eq(1, 1); }); });\n` },
		judge: (run) => {
			if (run.marks.a !== "ran") return { valid: false, why: `the test did not run (${run.said})` };
			if (run.hung) return { valid: true, ok: false, why: "did not exit within 30 s" };
			if (run.status === null) return signaled(run);
			return run.status === 0 ? { valid: true, ok: true } : { valid: true, ok: false, why: `ended with exit ${run.status}` };
		},
	},
	{
		id: "empty-file", need: "fails on a test file without tests",
		files: { "a.test.mjs": `${MARK}mark("a", "loaded");\n` },
		judge: (run) => {
			if (run.marks.a !== "loaded") return { valid: false, why: `the file did not load (${run.said})` };
			if (run.hung) return { valid: true, ok: false, why: "did not exit within 30 s" };
			if (run.status === null) return signaled(run);
			return { valid: true, ok: run.status !== 0, why: run.status === 0 ? "passed" : undefined };
		},
	},
	{
		// Each file looks before it sets, so the order the runner picks does not matter. A fake clock left installed
		// was probed the same way in bun, the one runner here that runs all files in one process, and did not reach
		// the next file in either order, so it is not a check.
		id: "global-leak", need: "keeps a global one file sets out of the next file",
		files: Object.fromEntries(["a", "b"].map((f) => [`${f}.test.mjs`, `${MARK}describe("${f}", () => { it("looks, then leaves a global", () => { mark("${f}", typeof globalThis.leftBehind); globalThis.leftBehind = fn(() => "${f}"); }); });\n`])),
		judge: (run) => {
			const seen = [run.marks.a, run.marks.b];
			if (seen.includes(undefined)) return { valid: false, why: `a test did not run (${run.said})` };
			if (run.status === null && !run.hung) return signaled(run);
			if (seen.includes("function")) return { valid: true, ok: false, why: "the second file saw the first file's global" };
			return run.status === 0 ? { valid: true, ok: true } : { valid: false, why: `ended with exit ${run.status}` };
		},
	},
];

/**
 * A run that must fail: valid only if its test reached the bug, every mark on both sides, and the same file
 * without the bug passes. A run ended by a signal did not fail as it should: it is no result.
 */
function expectFailure(run, control, marks) {
	if (!control || control.hung || control.status !== 0 || marks.some((m) => control.marks[m] !== "ran")) return { valid: false, why: `the control did not pass (${control?.said})` };
	if (marks.some((m) => run.marks[m] !== "ran")) return { valid: false, why: `the test did not reach the bug (${run.said})` };
	if (run.hung) return { valid: true, ok: false, why: "did not exit within 30 s" };
	if (run.status === null) return signaled(run);
	return { valid: true, ok: run.status !== 0, why: run.status === 0 ? "passed" : undefined };
}

/** How many tests a whole suite has: each `it(` in its bodies. */
export const testsIn = (files) => Object.values(files).reduce((n, f) => n + (f.body.match(/\bit\(/g)?.length ?? 0), 0);

// The motion race: is the end right when a movement is turned around half-way, is "reduce motion" kept, do the rows
// move by transform and opacity alone, and how long do frames take on a slowed-down processor?
const HALF = 200;
const SETTLED = 1400;
const ROWS = 40;

const SCENE = `<!doctype html><html lang="en"><title>race</title><style>
body { margin: 0; font: 14px/20px sans-serif; }
ul { list-style: none; margin: 0; padding: 0; width: 320px; position: relative; }
li { height: 32px; box-sizing: border-box; border-bottom: 1px solid #ccc; background: #fff; }
#panel p { margin: 0; padding: 8px; }
.pic { background: linear-gradient(135deg, #06c, #fc0); }
#photo { width: 64px; height: 48px; margin: 40px; }
#hero { width: 480px; height: 360px; margin: 80px 0 0 120px; }
</style><body></body>`;

/** Runs in the page: builds one of the three scenes and gives the calls that move it. */
function scene({ kind, rows }) {
	const ids = Array.from({ length: rows }, (_, i) => i);
	const api = window.motion;
	if (kind === "list") {
		document.body.innerHTML = `<ul>${ids.map((i) => `<li data-id="${i}">Row ${i}</li>`).join("")}</ul>`;
		const list = document.querySelector("ul");
		const orders = [ids, [...ids].reverse(), ids.map((i) => (i + 7) % rows)];
		window.act = (n) => api.reorder(list, orders[n]);
		window.order = (n) => orders[n];
	} else if (kind === "panel") {
		document.body.innerHTML = `<div id="panel"><div>${"<p>A line of the panel.</p>".repeat(8)}</div></div><p>After the panel</p>`;
		window.act = (n) => api.panel(document.getElementById("panel"), n === 1);
	} else {
		document.body.innerHTML = "<main></main>";
		const main = document.querySelector("main");
		const pages = ['<h1>All pictures</h1><div id="photo" class="pic"></div>', '<h1>One picture</h1><div id="hero" class="pic"></div>'];
		const names = ["#photo", "#hero"];
		main.innerHTML = pages[0];
		let shown = 0;
		window.act = (n) => {
			const from = names[shown];
			shown = n;
			api.page(main, () => (main.innerHTML = pages[n]), from, names[n]);
		};
	}
}

/** Runs in the page: acts, then looks at every frame for `ms`. */
function watch({ action, ms, turn }) {
	return new Promise((done) => {
		const boxes = () => [...document.querySelectorAll("li, ul, #panel, #photo, #hero")].map((e) => ({ key: e.dataset.id ?? e.id ?? e.tagName, r: e.getBoundingClientRect(), o: e.tagName === "LI" || e.tagName === "UL" ? [e.offsetTop, e.offsetLeft, e.offsetWidth, e.offsetHeight] : null }));
		const moving = () => document.getAnimations().flatMap((a) => {
			const frames = a.effect?.getKeyframes?.() ?? [];
			const names = new Set(frames.flatMap((f) => Object.keys(f)));
			for (const meta of ["offset", "computedOffset", "easing", "composite"]) names.delete(meta);
			return [...names].filter((n) => new Set(frames.map((f) => f[n])).size > 1);
		});
		const seen = { frames: [boxes()], moved: new Set(), gaps: [] };
		const started = performance.now();
		let last = started;
		let turned = false;
		window.act(action);
		const look = (now) => {
			seen.gaps.push(now - last);
			last = now;
			seen.frames.push(boxes());
			for (const name of moving()) seen.moved.add(name);
			if (turn !== undefined && !turned && now - started >= 200) {
				turned = true;
				window.act(turn);
			}
			if (now - started < ms) requestAnimationFrame(look);
			else done({ frames: seen.frames, moved: [...seen.moved], gaps: seen.gaps });
		};
		requestAnimationFrame(look);
	});
}

const near = (a, b) => Math.abs(a - b) <= 1.5;
const sameBox = (a, b) => near(a.top, b.top) && near(a.left, b.left) && near(a.width, b.width) && near(a.height, b.height);
const TRANSFORM = ["transform", "translate", "scale", "rotate", "opacity"];

/** Did anything travel: a box seen between where it was and where it ended, or a running animation that moves. */
function travelled({ frames, moved }) {
	if (moved.some((name) => name !== "opacity")) return true;
	const first = frames[0];
	const last = frames.at(-1);
	return frames.slice(1, -1).some((frame) => frame.some((box) => {
		const from = first.find((b) => b.key === box.key);
		const to = last.find((b) => b.key === box.key);
		return box.r.height && !(from && sameBox(box.r, from.r)) && !(to && sameBox(box.r, to.r));
	}));
}

async function endIsRight(page, kind, n) {
	return page.evaluate(({ kind, n }) => {
		const close = (a, b) => Math.abs(a - b) <= 1.5;
		if (kind === "list") {
			const list = document.querySelector("ul").getBoundingClientRect();
			const rows = [...document.querySelectorAll("li")];
			return rows.length === window.order(n).length && rows.every((row, i) => {
				const r = row.getBoundingClientRect();
				return Number(row.dataset.id) === window.order(n)[i] && close(r.top - list.top, i * 32) && close(r.left, list.left) && close(r.width, 320) && close(r.height, 32);
			});
		}
		if (kind === "panel") {
			const panel = document.getElementById("panel");
			if (n === 0) return !panel.checkVisibility() || panel.getBoundingClientRect().height < 1;
			return panel.checkVisibility() && close(panel.getBoundingClientRect().height, panel.firstElementChild.scrollHeight);
		}
		const picture = document.querySelector(n ? "#hero" : "#photo");
		if (!picture || document.querySelector(n ? "#photo" : "#hero") || document.querySelectorAll(".pic").length !== 1) return false;
		const r = picture.getBoundingClientRect();
		// Where the page puts it when nothing moves it.
		return close(r.width, picture.offsetWidth) && close(r.height, picture.offsetHeight) && close(r.left, picture.offsetLeft) && close(r.top, picture.offsetTop);
	}, { kind, n });
}

async function open(browser, code, kind, { reduced = false, slower } = {}) {
	const context = await browser.newContext({ reducedMotion: reduced ? "reduce" : "no-preference", viewport: { width: 800, height: 600 } });
	const page = await context.newPage();
	const errors = [];
	page.on("pageerror", (x) => errors.push(`${x}`.slice(0, 120)));
	await page.setContent(SCENE);
	await page.addScriptTag({ content: code });
	await page.evaluate(scene, { kind, rows: ROWS });
	if (slower) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slower });
	await page.waitForTimeout(100);
	return { context, page, errors };
}

const MOVES = { list: [1, 2], panel: [1, 0], page: [1, 0] };

async function check(browser, code) {
	const problems = [];
	for (const [kind, [first, back]] of Object.entries(MOVES)) {
		const run = async (what, options, steps) => {
			const { context, page, errors } = await open(browser, code, kind, options);
			try {
				await steps(page);
			} catch (x) {
				problems.push(`${kind}: ${what} fails: ${x.message}`.slice(0, 160));
			}
			problems.push(...errors.map((e) => `${kind}: ${e}`));
			await context.close();
		};
		const wrong = (text) => problems.push(`${kind}: ${text}`);
		await run("the movement", {}, async (page) => {
			const seen = await page.evaluate(watch, { action: first, ms: SETTLED });
			if (!travelled(seen)) wrong("nothing moves");
			if (!(await endIsRight(page, kind, first))) wrong("the end is wrong");
			if (kind === "list") {
				const layout = seen.frames.some((frame) => frame.some((box) => box.o && !seen.frames[0].concat(seen.frames.at(-1)).some((b) => b.key === box.key && b.o?.join() === box.o.join())));
				const others = seen.moved.filter((name) => !TRANSFORM.includes(name));
				if (layout || others.length) wrong(`more than transform and opacity moves${others.length ? `: ${others.join(", ")}` : ""}`);
			}
			if (kind === "panel") {
				await page.evaluate(() => document.querySelector("#panel > div").insertAdjacentHTML("beforeend", "<p>One more line.</p>"));
				await page.waitForTimeout(100);
				if (!(await endIsRight(page, kind, first))) wrong("the open panel does not grow with its content");
			}
		});
		await run("turning around", {}, async (page) => {
			await page.evaluate(watch, { action: first, ms: SETTLED + HALF, turn: back });
			if (!(await endIsRight(page, kind, back))) wrong("the end is wrong when turned around half-way");
		});
		if (kind !== "list") await run("turning around twice", {}, async (page) => {
			await page.evaluate(watch, { action: first, ms: SETTLED, turn: back });
			await page.evaluate(watch, { action: first, ms: SETTLED, turn: back });
			await page.evaluate(watch, { action: back, ms: SETTLED + HALF, turn: first });
			if (!(await endIsRight(page, kind, first))) wrong("the end is wrong after several turns");
		});
		await run("with reduced motion", { reduced: true }, async (page) => {
			const seen = await page.evaluate(watch, { action: first, ms: SETTLED });
			if (travelled(seen)) wrong("moves although the person asked for reduced motion");
			if (!(await endIsRight(page, kind, first))) wrong("the end is wrong with reduced motion");
		});
	}
	return [...new Set(problems)];
}

/** The longest frame and the number of late ones (over 25 ms) while each of the three moves. */
async function frames(browser, code) {
	let longest = 0;
	let late = 0;
	for (const [kind, [first]] of Object.entries(MOVES)) {
		const { context, page } = await open(browser, code, kind, { slower: 4 });
		const { gaps } = await page.evaluate(watch, { action: first, ms: 600 });
		longest = Math.max(longest, ...gaps);
		late += gaps.filter((gap) => gap > 25).length;
		await context.close();
	}
	return { longest, late };
}

/** One candidate, one round. The checks run in the first two rounds, the frames in all. */
export async function motion(browser, code, round) {
	const seen = await frames(browser, code);
	return { time: seen.longest, late: seen.late, problems: round < 2 ? await check(browser, code) : [] };
}

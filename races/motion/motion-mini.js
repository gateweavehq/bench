// motion's small entry has animate() only, so the measuring before and after the change is our own.
import { animate } from "motion/mini";

const style = document.createElement("style");
style.textContent = "#panel { display: none; height: 0; overflow: hidden; }";
document.head.append(style);

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const timing = { duration: 0.4, ease: "easeOut" };
const running = new Map();

function move(element, before) {
	const after = element.getBoundingClientRect();
	const x = before.left - after.left;
	const y = before.top - after.top;
	const sx = before.width / after.width;
	const sy = before.height / after.height;
	if (!x && !y && sx === 1 && sy === 1) return;
	element.style.transformOrigin = "0 0";
	running.set(element, animate(element, { transform: [`translate(${x}px, ${y}px) scale(${sx}, ${sy})`, "translate(0px, 0px) scale(1, 1)"] }, timing));
}

let turn = 0;

export default {
	reorder(list, ids) {
		const rows = [...list.children];
		const before = rows.map((row) => row.getBoundingClientRect());
		for (const row of rows) running.get(row)?.cancel();
		list.append(...ids.map((id) => list.querySelector(`[data-id="${id}"]`)));
		if (!still()) rows.forEach((row, i) => move(row, before[i]));
	},
	panel(panel, open) {
		const mine = ++turn;
		const from = panel.getBoundingClientRect().height;
		running.get(panel)?.cancel();
		panel.style.display = "block";
		const to = open ? panel.firstElementChild.scrollHeight : 0;
		const done = () => {
			if (mine !== turn) return;
			panel.style.height = open ? "auto" : "0px";
			if (!open) panel.style.display = "none";
		};
		if (still()) return done();
		panel.style.height = `${to}px`;
		const animation = animate(panel, { height: [`${from}px`, `${to}px`] }, timing);
		running.set(panel, animation);
		void animation.then(done);
	},
	page(main, render, from, to) {
		const before = main.querySelector(from).getBoundingClientRect();
		render();
		if (!still()) move(main.querySelector(to), before);
	},
};

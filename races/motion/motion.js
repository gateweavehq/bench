// motion's full entry: animateLayout for the rows, animate to "auto" for the panel, animateView for the pages.
import { animate, animateLayout, animateView } from "motion";

const style = document.createElement("style");
style.textContent = "#panel { display: none; height: 0; overflow: hidden; }";
document.head.append(style);

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const timing = { duration: 0.4, ease: "easeOut" };
let wanted = false;

export default {
	reorder(list, ids) {
		const update = () => list.append(...ids.map((id) => list.querySelector(`[data-id="${id}"]`)));
		if (still()) return update();
		for (const row of list.children) row.setAttribute("data-layout", "");
		animateLayout(update, timing);
	},
	panel(panel, open) {
		wanted = open;
		panel.style.display = "block";
		const done = () => {
			if (!wanted) panel.style.display = "none";
		};
		if (still()) {
			panel.style.height = open ? "auto" : "0px";
			return done();
		}
		void animate(panel, { height: open ? "auto" : 0 }, timing).then(done);
	},
	page(main, render, from, to) {
		if (still()) return render();
		animateView(render, timing).add(from, to);
	},
};

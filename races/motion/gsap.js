// GSAP: the Flip plugin for the rows and the shared picture, a tween to "auto" for the panel.
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";

gsap.registerPlugin(Flip);
const style = document.createElement("style");
style.textContent = "#panel { display: none; height: 0; overflow: hidden; }";
document.head.append(style);

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const timing = { duration: 0.4, ease: "power1.out" };

export default {
	reorder(list, ids) {
		const state = still() ? null : Flip.getState(list.children);
		list.append(...ids.map((id) => list.querySelector(`[data-id="${id}"]`)));
		if (state) Flip.from(state, timing);
	},
	panel(panel, open) {
		panel.style.display = "block";
		gsap.to(panel, {
			...timing,
			duration: still() ? 0 : timing.duration,
			height: open ? "auto" : 0,
			overwrite: true,
			onComplete: () => {
				if (!open) panel.style.display = "none";
			},
		});
	},
	page(main, render, from, to) {
		const old = main.querySelector(from);
		old.dataset.flipId = "photo";
		const state = still() ? null : Flip.getState(old);
		render();
		const next = main.querySelector(to);
		next.dataset.flipId = "photo";
		if (state) Flip.from(state, { ...timing, targets: next, scale: true });
	},
};

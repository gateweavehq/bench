// View transitions for rows and pages, a CSS transition with @starting-style for the panel.
const style = document.createElement("style");
style.textContent = `
::view-transition-group(*) { animation-duration: 400ms; animation-timing-function: ease-out; }
#panel { display: none; grid-template-rows: 0fr; transition: grid-template-rows 400ms ease-out, display 400ms allow-discrete; }
#panel.open { display: grid; grid-template-rows: 1fr; }
@starting-style { #panel.open { grid-template-rows: 0fr; } }
#panel > div { overflow: hidden; min-height: 0; }
#photo, #hero { view-transition-name: photo; }
@media (prefers-reduced-motion: reduce) {
	#panel { transition: none; }
	::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
}`;
document.head.append(style);

const change = (update) => (document.startViewTransition ? document.startViewTransition(update) : update());

export default {
	reorder(list, ids) {
		for (const row of list.children) row.style.viewTransitionName = `row-${row.dataset.id}`;
		change(() => list.append(...ids.map((id) => list.querySelector(`[data-id="${id}"]`))));
	},
	panel(panel, open) {
		panel.classList.toggle("open", open);
	},
	page(main, render) {
		change(render);
	},
};

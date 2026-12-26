// Ten things our pages rely on. Each gets the same HTML and the same code in happy-dom, jsdom and a real Chromium;
// the browser's answer is the right one. `run` is the body of a function of (document, window) and returns plain data.
export const CHECKS = [
	{ id: "hidden-text", what: "innerText leaves out a hidden element", html: '<p id="p">a<span style="display:none">b</span>c</p>', run: 'return document.getElementById("p").innerText;' },
	{ id: "closed-dialog", what: "a closed dialog is not shown", html: "<dialog id=d>x</dialog>", run: 'return window.getComputedStyle(document.getElementById("d")).display;' },
	{ id: "box-size", what: "the size of a box with padding", html: '<div id="b" style="width:100px;padding:10px">x</div>', run: 'return document.getElementById("b").getBoundingClientRect().width;' },
	{ id: "email-field", what: "an email field refuses a word without @", html: '<input id="e" type="email" value="ada">', run: 'return document.getElementById("e").checkValidity();' },
	{ id: "modal-dialog", what: "showModal makes a dialog modal", html: "<dialog id=d>x</dialog>", run: 'const d = document.getElementById("d"); d.showModal(); return [d.open, d.matches(":modal")];' },
	{ id: "label-click", what: "a click on a label ticks its box", html: '<label for="c">Breakfast</label><input type="checkbox" id="c">', run: 'document.querySelector("label").click(); return document.getElementById("c").checked;' },
	{ id: "disabled-focus", what: "a disabled button takes no focus", html: '<button id="b" disabled>Pay</button>', run: 'const b = document.getElementById("b"); b.focus(); return document.activeElement === b;' },
	{ id: "submitter", what: "requestSubmit names the button that sent the form", html: '<form id="f"><button id="go" name="go">Book</button></form>', run: 'const f = document.getElementById("f"); let who = null; f.addEventListener("submit", (e) => { e.preventDefault(); who = e.submitter && e.submitter.id; }); f.requestSubmit(document.getElementById("go")); return who;' },
	{ id: "has-selector", what: "a :has() selector", html: '<div id="d"><input type="checkbox" checked></div>', run: 'return document.getElementById("d").matches(":has(input:checked)");' },
	{ id: "media-query", what: "a media query for the width of the window", html: "<p>x</p>", run: 'return typeof window.matchMedia === "function" ? window.matchMedia("(min-width: 600px)").matches : "no matchMedia";' },
];

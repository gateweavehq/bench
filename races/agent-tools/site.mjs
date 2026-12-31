// The small site of the browser race, with a judge: each job is done when the site itself has seen it, never because the model says so.
import { createServer } from "node:http";
const page = (title, body) => `<!doctype html><html lang="en"><head><title>${title}</title></head><body><h1>${title}</h1>${body}</body></html>`;
export const JOBS = {
	"sign in and read": { start: "/form", say: "Sign in with the user name ada and the password secret. Then read the order number on the page that opens and answer with it.", judge: (s, answer) => s.signed && answer.includes("A-7319") },
	"choose from a list": { start: "/select", say: "Choose the size Large and the colour Green, then save. Answer with the text the page shows after saving.", judge: (s) => s.saved === "size=l&colour=green" },
	"use a dialog": { start: "/dialog", say: "Delete the second address in the list, and confirm it in the dialog that opens. Answer done when it is gone.", judge: (s) => s.deleted === "2" },
};
// A request that fails is answered and logged; unheard, it would end the whole race.
const heard = (answer) => (q, a) => {
	answer(q, a).catch((error) => {
		console.error(error);
		if (!a.headersSent) a.writeHead(500);
		a.end();
	});
};
export function site() {
	let seen = {};
	const server = createServer(heard(async (q, a) => {
		let body = ""; for await (const c of q) body += c;
		const html = (t, b, more = {}) => { a.writeHead(200, { "content-type": "text/html", ...more }); a.end(page(t, b)); }, path = q.url.split("?")[0];
		if (path === "/form") return html("Sign in", `<form method="post" action="/login"><label>User name <input name="user"></label><label>Password <input name="word" type="password"></label><button>Sign in</button></form>`);
		if (path === "/login") { const ok = body === "user=ada&word=secret"; if (ok) seen.signed = true; a.writeHead(303, { location: "/me", ...(ok && { "set-cookie": "who=ada; Path=/; HttpOnly" }) }); return a.end(); }
		if (path === "/me") return /who=ada/.test(q.headers.cookie ?? "") ? html("Your account", `<p>Hello ada</p><ul><li>Customer number: C-2204</li><li>Order number: A-7319</li><li>Items: 3</li></ul>`) : html("Your account", "<p>You are not signed in.</p>");
		if (path === "/select") return html("Your shirt", `<form method="post" action="/save"><label>Size <select name="size"><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option></select></label><label>Colour <select name="colour"><option value="red">Red</option><option value="blue">Blue</option><option value="green">Green</option></select></label><button>Save</button></form>`);
		if (path === "/save") { seen.saved = body; return html("Saved", "<p>Your choice is saved.</p>"); }
		if (path === "/dialog") return html("Your addresses", `<ul>${["Home, 1 Long Street", "Work, 2 High Road", "Parents, 3 Low Lane"].map((x, i) => `<li id="a${i + 1}">${x} <button onclick="ask(${i + 1})">Delete</button></li>`).join("")}</ul><dialog id="d" aria-label="Delete address"><p>Delete this address?</p><button onclick="d.close()">Keep it</button><button onclick="yes()">Delete it</button></dialog><script>let n;function ask(i){n=i;d.showModal()}async function yes(){await fetch("/delete",{method:"POST",body:String(n)});document.getElementById("a"+n).remove();d.close()}</script>`);
		if (path === "/delete") { seen.deleted = body; a.writeHead(204); return a.end(); }
		a.writeHead(404); a.end();
	}));
	return new Promise((r) => server.listen(0, "127.0.0.1", () => r({ home: `http://127.0.0.1:${server.address().port}`, clear: () => { seen = {}; }, seen: () => seen, close: () => server.close() })));
}

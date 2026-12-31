// A code map of our own: the exact references scip-typescript finds, in one SQLite file, and one question: who uses this?
//   node map.mjs build <settings.json> <map.sqlite>
//     settings: { root, commit, projects: ["<folder or tsconfig>"], scip: "<…/dist/src/main.js>", modules: "<folder with its node_modules>", rest?: { compiler options } }
//     With `rest`, the files git knows and no project contains are read as one project more.
//   node map.mjs who <map.sqlite> <file>:<line>|<name>
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { bindings, isKey, passes } from "./lines.mjs";

const DEFINITION = 1;

/** A package from another folder's node_modules; both are modules only, which require.resolve refuses. */
function take(modules, name) {
	const folder = join(modules, "node_modules", name);
	const about = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
	const entry = about.exports?.["."] ?? about.module ?? about.main;
	const pick = (e) => (typeof e === "string" ? e : pick(e.import ?? e.default));
	return import(pathToFileURL(join(folder, pick(entry))).href);
}

async function build({ root, commit, projects, scip, modules, rest }, target) {
	const { fromBinary } = await take(modules, "@bufbuild/protobuf");
	const { IndexSchema } = await take(modules, "@scip-code/scip");
	const folder = mkdtempSync(join(tmpdir(), "code-map-"));
	rmSync(target, { force: true });
	const db = new DatabaseSync(target);
	db.exec(`PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;
		CREATE TABLE about (commit_id TEXT NOT NULL, built TEXT NOT NULL);
		CREATE TABLE files (id INTEGER PRIMARY KEY, path TEXT NOT NULL UNIQUE);
		CREATE TABLE symbols (id INTEGER PRIMARY KEY, symbol TEXT NOT NULL UNIQUE, name TEXT NOT NULL, file INTEGER, line INTEGER, col INTEGER, says TEXT);
		CREATE TABLE uses (symbol INTEGER NOT NULL, file INTEGER NOT NULL, line INTEGER NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (symbol, file, line, kind)) WITHOUT ROWID;
		CREATE TABLE implements (symbol INTEGER NOT NULL, of INTEGER NOT NULL, PRIMARY KEY (symbol, of)) WITHOUT ROWID;
		CREATE TABLE strings (file INTEGER NOT NULL, line INTEGER NOT NULL, text TEXT NOT NULL);`);
	db.prepare("INSERT INTO about VALUES (?, ?)").run(commit, new Date().toISOString());
	const fileId = db.prepare("INSERT INTO files (path) VALUES (?) ON CONFLICT DO UPDATE SET path = path RETURNING id");
	const symbolId = db.prepare("INSERT INTO symbols (symbol, name) VALUES (?, ?) ON CONFLICT DO UPDATE SET name = name RETURNING id");
	const defined = db.prepare("UPDATE symbols SET file = ?, line = ?, col = ? WHERE id = ? AND file IS NULL");
	const says = db.prepare("UPDATE symbols SET says = ? WHERE id = ?");
	const use = db.prepare("INSERT OR IGNORE INTO uses VALUES (?, ?, ?, ?)");
	const implement = db.prepare("INSERT OR IGNORE INTO implements VALUES (?, ?)");
	const text = db.prepare("INSERT INTO strings VALUES (?, ?, ?)");
	const ids = new Map(), done = new Set();
	const idOf = (symbol) => {
		let id = ids.get(symbol);
		if (id === undefined) {
			id = symbolId.get(symbol, /([\w$]+)`?(?:\(\+?\d*\)\.|[.#/:])?$/.exec(symbol)?.[1] ?? "").id;
			ids.set(symbol, id);
		}
		return id;
	};
	const ours = (symbol) => !symbol.startsWith("local ") && !/ npm (?:typescript|@types\/\S+|@cloudflare\/workers-types) /.test(symbol);

	db.exec("BEGIN");
	const queue = [...projects, ...(rest ? [null] : [])];
	for (const [n, named] of queue.entries()) {
		const project = named ?? join(folder, "rest.json"), file = join(folder, `${n}.scip`);
		if (named === null) {
			const files = execFileSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1e8 }).split("\0").filter((f) => /\.[cm]?[jt]sx?$/.test(f) && !done.has(f) && existsSync(join(root, f)));
			if (!files.length) continue;
			writeFileSync(project, JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "Bundler", allowJs: true, checkJs: false, noEmit: true, skipLibCheck: true, strict: true, jsx: "preserve", types: [], ...rest }, files: files.map((f) => join(root, f)) }));
		}
		execFileSync(process.execPath, ["--max-old-space-size=8000", scip, "index", "--no-progress-bar", "--cwd", root, "--output", file, project], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
		const index = fromBinary(IndexSchema, readFileSync(file));
		rmSync(file);
		for (const document of index.documents) {
			const path = document.relativePath.replaceAll("\\", "/");
			// A file that two projects contain is read once: its first project knows it best.
			if (path.startsWith("..") || path.includes("node_modules/") || done.has(path)) continue;
			done.add(path);
			const at = fileId.get(path).id, source = readFileSync(join(root, path), "utf8"), lines = source.split("\n"), bound = bindings(source), passed = passes(source);
			// The name a file gives to something it takes out of a module or an object stands for that thing.
			const alias = new Map();
			const all = document.occurrences.filter((o) => o.symbol).sort((a, b) => a.range[0] - b.range[0] || a.range[1] - b.range[1]);
			for (const [i, o] of all.entries()) {
				if (!o.symbol.startsWith("local ") || !(o.symbolRoles & DEFINITION)) continue;
				for (const other of [...all.slice(Math.max(0, i - 6), i), ...all.slice(i + 1, i + 6)]) {
					if (!ours(other.symbol) || other.symbolRoles & DEFINITION || other.range[0] !== o.range[0]) continue;
					const same = other.range[1] === o.range[1];
					const before = other.range.at(-1) < o.range[1] && /^\s*:\s*$/.test(lines[o.range[0]].slice(other.range.at(-1), o.range[1]));
					if (same || before) alias.set(o.symbol, [...(alias.get(o.symbol) ?? []), other.symbol]);
				}
			}
			for (const o of all) {
				const line = o.range[0] + 1;
				for (const symbol of alias.get(o.symbol) ?? [o.symbol]) {
					if (!ours(symbol)) continue;
					const id = idOf(symbol);
					if (o.symbolRoles & DEFINITION && !alias.has(o.symbol)) defined.run(at, line, o.range[1], id);
					else use.run(id, at, line, passed.has(line) ? "pass" : bound.has(line) ? "name" : isKey(lines[o.range[0]], o.range[1], o.range.at(-1)) ? "key" : "use");
				}
			}
			for (const s of document.symbols) {
				if (!ours(s.symbol)) continue;
				says.run((s.documentation[0] ?? "").replace(/^```\w*\n|\n```$/g, "").slice(0, 200), idOf(s.symbol));
				for (const r of s.relationships) if (r.isImplementation && ours(r.symbol)) implement.run(idOf(s.symbol), idOf(r.symbol));
			}
			for (const [i, l] of lines.entries()) for (const m of l.matchAll(/(["'`])((?:\/|\.{1,2}\/)?[\w$.-]+(?:\/[\w$.:-]+)+)\1/g)) text.run(at, i + 1, m[2]);
		}
	}
	db.exec("COMMIT; CREATE INDEX symbol_name ON symbols (name); CREATE INDEX implements_of ON implements (of); VACUUM");
	db.close();
	rmSync(folder, { recursive: true, force: true });
	console.log(`${done.size} files, ${ids.size} symbols, ${Math.round(statSync(target).size / 1e5) / 10} MB`);
}

/** Who uses it, for sure (`uses`), and what may reach it although no reference says so (`unclear`). */
export function who(db, question) {
	const { commit_id: commit } = db.prepare("SELECT commit_id FROM about").get();
	const place = /^(.+):(\d+)$/.exec(question);
	// A line can define more than the function, such as the fields of what it returns: its own name comes first.
	// The key of an object defines nothing itself: whoever calls what the object stands for calls it.
	const targets = place
		? [db.prepare("SELECT s.*, f.path FROM symbols s JOIN files f ON f.id = s.file WHERE f.path = ? AND s.line = ? AND s.symbol NOT LIKE '%/' ORDER BY s.col LIMIT 1").get(place[1], Number(place[2]))
			?? db.prepare("SELECT s.*, f.path FROM uses u JOIN files g ON g.id = u.file JOIN symbols s ON s.id = u.symbol JOIN files f ON f.id = s.file WHERE g.path = ? AND u.line = ? AND u.kind = 'key' LIMIT 1").get(place[1], Number(place[2]))].filter(Boolean)
		: db.prepare("SELECT s.*, f.path FROM symbols s JOIN files f ON f.id = s.file WHERE s.name = ? AND s.symbol NOT LIKE '%)'").all(question);
	const usesOf = db.prepare("SELECT f.path, u.line, u.kind FROM uses u JOIN files f ON f.id = u.file WHERE u.symbol = ? ORDER BY f.path, u.line");
	return targets.map((target) => {
		const uses = new Map(), unclear = new Map();
		const add = (to, rows, why) => { for (const r of rows) if (r.kind === "use") to.set(`${r.path}:${r.line}`, why); };
		add(uses, usesOf.all(target.id), "");
		// Called through the interface it implements: this one or another implementation answers.
		for (const { of } of db.prepare("SELECT of FROM implements WHERE symbol = ?").all(target.id)) add(uses, usesOf.all(of), "through the interface it implements");
		// The same method on a type that has no body and names no implementation: a remote call, for one.
		if (/[#.:][\w$`]+\(?\)?\.$/.test(target.symbol) && target.symbol.includes("#") || /:/.test(target.symbol)) {
			for (const other of db.prepare(`SELECT s.id, s.symbol, f.path, s.line FROM symbols s JOIN files f ON f.id = s.file
				WHERE s.name = ? AND s.id <> ? AND NOT EXISTS (SELECT 1 FROM implements i WHERE i.of = s.id)`).all(target.name, target.id))
				if (bodiless(other.symbol)) add(unclear, usesOf.all(other.id), `through ${other.path}:${other.line}, which has the same name and no body`);
		}
		// A file only passes it on, and something names that file in a string.
		const names = usesOf.all(target.id).filter((r) => r.kind === "pass" && r.path !== target.path);
		for (const { path } of names) {
			const stem = path.replace(/\.\w+$/, "").split("/").slice(-2).join("/");
			const by = db.prepare("SELECT f.path, x.line FROM strings x JOIN files f ON f.id = x.file WHERE (x.text LIKE '%' || ? OR x.text LIKE '%' || ? || '.%') AND f.path <> ?").all(stem, stem, path);
			for (const r of by) if (!uses.has(`${r.path}:${r.line}`)) unclear.set(`${r.path}:${r.line}`, `names the file ${path}, which passes it on`);
		}
		for (const k of uses.keys()) unclear.delete(k);
		return { name: target.name, at: `${target.path}:${target.line}`, says: target.says, commit, uses: [...uses].map(([at, why]) => ({ at, why })), unclear: [...unclear].map(([at, why]) => ({ at, why })) };
	});

	function bodiless(symbol) {
		const owner = symbol.slice(0, symbol.lastIndexOf("#") + 1);
		return owner !== "" && /^interface /.test(db.prepare("SELECT says FROM symbols WHERE symbol = ?").get(owner)?.says ?? "");
	}
}

const [command, a, b] = process.argv.slice(2);
if (process.argv[1]?.endsWith("map.mjs")) {
	if (command === "build" && a && b) await build(JSON.parse(readFileSync(a, "utf8")), b);
	else if (command === "who" && b && existsSync(a)) {
		const db = new DatabaseSync(a, { readOnly: true });
		const found = who(db, b);
		// Silence would read as "nobody calls it".
		if (!found.length) console.log(`unknown: the map of commit ${db.prepare("SELECT commit_id FROM about").get().commit_id} knows no function at ${b}`);
		for (const t of found) {
			console.log(`${t.name} at ${t.at}, commit ${t.commit}\n${t.uses.map((u) => `  ${u.at}${u.why ? `  (${u.why})` : ""}`).join("\n") || "  no use found"}`);
			if (t.unclear.length) console.log(`  may reach it, not proven:\n${t.unclear.map((u) => `  ? ${u.at}  (${u.why})`).join("\n")}`);
		}
	} else {
		console.error("node map.mjs build <settings.json> <map.sqlite> | node map.mjs who <map.sqlite> <file>:<line>|<name>");
		process.exitCode = 1;
	}
}

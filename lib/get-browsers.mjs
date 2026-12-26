// Downloads the browsers of the agent race into .browsers/ (Linux x64): the newest full release that is at least three days old.
// GitHub names the SHA-256 of every file; one that does not match is not unpacked.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const WANT = {
	lightpanda: { repo: "lightpanda-io/browser", file: /^lightpanda-x86_64-linux$/, program: "lightpanda" },
	obscura: { repo: "h4ckf0r0day/obscura", file: /^obscura-x86_64-linux\.tar\.gz$/, program: "obscura" },
	clearcote: { repo: "clearcotelabs/clearcote-browser", file: /linux-x64\.tar\.xz$/, program: /^(chrome|clearcote)$/ },
};
const find = (dir, program) => { for (const f of readdirSync(dir, { withFileTypes: true, recursive: true })) if (f.isFile() && (program instanceof RegExp ? program.test(f.name) : f.name === program)) return join(f.parentPath, f.name); };

const got = {};
rmSync(".browsers", { recursive: true, force: true });
for (const [name, { repo, file, program }] of Object.entries(WANT)) {
	const answer = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=20`, { headers: process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {} });
	if (!answer.ok) throw new Error(`${repo}: ${answer.status}`);
	const release = (await answer.json()).find((r) => !r.prerelease && !r.draft && Date.now() - Date.parse(r.published_at) > 3 * 864e5 && r.assets.some((a) => file.test(a.name)));
	const asset = release.assets.find((a) => file.test(a.name));
	const bytes = Buffer.from(await (await fetch(asset.browser_download_url)).arrayBuffer());
	if (`sha256:${createHash("sha256").update(bytes).digest("hex")}` !== asset.digest) throw new Error(`${asset.name}: the checksum is wrong or missing`);
	const dir = resolve(".browsers", name);
	mkdirSync(dir, { recursive: true });
	const at = join(dir, asset.name.includes(".tar.") ? "download" : program);
	writeFileSync(at, bytes, { mode: 0o755 });
	if (asset.name.includes(".tar.")) { execFileSync("tar", ["xf", at, "-C", dir]); rmSync(at); }
	got[name] = { version: release.tag_name, file: asset.name, path: find(dir, program), download: asset.size };
	console.log(name, release.tag_name, got[name].path);
}
writeFileSync(".browsers/list.json", JSON.stringify(got));

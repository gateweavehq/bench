// What the registries say about every package in the races: is it looked after, does it have a known fault?
import { readFileSync, writeFileSync } from "node:fs";
const wanted = Object.keys(JSON.parse(readFileSync("package.json", "utf8")).dependencies).sort();
const get = async (url, init) => { const r = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
const packages = {};
for (const name of wanted) {
	const version = JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8")).version;
	const all = await get(`https://registry.npmjs.org/${name.replace("/", "%2f")}`);
	const here = all.versions[version] ?? {};
	const faults = await get("https://api.osv.dev/v1/query", { method: "POST", body: JSON.stringify({ version, package: { name, ecosystem: "npm" } }) });
	const downloads = await get(`https://api.npmjs.org/downloads/point/last-week/${name}`).catch(() => ({}));
	packages[name] = { version, latest: all["dist-tags"].latest, released: all.time[version]?.slice(0, 10), newest: all.time[all["dist-tags"].latest]?.slice(0, 10), licence: here.license ?? null, needs: Object.keys(here.dependencies ?? {}).length, downloads: downloads.downloads ?? null, deprecated: Boolean(here.deprecated), faults: (faults.vulns ?? []).map((v) => v.id) };
}
writeFileSync("results/facts.json", `${JSON.stringify({ read: new Date().toISOString().slice(0, 10), packages }, null, 2)}\n`);
for (const [n, p] of Object.entries(packages)) if (p.deprecated || p.faults.length || Date.now() - Date.parse(p.newest) > 540 * 864e5) console.log(`${n} ${p.version}: ${p.deprecated ? "deprecated " : ""}${p.faults.join(" ")} newest release ${p.newest}`);

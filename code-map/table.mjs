// The table of README.md for results/code-map.json.
const cell = (text) => String(text ?? "").replaceAll("|", "\\|").replace(/[\r\n<>]+/g, " ");
const both = (c, projects, key, unit) => (c.builds ? projects.map((p) => `${c.builds[p.name][key]}`).join(" / ") + unit : "none");

/** Silent misses first: a caller nobody was told about costs more than a line too many. */
export const ranked = (candidates) => [...candidates].sort((a, b) => a.missed - b.missed || a.wrong - b.wrong || a.unresolved - b.unresolved);

export function codeMapTable(r) {
	const functions = r.projects.reduce((n, p) => n + p.functions, 0), callers = r.projects.reduce((n, p) => n + p.callers, 0);
	const names = r.projects.map((p) => `[${p.name}](${p.repository}/tree/${p.commit}) (${p.files} files)`).join(" and ");
	return `### ${cell(r.title)}\n\n${functions} functions in ${names}, with ${callers} callers found by reading the code before any tool ran: [the lists](code-map/truth), open for corrections. **One of the three is ours** (\`code-map/map.mjs\`). Missed means the tool did not say a word about a caller. Unresolved means it named the caller as possible, not as proven. Imports are taken out of every answer alike. Build figures are ${r.projects.map((p) => p.name).join(" / ")}.\n\n| Way | Functions exactly right | Callers missed | Unresolved | Wrong lines | Offered as possible, but none | Build | Memory | File | One question |\n|---|---|---|---|---|---|---|---|---|---|\n${ranked(r.candidates).map((c) => `| ${cell(c.name)} ${cell(c.version)}${c.ours ? " (ours)" : ""} | ${c.exact} of ${functions} | ${c.missed} | ${c.unresolved} | ${c.wrong} | ${c.doubtful} | ${both(c, r.projects, "seconds", " s")} | ${both(c, r.projects, "peakMB", " MB")} | ${both(c, r.projects, "fileMB", " MB")} | ${c.askMs} ms |`).join("\n")}\n\nMeasured ${r.measured}, ${r.rounds} builds each, ${cell(r.machine)}. Few functions, chosen to be hard: this shows where a way fails, not how often. Callers count by line; [what that means for each way](code-map/README.md#what-the-map-does-not-see). [Every fault by name](results/code-map.json).`;
}

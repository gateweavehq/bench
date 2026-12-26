// Writes the tables of README.md and the whole of RULES.md from choices.json and results/, so they cannot drift apart.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { providerTable, strategyTable } from "./providers.mjs";
const cell = (text) => String(text ?? "").replaceAll("|", "\\|").replace(/[\r\n<>]+/g, " ");
const { choices, right_code } = JSON.parse(readFileSync("choices.json", "utf8"));
const results = Object.fromEntries(readdirSync("results").filter((f) => f !== "facts.json").map((f) => [f.slice(0, -5), JSON.parse(readFileSync(`results/${f}`, "utf8"))]));
const facts = existsSync("results/facts.json") ? JSON.parse(readFileSync("results/facts.json", "utf8")).packages : {};
const head = { library: "Libraries", ui: "Interface", architecture: "Architecture" };

const chosen = Object.entries(head).map(([kind, title]) => `### ${title}\n\n| Need | We use | Instead of | Why | Decided by |\n|---|---|---|---|---|\n${choices.filter((c) => c.kind === kind).map((c) => `| ${cell(c.need)} | **${c.use.replace("<dialog>", "`<dialog>`")}** | ${cell(c.instead_of.join(", "))} | ${cell(c.why)} | ${c.race ? `[race](results/${c.race}.json)` : c.source ? `[source](${c.source})` : c.status === "open" ? "not measured yet" : "our own use"} |`).join("\n")}`).join("\n\n");
const ms = (us) => (us === undefined ? "" : us >= 1000 ? `${(us / 1000).toFixed(1)} ms` : `${us} µs`);
const engines = (r) => { const names = [...new Set(r.candidates.flatMap((c) => Object.keys(c.engines ?? {})))]; return names.length < 2 ? "" : `\n\nThe same in other browsers. Phone is Chrome with a processor four times slower, webkit is the engine of Safari.\n\n| Candidate | ${names.join(" | ")} |\n|---|${names.map(() => "---|").join("")}\n${r.candidates.map((c) => `| ${cell(c.name)} | ${names.map((n) => ms(c.engines?.[n])).join(" | ")} |`).join("\n")}`; };
const agents = results["agent-browsers"];
const driven = agents ? `\n\n### ${agents.title}\n\nThe same small site and the same ${agents.checks.length} jobs for all, driven by ${agents.driver}. Speed is ${agents.pages} pages in ${agents.tabs} tabs at once, memory is what all processes of the browser hold together right after it, with the tabs still open.\n\n| Browser | Jobs it can do | Start to first text | Pages a second | Memory | Cannot |\n|---|---|---|---|---|---|\n${agents.candidates.map((c) => `| **${cell(c.name)}** ${cell(c.version)} | ${c.can} of ${c.of} | ${c.start ?? "-"} ms | ${c.pages ?? "-"} | ${c.memory ?? "-"} MB | ${cell([...c.missing.map((m) => m.what), ...(c.problem ? [c.problem] : [])].join("; "))} |`).join("\n")}\n\n| Driver, same Chrome | One round: sign in, read, choose |\n|---|---|\n${agents.drivers.map((d) => `| ${d.name} ${d.version} | ${d.time} ms |`).join("\n")}\n\nMeasured ${agents.measured}, ${agents.rounds} rounds, ${cell(agents.machine)}. Whether a browser gets past a bot check is not measured here.` : "";
const tables = Object.values(results).filter((r) => !["agent-browser", "ci"].includes(r.kind)).map((r) => `### ${r.title}\n\n| Candidate | Score | Sent to a visitor | Start | One run | Right? |\n|---|---|---|---|---|---|\n${r.candidates.map((c) => `| ${c.name === r.chosen ? `**${cell(c.name)}**` : cell(c.name)}${Object.values(c.versions)[0] ? ` ${cell(Object.values(c.versions).join(", "))}` : ""} | ${c.score} | ${(c.size / 1024).toFixed(1)} kB | ${ms(c.start)} | ${ms(c.time)} | ${c.right ? "yes" : cell(c.problem)} |`).join("\n")}${engines(r)}\n\nMeasured ${r.measured}, ${r.rounds} rounds, ${cell(r.machine)}. ${r.proposal ? cell(`${r.proposal.look ? "To look at: " : ""}${r.proposal.why}`) : ""}.`).join("\n\n") + driven;
const worries = Object.entries(facts).filter(([, p]) => p.deprecated || p.faults.length);
const care = worries.length ? worries.map(([n, p]) => `- ${n} ${p.version}: ${p.deprecated ? "deprecated" : ""} ${p.faults.join(", ")}`).join("\n") : "No candidate is deprecated or has a known fault in the version we race.";

const ci = [results["ci-strategies"] && strategyTable(results["ci-strategies"]), providerTable(JSON.parse(readFileSync("providers.json", "utf8")))].filter(Boolean).join("\n\n");
let text = readFileSync("README.md", "utf8");
for (const [name, body] of Object.entries({ choices: chosen, races: tables, ci, care })) text = text.replace(new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`), (_, a, b) => `${a}\n${body}\n${b}`);
writeFileSync("README.md", text);

const rules = ["# How we build", "", "Written by gateweavehq/bench from what was measured. Do not edit it here: change `choices.json` there.", "", "## Use", "", ...choices.map((c) => `- **${c.need}:** ${c.use}, not ${c.instead_of.join(", ")}. ${c.rule}`), "", "## Right code", "", ...right_code.map((r) => `- ${r}`), ""].join("\n");
writeFileSync("RULES.md", rules);
console.log(`README.md, RULES.md (${Buffer.byteLength(rules)} bytes)`);

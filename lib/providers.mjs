// The tables about CI. The order comes from the price alone, then the name: whether a link pays or who sponsors is never read for it.
const cell = (text) => String(text ?? "").replaceAll("|", "\\|").replace(/[\r\n<>]+/g, " ");
const price = (dollars) => (dollars === null ? "not stated" : `$${dollars.toFixed(4)}`);

export const order = (providers) => [...providers].sort((a, b) => (a.price2 ?? Infinity) - (b.price2 ?? Infinity) || a.name.localeCompare(b.name)).map((p) => p.name);

export function providerTable({ providers, read }) {
	const by = new Map(providers.map((p) => [p.name, p]));
	const paid = providers.filter((p) => p.referral);
	const rows = order(providers).map((name) => {
		const p = by.get(name), link = p.referral ? `<a href="${encodeURI(p.referral.url)}" rel="sponsored nofollow">${cell(name)}</a> (advertising)` : `[${cell(name)}](${p.page})`;
		return `| ${link} | [${price(p.price2)}](${p.source}) | ${price(p.price4)} | ${cell(p.free)} | ${p.measured ? "yes" : "not yet"} | ${cell(p.note)} |`;
	});
	return `### Where CI can run\n\n| Provider | A minute, 2 CPUs | A minute, 4 CPUs | Free | Measured here | Note |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n\nPrices for Linux on x64, read on the providers' own pages on ${read}. The cheapest comes first; a low price for a slow machine can still cost more. ${paid.length ? `We earn when somebody signs up through a link marked "advertising": ${paid.map((p) => `${p.name} pays ${cell(p.referral.pays)}`).join("; ")}. It does not change the order or the numbers.` : "No link here earns us anything."}`;
}

export const strategyTable = (r) => `### ${r.title}\n\n| Question | Way | The step itself | First job starts to last job ends | Waits for a machine | Minutes paid for | Rounds that failed |\n|---|---|---|---|---|---|---|\n${r.ways.map((w) => `| ${cell(w.question)} | ${cell(w.way)} | ${w.step === null ? "" : `${w.step} s`} | ${w.work ?? "-"} s | ${w.wait ?? "-"} s | ${w.paid ?? "-"} | ${w.failed} of ${w.rounds} |`).join("\n")}\n\nMeasured ${r.measured} on ${cell(r.provider)}, the middle of all rounds, by [the provider's own clock](${r.run}).`;

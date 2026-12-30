// Precondition: each input is a valid, complete SemVer version. Drop build metadata.
// Numeric identifiers cannot have leading zeroes, so decimal length preserves precision.
function parts(version) {
	const bare = version.split("+", 1)[0];
	const dash = bare.indexOf("-");
	return dash < 0 ? [bare.split("."), []] : [bare.slice(0, dash).split("."), bare.slice(dash + 1).split(".")];
}

function identifier(a, b) {
	if (a === b) return 0;
	const numericA = /^[0-9]+$/.test(a);
	const numericB = /^[0-9]+$/.test(b);
	if (numericA !== numericB) return numericA ? -1 : 1;
	if (numericA && a.length !== b.length) return a.length < b.length ? -1 : 1;
	return a < b ? -1 : 1;
}

export function run([a, b]) {
	const [coreA, preA] = parts(a), [coreB, preB] = parts(b);
	for (let i = 0; i < 3; i++) {
		const order = identifier(coreA[i], coreB[i]);
		if (order) return order;
	}
	if (!preA.length || !preB.length) return preA.length ? -1 : preB.length ? 1 : 0;
	for (let i = 0; i < Math.min(preA.length, preB.length); i++) {
		const order = identifier(preA[i], preB[i]);
		if (order) return order;
	}
	return Math.sign(preA.length - preB.length);
}

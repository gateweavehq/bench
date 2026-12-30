// Precedence only. Both inputs are already validated full SemVer versions.
const chain = ["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta", "1.0.0-beta.2",
	"1.0.0-beta.11", "1.0.0-rc.1", "1.0.0", "1.0.1", "1.2.0", "1.10.0", "2.0.0"];
const cases = [];
for (let i = 1; i < chain.length; i++) {
	cases.push({ input: [chain[i - 1], chain[i]], expect: -1 }, { input: [chain[i], chain[i - 1]], expect: 1 });
}
cases.push(
	{ input: ["1.2.3", "1.2.3"], expect: 0 },
	{ input: ["1.2.3+build.9", "1.2.3+build.1"], expect: 0 },
	{ input: ["1.2.3-alpha.2+ci", "1.2.3-alpha.2"], expect: 0 },
	{ input: ["1.2.3-A", "1.2.3-a"], expect: -1 },
	{ input: ["1.2.3-beta.1", "1.2.3-beta.1.0"], expect: -1 },
	{ input: ["1.2.3-beta.9007199254740992", "1.2.3-beta.9007199254740993"], expect: -1 },
	{ input: ["1.2.3-beta.9007199254740993", "1.2.3-beta.9007199254740992"], expect: 1 },
	{ input: ["1.2.3-00a", "1.2.3-0a"], expect: -1 },
	{ input: ["1.2.3-alpha.99", "1.2.3-alpha.100"], expect: -1 },
	{ input: ["1.2.3-0", "1.2.3--"], expect: -1 },
	{ input: ["1.0.0-pre-release+5", "1.0.0-pre-release+6"], expect: 0 },
	{ input: ["9007199254740993.0.0", "9007199254740992.5.0"], expect: 1 },
);
export default { title: "Compare two complete release versions", kind: "function", normalise: Math.sign, cases };

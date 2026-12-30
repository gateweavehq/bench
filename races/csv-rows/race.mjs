// Trusted string cells with comma separators and LF, without a trailing record separator.
const cases = [
	[[], ""],
	[[["team", "open"], ["alpha", "008"], ["beta", "0"]], "team,open\nalpha,008\nbeta,0"],
	[[["first", "", "third"], ["", "middle", ""]], "first,,third\n,middle,"],
	[[["Hi, there", 'Say "yes"']], '"Hi, there","Say ""yes"""'],
	[[["one\ntwo", "three\rfour", "five\r\nsix"]], '"one\ntwo","three\rfour","five\r\nsix"'],
	[[["Çeşme", "ไทย", "😀", "邮件"]], "Çeşme,ไทย,😀,邮件"],
	[[['"', 'a,"b"']], '"""","a,""b"""'],
];
const sample = Array.from({ length: 64 }, (_, i) => ["row" + i, "bar, baz", 'a"b', "é"]);
cases.push([sample, sample.map((_, i) => 'row' + i + ',"bar, baz","a""b",é').join("\n")]);
export default {
	title: "Write CSV from rows of text",
	kind: "function",
	cases: cases.map(([input, expect]) => ({ input, expect })),
};

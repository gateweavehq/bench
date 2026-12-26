export default {
	title: "Join Tailwind class names, the last one wins",
	kind: "function",
	cases: [
		{ input: ["px-2 py-1", "px-4"], expect: "py-1 px-4" },
		{ input: ["text-sm text-red-500", false, undefined, "text-lg"], expect: "text-red-500 text-lg" },
		{ input: ["rounded-md bg-white hover:bg-gray-50", "hover:bg-blue-50"], expect: "rounded-md bg-white hover:bg-blue-50" },
		{ input: ["flex items-center gap-2", "block"], expect: "items-center gap-2 block" },
		{ input: ["p-4", ["sm:p-6", "p-2"]], expect: "sm:p-6 p-2" },
	],
};

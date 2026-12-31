const PASSES = /^[ \t]*export\s+(?:type\s+)?(?:\{[^}]*\}|\*(?:\s+as\s+\w+)?)(?:\s*from\s*["'][^"']+["'])?/gm;

/**
 * The lines on which a file only takes a name in or passes it on: imports, `export … from` and what
 * it takes out of a module it loads later. No caller stands there, whatever a tool says.
 */
export function bindings(source) {
	return within(source, [
		/^[ \t]*import\b[^;'"]*?from\s*["'][^"']+["']/gm,
		PASSES,
		/\b(?:const|let|var)\s*\{[^}]*\}\s*=\s*await\s+import\([^)]*\)/g,
	]);
}

function within(source, patterns) {
	const found = new Set();
	for (const pattern of patterns) for (const m of source.matchAll(pattern)) {
		const first = source.slice(0, m.index + m[0].length - m[0].trimStart().length).split("\n").length;
		for (let i = 0; i < m[0].trimStart().split("\n").length; i++) found.add(first + i);
	}
	return found;
}

/** The lines on which a file passes a name on without using it. */
export const passes = (source) => within(source, [PASSES]);

/** Whether the name between two columns is a key an object gives a value to: another body for it, not a call. */
export function isKey(line, from, to) {
	return /(?:^|[{,])\s*(?:async\s+)?$/.test(line.slice(0, from)) && /^\s*(?::(?!:)|\([^)]*\)\s*(?::[^{;]+)?\{)/.test(line.slice(to));
}

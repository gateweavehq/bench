// The four test runners, each used the way its own documentation shows. A test file gets the same body in each:
// only the first lines differ, which turn `eq`, `fn`, `calls` and `clock` into the runner's own words.
// `count` reads how many tests ran from the runner's own summary.
// `page` is how a file gets a page without a browser: by a comment for runners that have environments, by a package otherwise.
const happy = 'import { GlobalRegistrator } from "@happy-dom/global-registrator";\nimport { afterAll } from "RUNNER";\nGlobalRegistrator.register({ url: "http://localhost/" });\nafterAll(() => GlobalRegistrator.unregister());\n';

export default {
	vitest: {
		package: ["vitest"],
		head: 'import { describe, it, expect, vi } from "vitest";\nconst eq = (a, b) => expect(a).toEqual(b);\nconst fn = (impl) => vi.fn(impl);\nconst calls = (f) => f.mock.calls.length;\nconst clock = { install: () => vi.useFakeTimers({ now: 0 }), tick: (ms) => vi.advanceTimersByTime(ms), restore: () => vi.useRealTimers() };\n',
		page: { "happy-dom": "// @vitest-environment happy-dom\n" },
		run: (files) => [["node_modules/.bin/vitest", "run", "--root", ".", ...files]],
		count: (out) => out.match(/Tests\s+.*\((\d+)\)/)?.[1],
	},
	bun: {
		package: [],
		head: 'import { describe, it, expect, mock, jest } from "bun:test";\nconst eq = (a, b) => expect(a).toEqual(b);\nconst fn = (impl) => mock(impl);\nconst calls = (f) => f.mock.calls.length;\nconst clock = { install: () => { jest.useFakeTimers(); jest.setSystemTime(0); }, tick: (ms) => jest.advanceTimersByTime(ms), restore: () => jest.useRealTimers() };\n',
		page: { "happy-dom": happy.replace("RUNNER", "bun:test") },
		run: (files) => [["bun", "test", ...(files.length ? files.map((f) => `./${f}`) : [])]],
		count: (out) => out.match(/Ran (\d+) tests?/)?.[1],
	},
	node: {
		package: [],
		head: 'import { describe, it, mock } from "node:test";\nimport assert from "node:assert/strict";\nconst eq = (a, b) => assert.deepEqual(a, b);\nconst fn = (impl) => mock.fn(impl);\nconst calls = (f) => f.mock.callCount();\nconst clock = { install: () => mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 0 }), tick: (ms) => mock.timers.tick(ms), restore: () => mock.timers.reset() };\n',
		page: { "happy-dom": happy.replace("RUNNER", "node:test").replaceAll("afterAll", "after") },
		run: (files) => [[process.execPath, "--test", ...files]],
		count: (out) => out.match(/^[ℹ#] tests (\d+)/m)?.[1],
	},
	jest: {
		package: ["jest"],
		// Jest runs ES modules only with this flag of Node, as its documentation says, and without a transform.
		head: 'import { describe, it, expect, jest } from "@jest/globals";\nconst eq = (a, b) => expect(a).toEqual(b);\nconst fn = (impl) => jest.fn(impl);\nconst calls = (f) => f.mock.calls.length;\nconst clock = { install: () => { jest.useFakeTimers({ now: 0 }); }, tick: (ms) => jest.advanceTimersByTime(ms), restore: () => jest.useRealTimers() };\n',
		page: { "happy-dom": "/** @jest-environment @happy-dom/jest-environment */\n" },
		config: { "jest.config.json": '{ "transform": {}, "testEnvironment": "node" }\n' },
		run: (files) => [[process.execPath, "--experimental-vm-modules", "node_modules/jest/bin/jest.js", "--rootDir", ".", ...files]],
		count: (out) => out.match(/Tests:.*?(\d+) total/)?.[1],
	},
};

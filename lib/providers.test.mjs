import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { order, providerTable } from "./providers.mjs";

const list = JSON.parse(readFileSync("providers.json", "utf8"));

test("a link that pays does not move a provider", () => {
	const before = order(list.providers);
	for (const p of list.providers) assert.deepEqual(order(list.providers.map((q) => (q === p ? { ...q, referral: { url: "https://example.com/?ref=1", pays: "a lot" } } : q))), before);
});
test("a link that pays says so beside it, and the others stay plain", () => {
	const text = providerTable({ ...list, providers: list.providers.map((p, i) => (i ? { ...p, referral: null } : { ...p, referral: { url: "https://example.com/?ref=1", pays: "10 %" } })) });
	assert.equal(text.match(/\(advertising\)/g).length, 1);
	assert.match(text, /rel="sponsored nofollow"/);
	assert.match(text, /We earn when/);
	assert.match(providerTable({ ...list, providers: list.providers.map((p) => ({ ...p, referral: null })) }), /No link here earns us anything/);
});
test("every provider names where its price and its terms were read", () => {
	for (const p of list.providers) { assert.match(p.source, /^https:/); assert.match(p.terms, /^https:/); }
});

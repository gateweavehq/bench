# Reproducing the data and icon comparisons

From a clean checkout run the following commands. Use the same Node release, browser builds and host for all candidates within a comparison.

```sh
bun install --frozen-lockfile
./node_modules/.bin/playwright-core install firefox webkit
BENCH_ENGINES=chrome,phone,firefox,webkit bun run race csv-rows query-values group-records graphemes version-order icons validators class-names dates markdown dialog routers
bun run readme
bun run test
```

The initial sample used Node 26.15.1 and nine rounds. A Chrome installation is required. Set BENCH_CHROME to select another installed Chrome channel. The phone measurement uses fourfold CPU throttling in Chrome. The recorded engines and machine belong to each individual results file. Compare scores only inside the same table.

## Contracts

| Area | Work | Scope |
| --- | --- | --- |
| [CSV rows](races/csv-rows/race.mjs) | Encode rectangular arrays of trusted strings as comma-delimited text with LF separators. Include commas, embedded quotes, CR, LF and Unicode. | Parsing, streaming and spreadsheet formula handling need separate tests. Apply export policy before encoding. |
| [Query values](races/query-values/race.mjs) | Extract every value of one named form-encoded filter, retaining input order, empty values, duplicates, literal plus signs and Unicode. | Keys are flat. Brackets remain part of a key. Use valid flat query strings of up to 100 fields with an optional leading question mark. The qs adapter raises its default array limit for the same workload. |
| [Record groups](races/group-records/race.mjs) | Build a lookup by string key. Preserve duplicates and row order within each group. Treat keys such as constructor like other data. | Key enumeration order and the choice of Map or object are outside the contract. Only the correctness check normalizes those representations. |
| [Graphemes](races/graphemes/race.mjs) | Split labels into extended grapheme clusters. Include combining marks, flags, joined emoji, Thai text, a Devanagari conjunct and Hangul. | Reuse the segmenter across calls. These examples cannot establish full Unicode conformance. |
| [Version order](races/version-order/race.mjs) | Compare two valid complete [SemVer versions](https://semver.org/#spec-item-11). Exercise numeric prereleases, identifiers, prefix length and build metadata. | This sample requires exact order above the safe integer limit. The two package comparisons tie adjacent numeric prereleases there. A sole correct result establishes no speed lead. Input validation, ranges and package resolution remain separate operations. |
| [Icons](races/icons/race.mjs) | Mount the same twelve named actions with static imports. Check visible and distinct SVGs, decorative semantics, accessible button names and keyboard activation. | Mount time excludes the interaction checks. React is already present. The sample covers twelve icons and cannot measure the cost of changing an existing visual system. |
| [Routers](races/routers/race.mjs) | Answer web requests for one API of sixty routes with parameters. Parameters arrive decoded, a trailing slash answers as the path without it, a method the route does not allow is a 405, two cookies set both arrive, a CORS preflight is a 204, an error thrown in a handler is a plain 500, a body over one megabyte is a 413, HEAD answers as GET with nobody home, and an unclaimed path is a 404. | Requests are constructed inside the timed run, so the cost of undici is in every number the same way. What a browser or a proxy does before the Worker is outside the contract. Streaming bodies, uploads without a content length and WebSocket answers need separate tests. |

For function tasks the child process checks each expected answer before timing repeated batches. Startup includes module evaluation. Only a complete measurement qualifies. For browser tasks Chrome supplies the scored time. Every requested engine must pass the same correctness requirements.

## Interpreting a result

Incorrect candidates score zero. The reference choice can differ from the fastest measured candidate. Size counts for half, startup and execution for a quarter each, with missing browser startup omitted and weights normalized. A lead of 15 hundredths or more requests review. A failed incumbent also requests review. Compare behavior and bundle effects on the target application before changing an existing dependency.

## Finding a measured package

A package can appear in the results without being the current choice. Use the exact name in `measured_names` on each measured row of `choices.json`. This includes the names of the candidates, their direct packages and entries that failed a fixture. A name can match more than one task.

Check the result at the same revision before acting. The index reports coverage only. It never grants approval or changes the current choice. After adding or renaming candidates, run `bun run index:names` and `bun run test`. The latter checks that every measured entry is discoverable.

## Coverage of named alternatives

`instead_of` records policy. A source package is measured only if a candidate imports that exact package and the corresponding result lists its version. A failed implementation is visible but cannot win. For each package-shaped alternative the tests require a comparison or an explicit reason in `unmeasured`. They also reject a stale exception after a package joins a comparison.

The validator fixture uses 24 cases including type coercion, length boundaries, tagged addresses, multilingual names and nested records. It measures those cases only. The runner defines the [worker global alias](https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/self) before timing any function import. Node still disallows code generation from strings. This models one property of a worker and does not emulate its entire runtime.

Class name helpers receive the same Tailwind conflict resolution step when needed. The date cases use only calendar days. Markdown inputs are fixed strings authored here. Dialogs must keep keyboard focus inside while open, expose a readable name, close on Escape and restore focus.

Showdown 2.1.0 stayed outside the benchmark after the dependency audit flagged [link parsing](https://github.com/advisories/GHSA-rmmh-p597-ppvv), [metadata](https://github.com/advisories/GHSA-cr32-g25g-vxjj) and [table headings](https://github.com/advisories/GHSA-22g5-r2x5-97cx). Recheck the release before including it. No comparison score is assigned to it.

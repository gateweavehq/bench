# Who calls this function?

A trial of three ways to answer that for a TypeScript repository: ripgrep for the name, [CodeGraph](https://github.com/colbymchenry/codegraph) (reads the syntax), and `map.mjs`, which puts the references [scip-typescript](https://github.com/sourcegraph/scip-typescript) finds (the compiler's own) into one SQLite file.

A tool is only as good as its worst silence, so an answer is counted three ways: callers **missed** without a word, callers it reported as **unresolved**, and **wrong** ones. Imports are taken out of every answer alike.

1. Write down the callers of a few functions by reading the code, and freeze that list before any tool runs. `sample/truth.json` shows its form.
2. Install the tools in folders of their own, pinned, with install scripts off:
   `bun add --exact --ignore-scripts @sourcegraph/scip-typescript@0.6.2` and `bun add --exact --ignore-scripts @colbymchenry/codegraph@1.6.7`. CodeGraph counts its use unless `CODEGRAPH_TELEMETRY=0` is set.
3. `node code-map/map.mjs build <settings.json> <map.sqlite>`, `codegraph init --yes --local-only <repository>`, then `node code-map/compare.mjs <settings.json> --each`. The heads of both files say what the settings hold.

`node code-map/map.mjs who <map.sqlite> <file>:<line>` answers one question. It names the commit it was built from, and lists apart what may reach the function without proof: a method of the same name on an interface nothing implements, or a file that is named in a string.

`CODE_MAP_MODULES=<folder with scip-typescript> bun run test` also builds the sample's map and checks it.

## What the map does not see

- A route or file that is only reached through a web address in a string. The answer then reads "no use found".
- A call on a value whose type is `any`, or whose types are not installed.
- A call through a property that a function was handed into, such as `dependencies.read()` after `{ read }`.
- A function declared inside another function. For that it says "unknown", which the race still counts as missed.

A call through an interface is listed for every body of that interface, so some of those lines reach another one. Search for the name as well before you change a function that others can call.

CodeGraph answers by calling function and can name only the first line in it. The race counts lines, so a second line in the same function is a miss there, although the function itself was named.

# Bench

Which library, tool and way of building do we choose at Gateweave, and why? This repository holds the answers, the races that led to them, and a job that runs the races again every week with the newest versions.

- **[RULES.md](RULES.md)** is the short version, for people and coding agents. Put it into your `AGENTS.md`.
- **[choices.json](choices.json)** is the same as data.
- **[results/](results)** holds every number.

## What we use

<!-- choices:start -->
### Libraries

| Need | We use | Instead of | Why | Decided by |
|---|---|---|---|---|
| Check data from forms and APIs | **valibot** | zod, yup, joi | The smallest and the quickest to start where making code at run time is forbidden, as on Cloudflare Workers. | [race](results/validators.json) |
| Join Tailwind class names | **clsx + tailwind-merge** | classnames, tailwind-variants | The others run faster by a tenth of a microsecond and cost a visitor more to load. | [race](results/class-names.json) |
| Dates without a clock time | **the platform: UTC days and Intl** | moment, luxon, dayjs, date-fns | Nothing to load, and no time zone can move the day. | [race](results/dates.json) |
| Turn Markdown into HTML | **marked, on the server** | showdown, markdown-it | The smallest of the four. For text by others safety counts before size. | [race](results/markdown.json) |

### Interface

| Need | We use | Instead of | Why | Decided by |
|---|---|---|---|---|
| A dialog | **the browser's own `<dialog>`** | react-modal | All four pass the keyboard and screen reader checks; this one costs nothing to load. | [race](results/dialog.json) |
| Menus, selects, comboboxes, tooltips | **radix-ui, as our apps have it; Base UI in a new app** | hand-made menus, headlessui | shadcn/ui starts new projects with Base UI since July 2026; Radix is still looked after, so nothing has to move. | [source](https://blog.openreplay.com/shadcn-ui-radix-base-ui-switch/) |
| Charts | **an SVG path of our own; visx parts when axes get hard** | recharts | recharts is by far the heaviest and the slowest of the five. | [race](results/charts.json) |
| Motion | **CSS transitions and view transitions** | motion, gsap | Needs no script; a library must first show what CSS cannot do. | not measured yet |
| Icons | **lucide-react** | font icons, react-icons | One set in all our apps. | not measured yet |
| Styling | **Tailwind CSS 4 with colours as CSS variables** | Tailwind 3, styled-components | No script at run time. | not measured yet |

### Architecture

| Need | We use | Instead of | Why | Decided by |
|---|---|---|---|---|
| Web framework | **TanStack Start on Cloudflare Workers** | Create React App | Typed routes, server rendering, and it runs on Workers. | our own use |
| Build a web app | **Vite 8** | webpack, Vite 6 and 7, Rollup | It bundles in Rust now. Bun's own bundler cannot build TanStack Start yet. | [source](https://github.com/TanStack/router/pull/8804) |
| Install packages and run scripts | **Bun 1.5** | npm, yarn | Installs took a half to a twentieth of the time in our repositories. | our own use |
| Types | **TypeScript 7.1** | TypeScript 5 and 6 | The native compiler; our checks run in a fraction of the time. | our own use |
| Find faults in code without running it | **Oxlint, with type-aware rules** | ESLint, Biome's linter | It found all of 14 planted faults, Biome 13: only Oxlint sees a promise nobody waits for. That needs types and costs time: 7.5 s on one of our apps, against 1.1 s for Biome. A race here is on its way. | not measured yet |
| Format code | **Biome, as our apps have it** | Prettier | Oxfmt was twice as fast, but it is still before version 1 and would rewrite many files. We look again at 1.0. | not measured yet |
| Tests | **Vitest 5, with @cloudflare/vitest-plugin for code that runs on Workers** | jest, @cloudflare/vitest-pool-workers | Tests run in the runtime the code runs in. | not measured yet |
| Database access | **drizzle-orm on D1** | prisma | Small, typed, and the SQL stays visible. | not measured yet |
| Sign-in | **better-auth 1.7** | a sign-in of our own | Passkeys and a second factor are part of it. | not measured yet |
| Rules for coding agents | **a short block inside AGENTS.md** | a skill the agent has to open | In Vercel's test 100 % of the tasks passed with the text in AGENTS.md and at most 79 % with a skill, which was often never opened. | [source](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) |
<!-- choices:end -->

## The races

Size counts for half of the score, start and run time for a quarter each. The best value of a measure counts 1, one twice as large about 0.5.

<!-- races:start -->
### Draw a line of 90 days

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **no-library** | 1 | 0.3 kB |  | 14.9 ms | yes |
| visx 4.0.0, 4.0.0 | 0.39 | 13.1 kB |  | 13.1 ms | yes |
| chart.js 4.6.3 | 0.35 | 45.0 kB |  | 14.2 ms | yes |
| uplot 1.6.32 | 0.22 | 20.5 kB |  | 24.4 ms | yes |
| recharts 3.11.3 | 0.06 | 90.3 kB |  | 93.2 ms | yes |

Measured 2026-12-26, 9 rounds, AMD EPYC 7763 64-Core Processor, linux, Node 24.24.0. no-library leads.

### Join Tailwind class names, the last one wins

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **clsx+tailwind-merge** 2.1.1, 3.7.3 | 0.75 | 7.8 kB | 2.0 ms | 0.2 µs | yes |
| cnfast 0.2.0 | 0.75 | 11.8 kB | 3.4 ms | 0 µs | yes |
| tailwind-variants 4.1.0 | 0.35 | 15.4 kB | 6.6 ms | 0.1 µs | yes |

Measured 2026-12-26, 9 rounds, AMD EPYC 7763 64-Core Processor, linux, Node 24.24.0. clsx+tailwind-merge leads.

### Work with a calendar date

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **no-library** | 0.77 | 0.2 kB | 14.8 ms | 1.9 µs | yes |
| dayjs 1.11.23 | 0.45 | 3.1 kB | 1.5 ms | 8 µs | yes |
| date-fns 4.4.0 | 0.33 | 6.0 kB | 1.9 ms | 9.9 µs | yes |
| luxon 3.7.2 | 0.13 | 19.3 kB | 3.9 ms | 38.3 µs | yes |

Measured 2026-12-26, 9 rounds, AMD EPYC 7763 64-Core Processor, linux, Node 24.24.0. no-library leads.

### Open a dialog

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **native** | 1 | 0.2 kB |  | 3.0 ms | yes |
| radix-ui 1.9.1 | 0.12 | 15.8 kB |  | 14.9 ms | yes |
| base-ui 1.10.0 | 0.1 | 22.1 kB |  | 15.5 ms | yes |
| react-aria 1.23.0 | 0.1 | 25.2 kB |  | 13.7 ms | yes |

Measured 2026-12-26, 9 rounds, AMD EPYC 7763 64-Core Processor, linux, Node 24.24.0. native leads.

### Turn Markdown into HTML

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **marked** 18.4.4 | 0.76 | 18.8 kB | 12.8 ms | 43.8 µs | yes |
| markdown-it 15.2.0 | 0.69 | 36.5 kB | 6.6 ms | 30.5 µs | yes |
| micromark 4.0.3 | 0.68 | 23.4 kB | 4.5 ms | 374.1 µs | yes |
| react-markdown 10.1.0 | 0.27 | 41.9 kB | 45.2 ms | 761.5 µs | yes |

Measured 2026-12-26, 9 rounds, AMD EPYC 7763 64-Core Processor, linux, Node 24.24.0. marked leads.

### Check data from a form or an API

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **valibot** 1.6.0 | 0.85 | 1.8 kB | 1.1 ms | 1.2 µs | yes |
| zod-mini 4.6.7 | 0.28 | 6.2 kB | 4.7 ms | 4.2 µs | yes |
| arktype 3.0.11 | 0.27 | 109.4 kB | 26.9 ms | 0.5 µs | yes |
| typebox 1.4.12 | 0.08 | 30.4 kB | 12.7 ms | 10.3 µs | yes |
| zod 4.6.7 | 0.06 | 74.9 kB | 27.5 ms | 3.9 µs | yes |

Measured 2026-12-26, 9 rounds, AMD EPYC 7763 64-Core Processor, linux, Node 24.24.0. valibot leads.
<!-- races:end -->

## CI

The same work in every way, one thing changed at a time. We read the clock of the provider, not our own. A provider is measured only if its terms allow the results to be published. A sponsor can be named here, but cannot buy a place, a word or another run.

<!-- ci:start -->
### Where CI can run

| Provider | A minute, 2 CPUs | A minute, 4 CPUs | Free | Measured here | Note |
|---|---|---|---|---|---|
| [Ubicloud](https://www.ubicloud.com) | [$0.0012](https://www.ubicloud.com/use-cases/github-actions) | $0.0025 | 1,250 minutes a month | not yet | Standard runner; premium costs 0.0020 and 0.0040 |
| [Namespace](https://namespace.so) | [$0.0030](https://namespace.so/pricing) | $0.0060 | 30 days to try; a programme for open source | not yet | Without prepaying; prepaid 0.002 and 0.004 |
| [Blacksmith](https://blacksmith.sh) | [$0.0040](https://blacksmith.sh/pricing) | not stated | 3,000 minutes a month; a programme for open source | not yet | The page states one Ubuntu x64 price without the size |
| [WarpBuild](https://www.warpbuild.com) | [$0.0040](https://www.warpbuild.com/products/ci/runners) | $0.0080 | A free amount, not stated | not yet |  |
| [Depot](https://depot.dev) | [$0.0060](https://depot.dev/pricing) | not stated | None; 20 dollars a month include 2,000 minutes | not yet |  |
| [GitHub Actions](https://github.com/features/actions) | [$0.0060](https://docs.github.com/en/billing/reference/actions-runner-pricing) | $0.0120 | Free for public repositories | yes |  |
| [Semaphore](https://semaphore.io) | [$0.0075](https://semaphore.io/pricing) | $0.0150 | 15 dollars of credit a month | not yet |  |
| [Buildkite](https://buildkite.com) | [$0.0080](https://buildkite.com/pricing/) | $0.0160 | 2,000 vCPU minutes a month | not yet |  |
| [CircleCI](https://circleci.com) | [not stated](https://circleci.com/pricing/price-list/) | not stated | 30,000 credits a month; up to 400,000 for open source | not yet | Sells credits: 10 a minute for 2 CPUs in Docker, 20 for 4 |
| [RunsOn](https://runs-on.com) | [not stated](https://runs-on.com/pricing/) | not stated | Free licence for non-commercial use | not yet | Runs in your own AWS account: 350 dollars a year and about 0.0010 and 0.0017 a minute to AWS |

Prices for Linux on x64, read on the providers' own pages on 2026-12-26. The cheapest comes first; a low price for a slow machine can still cost more. No link here earns us anything.
<!-- ci:end -->

### Packages to be careful with

<!-- care:start -->
No candidate is deprecated or has a known fault in the version we race.
<!-- care:end -->

## How a race is fair

1. **Right before fast.** Every candidate must give the same answers to the same inputs. One wrong answer and it scores 0.
2. **As it runs for us.** Code for servers runs with the rule of Cloudflare Workers that no code may be made from text. Interface parts run in Chrome, in Firefox, in the engine of Safari and on a slowed-down processor like that of a cheap phone. A dialog must pass the checks for the keyboard and for screen readers in all of them. The time that counts for the score is that of Chrome.
3. **In turns.** The candidates run one after the other, round after round, in changing order, each time in a fresh process. A busy machine then slows all of them, not one.
4. **A lead must be larger than the noise.** Times closer together than their own spread count as equal, and we look at a move only when a candidate is ahead by 0.15 or more.

A race does not decide alone. When another candidate is clearly ahead, the weekly job opens an issue. Moving costs work, and some things have no number.

**What it cannot tell you:** speeds are those of one machine and are only good for comparing within a table. Small tasks are not whole applications.

## Run it

```sh
bun install --frozen-lockfile
bun run race            # all races, or: bun run race validators
bun run readme          # writes the tables and RULES.md
bun run test
```

It needs Node 24, Bun 1.5 and Chrome.

## Add a candidate or a race

Add a file to `races/<race>/` that exports `run(input)`, or a React component for `dialog` and `charts`. A new race needs a `race.mjs` with its cases. If your candidate is used in an unfair way, please open a pull request: we want the best version of each.

## Licence

MIT

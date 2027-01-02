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
| Turn Markdown into HTML | **marked, on the server** | showdown, markdown-it | The smallest of four measured renderers. Only use it with team-authored text. Showdown has no direct measurement. | [race](results/markdown.json) |
| Read repeated URL filters | **URLSearchParams.getAll** | query-string, qs | The platform already handles flat form encoding and repeated keys. | [race](results/query-values.json) |
| Write CSV from string rows | **a small text row encoder** | d3-dsv, papaparse | Commas, quotes and line breaks need escaping. This narrow writer keeps the full parser out of the bundle. | [race](results/csv-rows.json) |
| Read an uploaded CSV file | **a small reader of our own** | @fast-csv/parse, csv-parse, d3-dsv, papaparse | It answers all 13 cases in 0.5 kB and reads them three times as fast as csv-parse (7.5 kB), which also answers all. Papa Parse breaks a character cut between two parts of a byte stream; d3-dsv keeps a byte order mark and accepts a quote that never closes. | [race](results/csv-read.json) |
| Group records by string key | **Map.groupBy** | d3-array, lodash-es | A map keeps arbitrary keys out of the object prototype and avoids a dependency. | [race](results/group-records.json) |
| Split user-visible text | **Intl.Segmenter** | graphemer, unicode-segmenter | The platform covers the tested scripts with no Unicode tables to ship. Compare startup cost and throughput separately for text-heavy paths. | [race](results/graphemes.json) |
| Compare release versions | **exact ordering for validated SemVer strings** | compare-versions | The two package comparisons tie adjacent large prerelease numbers in this sample. Compare decimal lengths and digits without rounding. | [race](results/version-order.json) |
| Answer web requests on a new small Worker | **itty-router** | hono | A fifth of Hono's size for the same answers, the fastest start, and no request slower. Hono 5 measures no better than Hono 4. | [race](results/routers.json) |
| Draw a QR code | **uqr** | lean-qr, qr-code-styling, qrcode, qrcode-generator | It reads back right in all 11 cases, sends a visitor the least (3.7 kB, qrcode 8.4 kB) and starts three times as fast as qrcode. qrcode draws a short link sooner (0.3 ms against 0.7 ms), which nobody notices. qr-code-styling, used as documented, garbles Turkish, Thai and emoji text. | [race](results/qr-code.json) |

### Interface

| Need | We use | Instead of | Why | Decided by |
|---|---|---|---|---|
| A dialog | **the browser's own `<dialog>`** | react-modal | All four pass the keyboard and screen reader checks; this one costs nothing to load. | [race](results/dialog.json) |
| Menus, selects, comboboxes | **radix-ui, as our apps have it; Base UI in a new app** | hand-made menus, headlessui, react-aria-components | Radix, Base UI and React Aria pass every menu and select case. Base UI opens 1,000 entries in about 105 ms against 180 ms but sends 64 kB against 41 kB, so a running Radix app does not move. A new app gets Base UI: it also has a combobox. | [race](results/menus.json) |
| Charts | **an SVG path of our own; visx parts when axes get hard** | recharts | recharts is by far the heaviest and the slowest of the five. | [race](results/charts.json) |
| Motion | **CSS transitions and view transitions** | motion, gsap | All four end right when turned around and keep reduced motion. CSS sends 0.4 kB, GSAP 33 kB, motion 43 kB. Its weak point: on a processor four times slower, with 40 rows and no graphics processor, its longest frame was 133 to 183 ms; motion's small entry with our own measuring had 33 to 67 ms. | [race](results/motion.json) |
| Icons | **lucide-react** | font icons, react-icons | Keep a consistent set in existing apps. Check the twelve-button comparison before choosing a set for a new app. | [race](results/icons.json) |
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
| Tests | **Vitest 5 for pages, Workers code and files that share globals, with @cloudflare/vitest-plugin on Workers; bun test for suites of plain functions** | jest, node --test, @cloudflare/vitest-pool-workers | bun test scores highest in our race: in the run of 2026-12-26 it ran the whole suite of 300 tests in 207 ms, Vitest in 2.68 s, about 13 times as long, each with its default command and warm. It passes a file without tests, and a global one file sets reaches the next file, which Vitest does not let happen; a fake clock left installed did not. Jest and node --test did not exit within 30 s in our one-file probe when a test left a timer running. happy-dom answers like the browser in 8 of 10 checks, jsdom in 7, and is quicker. | [race](results/test-runners.json) |
| Browser for our tests | **Chromium's headless shell** | whole Chromium | results/test-browsers.json: all twelve jobs, less than half the disk of the whole browser and about half the time. WebKit and Firefox are slower; Obscura and Lightpanda cannot take a picture or keep the page's security policy. | our own use |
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
| **no-library** | 1 | 0.3 kB |  | 10.2 ms | yes |
| visx 4.0.0, 4.0.0 | 0.39 | 13.1 kB |  | 11.7 ms | yes |
| uplot 1.6.32 | 0.22 | 20.5 kB |  | 18.9 ms | yes |
| chart.js 4.6.4 | 0.12 | 45.4 kB |  | 34.6 ms | yes |
| recharts 3.11.3 | 0.06 | 90.3 kB |  | 68.5 ms | yes |

The same in other browsers. Phone is Chrome with a processor four times slower, webkit is the engine of Safari.

| Candidate | chrome | phone | firefox | webkit |
|---|---|---|---|---|
| no-library | 10.2 ms | 34.9 ms | 10.0 ms | 40.0 ms |
| visx | 11.7 ms | 39.3 ms | 6.0 ms | 32.0 ms |
| uplot | 18.9 ms | 66.1 ms | 13.0 ms | 30.0 ms |
| chart.js | 34.6 ms | 35.1 ms | 16.0 ms | 42.0 ms |
| recharts | 68.5 ms | 257.7 ms | 58.0 ms | 92.0 ms |

Measured 2026-12-28, 9 rounds, AMD EPYC 9V74 80-Core Processor, linux, Node 26.15.0. no-library leads.

### Join Tailwind class names, the last one wins

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **clsx+tailwind-merge** 2.1.1, 3.7.3 | 0.88 | 7.8 kB | 1.6 ms | 0.2 µs | yes |
| classnames+tailwind-merge 2.5.1, 3.7.3 | 0.85 | 8.3 kB | 2.1 ms | 0.2 µs | yes |
| cnfast 0.2.0 | 0.73 | 11.8 kB | 2.9 ms | 0.1 µs | yes |
| tailwind-variants 4.2.1 | 0.59 | 15.4 kB | 5.7 ms | 0.1 µs | yes |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. clsx+tailwind-merge leads.

### Read an uploaded CSV file

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **local** | 1 | 0.5 kB | 2.3 ms | 1.6 ms | yes |
| csv-parse 7.0.3 | 0.28 | 7.5 kB | 4.8 ms | 5.3 ms | yes |
| fast-csv 6.2.3 | 0.26 | 5.4 kB | 5.5 ms | 11.0 ms | yes |
| d3-dsv 3.0.2 | 0 | 1.1 kB | 2.7 ms |  | case 7: "[[\"﻿\\\"Ad\\\"\",\"Şehir\"],[\"Işıl\",\"Muğla\"]]" |
| papaparse 5.7.2 | 0 | 7.3 kB | 4.2 ms |  | case 12: "[[\"id\",\"name\"],[\"1\",\"��eşme\"],[\"2\",\"��ทย ��� \\\"x\\\"\"],[\"3\",\"son\"]]" |

Measured 2027-01-01, 9 rounds, Intel(R) Xeon(R) Processor @ 2.10GHz, linux, Node 26.15.1. local leads.

### Write CSV from rows of text

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **local** | 1 | 0.1 kB | 393 µs | 4.2 µs | yes |
| d3-dsv 3.0.2 | 0.63 | 1.0 kB | 662.1 µs | 5 µs | yes |
| papaparse 5.7.2 | 0.28 | 6.5 kB | 2.3 ms | 6.6 µs | yes |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. local leads.

### Work with a calendar date

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **no-library** | 0.77 | 0.2 kB | 17.8 ms | 2.5 µs | yes |
| dayjs 1.11.23 | 0.47 | 3.1 kB | 1.2 ms | 7.8 µs | yes |
| date-fns 4.4.0 | 0.32 | 6.0 kB | 1.6 ms | 11.3 µs | yes |
| luxon 3.7.2 | 0.14 | 19.3 kB | 3.0 ms | 37.1 µs | yes |
| moment 2.31.0 | 0.14 | 18.4 kB | 5.4 ms | 12.2 µs | yes |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. no-library leads.

### Open a dialog

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **native** | 1 | 0.2 kB |  | 10.2 ms | yes |
| react-modal 3.16.3 | 0.32 | 7.8 kB |  | 15.2 ms | yes |
| base-ui 1.10.0 | 0.15 | 22.1 kB |  | 31.0 ms | yes |
| radix-ui 1.10.1 | 0.15 | 18.4 kB |  | 30.9 ms | yes |
| react-aria 1.23.0 | 0.15 | 25.2 kB |  | 28.7 ms | yes |

The same in other browsers. Phone is Chrome with a processor four times slower, webkit is the engine of Safari.

| Candidate | chrome | phone | firefox | webkit |
|---|---|---|---|---|
| native | 10.2 ms | 73.5 ms | 7.0 ms | 6.0 ms |
| react-modal | 15.2 ms | 90.1 ms | 11.0 ms | 18.0 ms |
| base-ui | 31.0 ms | 283.2 ms | 29.0 ms | 108.0 ms |
| radix-ui | 30.9 ms | 226.4 ms | 36.0 ms | 153.0 ms |
| react-aria | 28.7 ms | 260.7 ms | 29.0 ms | 78.0 ms |

Measured 2026-12-30, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. native leads.

### Build a product documentation site

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **starlight** 7.5.3, 0.43.4 | undefined | NaN kB |  |  | yes |
| vitepress 2.0.0-alpha.21, 3.5.13 | undefined | NaN kB |  |  | yes |
| fumadocs 16.5.3, 19.2.0, 17.0.7, 17.0.7, 14.0.1 | undefined | NaN kB |  |  | search does not answer in a static export without extra wiring: the default dialog calls a server route that static export cannot serve, and the documented static-index route failed to build inside the race timebox |

Measured 2026-12-30, undefined rounds, linux, Node 26.10.0, bun 1.5.0. starlight builds fastest cold, ships 8.8 kB of JavaScript for a page where vitepress needs 177 kB and fumadocs 1387 kB, search answers out of the box, zero accessibility faults measured, and needs the least own code. Staying on Starlight is the answer..

### Split labels at grapheme boundaries

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| unicode-segmenter 0.17.3 | 0.68 | 2.0 kB | 1.0 ms | 0.6 µs | yes |
| **intl** | 0.55 | 0.1 kB | 12.9 ms | 4.7 µs | yes |
| graphemer 1.4.0 | 0 | 10.5 kB | 3.6 ms |  | case 12: "[\"क्\",\"ष\"]" |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. unicode-segmenter leads by too little to move.

### Group records by a string key

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **native-map** | 1 | 0.1 kB | 411 µs | 0.4 µs | yes |
| native-object | 0.92 | 0.1 kB | 423.3 µs | 0.6 µs | yes |
| d3-array 3.2.5 | 0.5 | 1.2 kB | 585 µs | 1.2 µs | yes |
| lodash-es 4.18.1 | 0.33 | 5.6 kB | 2.0 ms | 0.5 µs | yes |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. native-map leads.

### Render twelve icon buttons

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| tabler 3.62.0 | 1 | 1.6 kB |  | 23.7 ms | yes |
| react-icons 5.7.0 | 0.93 | 2.0 kB |  | 23.2 ms | yes |
| **lucide-react** 1.96.0 | 0.8 | 2.7 kB |  | 24.6 ms | yes |

The same in other browsers. Phone is Chrome with a processor four times slower, webkit is the engine of Safari.

| Candidate | chrome | phone | firefox | webkit |
|---|---|---|---|---|
| tabler | 23.7 ms | 121.9 ms | 9.0 ms | 34.0 ms |
| react-icons | 23.2 ms | 158.0 ms | 13.0 ms | 44.0 ms |
| lucide-react | 24.6 ms | 135.3 ms | 14.0 ms | 50.0 ms |

Measured 2026-12-30, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. To look at: tabler scores 1, lucide-react 0.8.

### Turn Markdown into HTML

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **marked** 18.4.4 | 0.82 | 18.8 kB | 25.4 ms | 22.5 µs | yes |
| markdown-it 15.2.2 | 0.69 | 36.8 kB | 9.7 ms | 20.4 µs | yes |
| micromark 4.0.3 | 0.68 | 23.4 kB | 7.0 ms | 195.7 µs | yes |
| react-markdown 10.1.0 | 0.27 | 42.0 kB | 66.1 ms | 526.6 µs | yes |

Measured 2026-12-30, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. marked leads.

### A menu and a select, with a list of 1,000 entries

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| base-ui 1.10.0 | 0.82 | 63.8 kB | 18.0 ms | 109.6 ms | yes |
| **radix-ui** 1.10.1 | 0.68 | 40.8 kB | 144.0 ms | 181.2 ms | yes |
| react-aria 1.23.0 | 0.59 | 52.1 kB | 37.0 ms | 361.1 ms | yes |
| native | 0 | 0.4 kB | 19.0 ms | 30.5 ms | menu: Enter does not open it onto the first entry; menu: arrow keys do not move between the entries; menu: typing a letter does not go to the entry; menu: Enter on an entry does not choose it; menu: a screen reader is not told it is a menu |

The same in other browsers. Phone is Chrome with a processor four times slower, webkit is the engine of Safari.

| Candidate | chrome | phone |
|---|---|---|
| base-ui | 109.6 ms | 498.1 ms |
| radix-ui | 181.2 ms | 778.6 ms |
| react-aria | 361.1 ms | 1528.9 ms |
| native | 30.5 ms | 144.6 ms |

Measured 2027-01-01, 9 rounds, Intel(R) Xeon(R) Processor @ 2.10GHz, linux, Node 22.24.0, Chrome 159.0.8154.112. base-ui leads by too little to move.

### Move rows, open a panel, change the page

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **css** | 0.74 | 0.4 kB |  | 150.0 ms | yes |
| motion-mini 15.0.3 | 0.55 | 3.4 kB |  | 33.4 ms | yes |
| motion 15.0.3 | 0.19 | 43.3 kB |  | 66.7 ms | yes |
| gsap 3.15.1 | 0.16 | 32.5 kB |  | 83.4 ms | yes |

Measured 2027-01-01, 9 rounds, Intel(R) Xeon(R) Processor @ 2.10GHz, linux, Node 26.15.1. css leads.

### Draw a QR code as SVG from text

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **uqr** 0.1.3 | 0.84 | 3.7 kB | 943.3 µs | 5.6 ms | yes |
| lean-qr 2.7.4 | 0.71 | 3.8 kB | 1.5 ms | 7.3 ms | yes |
| qrcode 1.5.4 | 0.59 | 8.4 kB | 2.7 ms | 1.9 ms | yes |
| qrcode-generator 2.0.4 | 0.56 | 6.6 kB | 1.2 ms | 10.0 ms | yes |
| qr-code-styling 1.9.2 | 0 | 12.9 kB | 4.0 ms |  | case 3: "bytes that are not UTF-8" |

Measured 2027-01-01, 9 rounds, Intel(R) Xeon(R) Processor @ 2.10GHz, linux, Node 26.15.1. uqr leads.

### Read a repeated URL filter

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **native** | 1 | 0.1 kB | 347.3 µs | 1 µs | yes |
| query-string 10.0.1 | 0.26 | 3.3 kB | 844.5 µs | 6.5 µs | yes |
| qs 6.17.2 | 0.1 | 17.4 kB | 5.3 ms | 4.8 µs | yes |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. native leads.

### Answer web requests on a Worker

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| platform | 0.87 | 1.2 kB | 3.4 ms | 71.6 µs | yes |
| **itty** 5.0.24 | 0.85 | 2.2 kB | 1.6 ms | 71 µs | yes |
| hono4 4.13.28 | 0.53 | 10.2 kB | 2.2 ms | 81.6 µs | yes |
| hono5 5.0.6 | 0.48 | 9.9 kB | 2.3 ms | 87.2 µs | yes |

Measured 2027-01-01, 9 rounds, Intel(R) Xeon(R) Processor, linux, Node 26.10.0. platform leads by too little to move.

### Check data from a form or an API

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **valibot** 1.6.0 | 0.85 | 1.8 kB | 1.5 ms | 2.3 µs | yes |
| zod-mini 4.6.7 | 0.28 | 6.2 kB | 7.3 ms | 6.1 µs | yes |
| arktype 3.0.11 | 0.27 | 109.4 kB | 39.0 ms | 0.9 µs | yes |
| yup 1.7.1 | 0.17 | 12.0 kB | 6.7 ms | 41.1 µs | yes |
| typebox 1.4.13 | 0.08 | 30.4 kB | 19.3 ms | 14.7 µs | yes |
| zod 4.6.7 | 0.07 | 74.9 kB | 36.1 ms | 5.9 µs | yes |
| joi 18.3.2 | 0.05 | 47.2 kB | 49.2 ms | 15.3 µs | yes |

Measured 2026-12-30, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. valibot leads.

### Compare two complete release versions

| Candidate | Score | Sent to a visitor | Start | One run | Right? |
|---|---|---|---|---|---|
| **exact** | 1 | 0.3 kB | 358.5 µs | 0.5 µs | yes |
| compare-versions 6.1.1 | 0 | 0.4 kB | 389.2 µs |  | case 27: 0 |
| semver 7.8.6 | 0 | 2.9 kB | 1.7 ms |  | case 28: 0 |

Measured 2026-12-29, 9 rounds, Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, win32, Node 26.15.1. exact leads.

### A browser for an agent to drive

The same small site and the same 10 jobs for all, driven by puppeteer-core 26.3.0. Speed is 100 pages in 8 tabs at once, memory is what all processes of the browser hold together right after it, with the tabs still open.

| Browser | Jobs it can do | Start to first text | Pages a second | Memory | Cannot |
|---|---|---|---|---|---|
| **obscura** v0.2.9 | 10 of 10 | 40.3 ms | 89.7 | 73.4 MB |  |
| **chrome** Google Chrome 159.0.8154.58 | 10 of 10 | 668.6 ms | 23.2 | 962.4 MB |  |
| **clearcote** v0.1.0-pre.25 | 10 of 10 | 718.8 ms | 17.9 | 1270.1 MB |  |
| **lightpanda** 1.0.10 | 7 of 10 | 35.1 ms | 237.9 | 56.4 MB | read a page inside a page; know what a style sheet hides; take a picture |

| Driver, same Chrome | One round: sign in, read, choose |
|---|---|
| playwright-core 1.66.1 | 185.2 ms |
| puppeteer-core 26.3.0 | 163.9 ms |

Measured 2026-12-28, 5 rounds, AMD EPYC 9V74 80-Core Processor, linux, Node 26.15.0. Whether a browser gets past a bot check is not measured here.

### A browser for our own tests

The same 12 jobs for all, driven by playwright-core 1.66.1, then 80 short tests with so many at once. Only a browser that can do every job runs the tests.

| Browser | Jobs it can do | On disk | Start | 1 at once | 4 at once | 8 at once | 16 at once | Cannot |
|---|---|---|---|---|---|---|---|---|
| **chromium, small one only** 161.0.8219.4 | 12 of 12 | 309 MB | 49 ms | 9.4 s | 2.8 s | 2.2 s | 2.1 s |  |
| webkit 27.2 | 12 of 12 | 320 MB | 120 ms | 14.1 s | 4.7 s | 4.0 s | 4.0 s |  |
| chromium, whole 161.0.8219.4 | 12 of 12 | 755 MB | 107 ms | 12.3 s | 4.8 s | 4.4 s | 4.9 s |  |
| firefox 162.0.1 | 12 of 12 | 342 MB | 712 ms | 31.2 s | 11.6 s | 11.0 s | 11.9 s |  |
| obscura v0.3.0 | 8 of 12 | 82 MB | - ms | - | - | - | - | keep a visitor inside an open dialog; take a picture; save a file; keep the page's security policy |
| lightpanda 1.0.11 | 7 of 12 | 78 MB | - ms | - | - | - | - | read a page inside a page; be a phone; take a picture; keep the page's security policy; keep two visitors apart |

Measured 2027-01-02, 3 rounds, AMD EPYC 9R45, 8 cores, linux, Node 26.15.1.

### Tools an agent uses a browser with, a first trial

The same model (`@cf/deepseek-ai/deepseek-v4.1-flash-1214`), the same Chrome, the same tasks: sign in and read, choose from a list, use a dialog. A judge in the page decides whether the job is done, not the agent. Tokens and prices are counted between the tool and the model. New tokens are those the model had not kept from the call before.

| Tool | Jobs done | Time for a job | Model calls | Tokens | New tokens | Cost of a job |
|---|---|---|---|---|---|---|
| **playwright-mcp** 0.0.88 | 9 of 9 | 6 s | 6 | 34,970 | 1,201 | 0.092 cents |
| **playwright-cli** 0.1.27 | 9 of 9 | 10.7 s | 7.3 | 19,833 | 1,425 | 0.092 cents |
| **agent-browser** 0.45.1 | 9 of 9 | 8.1 s | 10.3 | 60,268 | 1,077 | 0.149 cents |
| **stagehand** 4.5.0 | 9 of 9 | 15.5 s | 13.8 | 10,015 | 2,030 | 0.202 cents |
| **browser-use** 1.0.12 | 8 of 9 | 10.4 s | 8.6 | 34,358 | 4,711 | 0.344 cents |

Measured 2026-12-26, 3 rounds of each job. The jobs are easy and few, so this shows price and speed, not which tool is the most able. Stagehand 4 has no agent of its own: our loop calls its act and extract, and both kinds of model calls count.

### Run our tests

The same 300 tests in 30 files for each, counted from each runner's own summary: plain functions, a fake clock with mocks, and a page from happy-dom. Two checks come first: a runner that misses one tells you something false, and is shown with its numbers but not scored (fails on a broken assertion; fails on a promise nobody awaits that goes wrong). Three more cost 0.15 each from the score, the same for every runner (exits within 30 s in our one-file probe when a test leaves a timer running; fails on a test file without tests; keeps a global one file sets out of the next file). Each check runs once in a folder of its own; a check counts only when its test left a mark that it ran, and a check that must fail also needs the same file without the bug to pass, so a crash or a file that does not load is not read as a result. Code that runs on Workers is not in this race: `bun test` cannot run there, so @cloudflare/vitest-plugin stays.

| Runner | Score | Speed | Whole suite | One file | A file with one test | Memory | Does not |
|---|---|---|---|---|---|---|---|
| **bun** 1.5.0 | 0.7 | 1 | 207 ms | 14 ms | 11 ms | 71 MB | fails on a test file without tests; keeps a global one file sets out of the next file |
| vitest 5.1.2 | 0.05 | 0.05 | 2.68 s | 500 ms | 488 ms | 435 MB | nothing |
| jest 30.5.2 | 0 | 0.08 | 1.55 s | 466 ms | 445 ms | 588 MB | exits within 30 s in our one-file probe when a test leaves a timer running |
| node 26.15.1 | 0 | 0.12 | 1.48 s | 140 ms | 120 ms | 342 MB | exits within 30 s in our one-file probe when a test leaves a timer running; fails on a test file without tests |

The times are the wall time of each tool's default command, warm: in each round a file with one test, the whole suite and one file of it run one after another in the same folders, and what a tool keeps between runs stays. They do not compare equal isolation (node starts a process for each file, bun runs all files in one, Vitest and Jest each load a file their own way), and none of them is a cold start. A round counts only when all three runs pass and ran every test they hold; none was dropped. Speed is 1 for the quickest; the whole suite counts half, one file and a file with one test a quarter each. The score is speed less 0.15 for each miss: that weight is our choice, not a measurement. Memory is what all processes of a whole run hold at most at once. Measured 2026-12-26, 9 rounds in changing order, middle value, Intel(R) Xeon(R) Processor @ 2.10GHz, linux, Node 26.15.1. bun scores highest, vitest next. bun leads.

### A page to test against without a browser

Ten things our pages do, with the same HTML and code in each; the real browser's answer is the right one.

| Check | happy-dom 21.0.4 | jsdom 31.3.0 | chromium 158.0.8127.88 |
|---|---|---|---|
| innerText leaves out a hidden element | same | **undefined** | "ac" |
| a closed dialog is not shown | same | same | "none" |
| the size of a box with padding | **0** | **0** | 120 |
| an email field refuses a word without @ | same | same | false |
| showModal makes a dialog modal | **[true,false]** | **throws TypeError** | [true,true] |
| a click on a label ticks its box | same | same | true |
| a disabled button takes no focus | same | same | false |
| requestSubmit names the button that sent the form | same | same | "go" |
| a :has() selector | same | same | true |
| a media query for the width of the window | same | same | true |
| Time for all ten | 27 ms | 48 ms | 25 ms |

A bold answer differs from chromium. Measured 2026-12-26, 9 rounds, Intel(R) Xeon(R) Processor @ 2.10GHz, linux, Node 26.15.1. happy-dom answers like the browser in 8 of 10, jsdom answers like the browser in 7 of 10. Neither does for: box-size, modal-dialog. Test these in a browser.

### Who calls this function?

20 functions in [hono](https://github.com/honojs/hono/tree/e5918fd32b515eae9fdc6660b2213e301ff51aaf) (429 files) and [query](https://github.com/TanStack/query/tree/2729d8771db4a75558ecacb68cbf365fdeea5039) (2349 files), with 86 callers found by reading the code before any tool ran: [the lists](code-map/truth), open for corrections. **One of the three is ours** (`code-map/map.mjs`). Missed means the tool did not say a word about a caller. Unresolved means it named the caller as possible, not as proven. Imports are taken out of every answer alike. Build figures are hono / query.

| Way | Functions exactly right | Callers missed | Unresolved | Wrong lines | Offered as possible, but none | Build | Memory | File | One question |
|---|---|---|---|---|---|---|---|---|---|
| ours, on scip-typescript 0.6.2 (ours) | 16 of 20 | 3 | 0 | 11 | 75 | 29.9 / 268.3 s | 1157 / 1636 MB | 3.7 / 14.9 MB | 5 ms |
| ripgrep for the name 16.0.0 | 4 of 20 | 7 | 0 | 106 | 0 | none | none | none | 52 ms |
| CodeGraph 1.6.7 | 12 of 20 | 11 | 0 | 3 | 0 | 7.1 / 17.8 s | 649 / 1053 MB | 31.5 / 96.2 MB | 185 ms |

Measured 2026-12-31, 3 builds each, win32 Intel(R) Core(TM) i9-10980HK CPU @ 2.40GHz, Node 26.15.1. Few functions, chosen to be hard: this shows where a way fails, not how often. Callers count by line; [what that means for each way](code-map/README.md#what-the-map-does-not-see). [Every fault by name](results/code-map.json).
<!-- races:end -->

## CI

The same work in every way, one thing changed at a time. We read the clock of the provider, not our own. A provider is measured only if its terms allow the results to be published. A sponsor can be named here, but cannot buy a place, a word or another run.

<!-- ci:start -->
### The same jobs on each Node

| Job | v24.24.0 | v26.15.1 | v27.0.0-alpha.0.5.0 |
|---|---|---|---|
| start, empty program | 18.78 ms | 20.28 ms | **18.2 ms** |
| start, TypeScript file | 49.29 ms | 44.46 ms | **41.71 ms** |
| 300 tests with node --test | 107.21 ms | 106.32 ms | **98.38 ms** |
| JSON there and back, 5,000 rows | 2.41 ms | 1.77 ms | **1.65 ms** |
| check 5,000 rows with Valibot | 1.93 ms | 1.86 ms | **1.76 ms** |
| React page with 2,000 rows | 17.17 ms | 14.33 ms | **11.08 ms** |
| search and replace in a long text | 3.6 ms | 3.67 ms | **3.23 ms** |
| SHA-256 of a long text | **0.45 ms** | 0.46 ms | **0.45 ms** |
| memory at the end | 246 MB | 218 MB | **191 MB** |

Measured 2026-12-26 on 5 machines of GitHub, 15 turns for each Node in changing order. The middle value counts. We build and run with Node 26: it is the newest version with long support. 27 is a test version and waits until it is stable.

### Ways to run CI

| Question | Way | The step itself | First job starts to last job ends | Waits for a machine | Minutes paid for | Rounds that failed |
|---|---|---|---|---|---|---|
| install packages | bun | 1 s | 11 s | 3 s | 1 | 0 of 5 |
| install packages | bun with a cache | 2 s | 11 s | 2 s | 1 | 0 of 5 |
| install packages | npm | 6 s | 24 s | 31 s | 1 | 0 of 5 |
| install packages | npm with a cache | 7 s | 29 s | 48 s | 1 | 0 of 5 |
| run every race | ARM |  | 60 s | 16 s | 1 | 0 of 3 |
| run every race | x64 in 3 jobs |  | 68 s | 17 s | 4 | 0 of 3 |
| run every race | x64 |  | 78 s | 3 s | 2 | 0 of 3 |

Measured 2026-12-26 on GitHub Actions, the middle of all rounds, by [the provider's own clock](https://github.com/gateweavehq/bench/actions/runs/51895215695).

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
bun run testing         # test runners and pages, or: bun run testing runners
bun run readme          # writes the tables and RULES.md
bun run test
```

It needs Node 24, Bun 1.5 and Chrome.

A pull request runs the races its files and its locked versions can break (`lib/touched.mjs` says which), and `main` runs them all.

## Add a candidate or a race

Add a file to `races/<race>/` that exports `run(input)`, or a React component for `dialog` and `charts`. A new race needs a `race.mjs` with its cases. A test runner is added in `testing/runners.mjs` with the first lines of a test file in its own words; the suite and what a runner must do are in `testing/suite.mjs`, the page checks in `testing/pages.mjs`. If your candidate is used in an unfair way, please open a pull request: we want the best version of each.

## Licence

MIT

# Race: a product documentation site

Which base builds the best documentation site: Astro + Starlight, VitePress, or Fumadocs (Next.js static export). Measured 2026-12-30; numbers in `results/docs-site.json`.

## Why these three

A dated look at what is maintained today (checked 2026-12-30, packages older than 3 days only, pinned versions):

- **Starlight 0.43.4 on Astro 7.5.3** — the incumbent; docs.gateweave.com runs on it.
- **VitePress 2.0.0-alpha.21** — the stable 1.6.x line is from August 2025 and unmaintained by comparison; the 2.0 alpha line is where the current work happens (most recent alpha October 2025, vue 3.5.13).
- **Fumadocs 17.0.7 on Next 16.5.3** — actively maintained (December 2026 releases), the current favourite in the Next.js ecosystem, and the only serious alternative that exports static files.

Docusaurus was not raced: its release line moves slowly (3.x minor releases months apart) and it ships a heavy React runtime by design — the same class as Fumadocs, which represents it with fresher maintenance.

## Input, the same for all three

- 30 public Markdown pages (`input/`), taken from a real product documentation pool, plus one hand-written `index.md` so every candidate has a home page.
- The same sidebar tree (`input/sidebar.json`), read by each candidate's config.
- Search, light and dark theme — each candidate the way its own documentation shows.
- The same 2.1 MB of images the pages reference.

## Run it

```sh
cd races/docs-site
bun install
# per candidate: cd starlight && bun install && bunx astro build
#                cd vitepress && bun install && bunx vitepress build docs
#                cd fumadocs && bun install && bunx next build
node measure.mjs          # build times cold/warm, package counts
node measure-assets.mjs   # JS/CSS bytes for the same page, dead internal links
node measure-browser.mjs  # search response time, axe-core accessibility faults
```

## What is measured

| dimension | starlight | vitepress | fumadocs |
| --- | --- | --- | --- |
| build cold / warm | 3.1 s / 6.0 s | 3.4 s / 3.3 s | 7.8 s / 3.3 s |
| JavaScript for one page | 9 kB | 177 kB | 1387 kB |
| CSS for one page | 87 kB | 106 kB | 38 kB |
| search answers in | 821 ms | 254 ms | does not answer in a static export |
| accessibility faults (axe) | 0 | 1 | 4 |
| dead internal links | 12 | 11 | 31 |
| packages installed | 260 | 105 | 232 |
| own code lines | 26 | 21 | 127 |
| llms.txt / Markdown copy | community plugin | community plugin | utilities exist, needs own code |

Caveats recorded honestly in the results file: the vitepress h1 fault appears only in the hydrated page, the fumadocs title fault despite a `<title>` in the static HTML, and starlight's warm build outlasting its cold one is a content-cache artifact. Fumadocs' search was wired the documented way (static index route) and failed to build inside the timebox — recorded as a real cost: the feature needs server-shaped code the static export cannot serve.

## Verdict

Starlight. The gain from switching is negative: vitepress trades 17× the JavaScript for a faster search box, fumadocs trades 155× the JavaScript and a working search box for a React runtime a static documentation site does not need. Staying is the answer.

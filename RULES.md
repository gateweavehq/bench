# How we build

Written by gateweavehq/bench from what was measured. Do not edit it here: change `choices.json` there.

## Use

- **Check data from forms and APIs:** valibot, not zod, yup, joi. Import as `import * as v from "valibot"`. Our own code does not import Zod, in the browser or on a server. It may stay only inside a package we use, or where such a package accepts nothing else; then a comment names that package. Two traps: `v.object` also takes a list, and `minLength`/`maxLength` count an emoji twice, so refuse lists and count characters with one shared helper. Before you replace a schema, record what the old one answers and compare.
- **Join Tailwind class names:** clsx + tailwind-merge, not classnames, tailwind-variants. One `cn()` helper per app.
- **Dates without a clock time:** the platform: UTC days and Intl, not moment, luxon, dayjs, date-fns. A calendar date is a `YYYY-MM-DD` string. Count days in UTC, write them with `Intl.DateTimeFormat` and `timeZone: "UTC"`. Temporal once every browser we support has it.
- **Turn Markdown into HTML:** marked, on the server, not showdown, markdown-it. marked lets HTML through: use it only for text we wrote ourselves. Text by anybody else goes through react-markdown, which does not.
- **Read repeated URL filters:** URLSearchParams.getAll, not query-string, qs. Use a form-encoded query with an optional leading question mark, up to 100 fields. Preserve duplicate values and empty fields. Nested syntax needs a separate contract.
- **Write CSV from string rows:** a small text row encoder, not d3-dsv, papaparse. Use only for trusted text rows. Apply a spreadsheet policy before exporting untrusted input. Use a parser for reading files.
- **Read an uploaded CSV file:** a small reader of our own, not @fast-csv/parse, csv-parse, d3-dsv, papaparse. Copy races/csv-read/local.js and give it the separator. It refuses a file with a quote that never closes. Use csv-parse for a file too large to hold in memory. If Papa Parse stays, decode the bytes before it gets them.
- **Group records by string key:** Map.groupBy, not d3-array, lodash-es. Keep input order within each group. Check the target runtime for native support.
- **Split user-visible text:** Intl.Segmenter, not graphemer, unicode-segmenter. Reuse a grapheme segmenter. Test the scripts you support. A byte limit needs its own check.
- **Compare release versions:** exact ordering for validated SemVer strings, not compare-versions. Only for precedence of already validated full SemVer strings with large identifiers. Keep the semver library for npm version validation, ranges and resolution.
- **A dialog:** the browser's own <dialog>, not react-modal. `showModal()`, a heading named by `aria-labelledby`, focus back to the button. In an app that already loads Radix for menus and selects, use its Dialog.
- **Menus, selects, comboboxes:** radix-ui, as our apps have it; Base UI in a new app, not hand-made menus, headlessui, react-aria-components. Never build a menu or a select from div elements, and do not use a popover of buttons as a menu: arrow keys and letters do nothing in it. The browser's customizable select passes where the browser has it. Tooltips come from the same library (not measured). Do not mix two of these libraries in one app.
- **Charts:** an SVG path of our own; visx parts when axes get hard, not recharts. A line, bars or a sparkline need no library. Load a chart only on the page that shows it.
- **Motion:** CSS transitions and view transitions, not motion, gsap. Move only `transform` and `opacity`, and respect `prefers-reduced-motion`. For a long list that has to start moving at once on a slow phone, measure old and new places and animate `transform`, as races/motion/motion-mini.js does.
- **Icons:** lucide-react, not font icons, react-icons. Import each icon by its name. An icon alone in a button needs an `aria-label`.
- **Styling:** Tailwind CSS 4 with colours as CSS variables, not Tailwind 3, styled-components. Colours, spacing and type come from the tokens of the app, never as loose values.
- **Web framework:** TanStack Start on Cloudflare Workers, not Create React App. Load data in the route, not in an effect after the page is there.
- **Build a web app:** Vite 8, not webpack, Vite 6 and 7, Rollup. Split by page. Look at the size of the first load before and after a change.
- **Install packages and run scripts:** Bun 1.5, not npm, yarn. `bun install --frozen-lockfile`. A new version waits three days; a security repair does not. A repository that moves to Bun gets a check for known faults in its packages in the same change, because GitHub does not read `bun.lock`.
- **Types:** TypeScript 7.1, not TypeScript 5 and 6. `strict` on. No `any`, no `@ts-ignore`.
- **Find faults in code without running it:** Oxlint, with type-aware rules, not ESLint, Biome's linter. Hooks, accessibility and promises nobody waits for are errors, not warnings.
- **Format code:** Biome, as our apps have it, not Prettier. The formatter decides; nobody discusses spaces.
- **Tests:** Vitest 5 for pages, Workers code and files that share globals, with @cloudflare/vitest-plugin on Workers; bun test for suites of plain functions, not jest, node --test, @cloudflare/vitest-pool-workers. A repair comes with a test that fails without it. Code that runs on Workers stays in @cloudflare/vitest-plugin: bun test cannot run there. A page comes from happy-dom, but the size of a box and a modal dialog are tested in a real browser, because happy-dom and jsdom both answer them wrong. bun test runs every file in one process, so a suite whose files set globals stays in Vitest.
- **Browser for our tests:** Chromium's headless shell, not whole Chromium. Install with `--only-shell`; `workers: "50%"`.
- **Database access:** drizzle-orm on D1, not prisma. A migration only adds; it goes live before the code that needs it, so the code before it keeps working.
- **Sign-in:** better-auth 1.7, not a sign-in of our own. An email address belongs to somebody only after it is confirmed.
- **Rules for coding agents:** a short block inside AGENTS.md, not a skill the agent has to open. Keep it short enough to be read every time.
- **Build a product documentation site:** Astro + Starlight, not VitePress, Fumadocs. Static export, search out of the box. Do not reach for a React-runtime documentation framework for a static site.
- **Answer web requests on a new small Worker:** itty-router, not hono. For a new, small Worker. An API that runs on Hono stays on Hono: its middleware, typed client and tests were not part of this race. AutoRouter with the cors helper, as its own documentation shows; read the body's size limit before the body. The platform alone (URLPattern and a switch) measures the same and needs no router where cookies, CORS, 405 and error answers are written by hand already.
- **Draw a QR code:** uqr, not lean-qr, qr-code-styling, qrcode, qrcode-generator. `renderSVG(text, { ecc, border: 4 })`: its border is 1 module unless asked, and a code needs 4 around it. It throws when the text does not fit. Code that already uses qrcode need not move.

## Right code

- Reproduce a fault first, then repair its cause, not the place where it shows.
- Read how the package works in the version we have; do not write its functions from memory.
- Something is paid only when the payment provider says so, for this order, this amount and this currency, and it counts once.
- Our server sets prices, owners and roles. It never takes them from what a browser sent.
- Text from a visitor stays text: never into HTML, SQL or a shell.
- An answer names the fields it returns, so that a new column never leaks.
- Whatever can be guessed (password, code, voucher) allows few tries, per account and per visitor.
- Every state a page can be in is built: loading, empty, failed, too long, no right to see it.
- Works with the keyboard alone, at 375 pixels wide, and with a screen reader's names on every control.
- Say what was not checked.

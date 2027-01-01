# A menu, a select and a combobox

`bun run race menus`, with Chrome (`BENCH_CHROME_PATH` names a Chrome that is already installed), then
`bun run readme`. It has its own runner (`runner.mjs`) because it times two things and asks the combobox apart. The
cases are in `gate.mjs`; `bun run test` checks that they can say no. The candidates are the files in this folder;
what they share is in `parts/`.

Menu and select, all four: Enter, arrow keys, typing a letter, choosing, Escape and the focus going back, Tab, what a
screen reader is told, 1,000 entries (End reaches the last one), inside that library's own dialog, right to left, and
a window of 375 by 667 with touch. The libraries get no styling beyond what a list needs to be seen and to scroll, and
their dialogs are placed as a sheet.

The combobox is asked of Base UI and React Aria only: radix-ui has none, and the browser's `input` with `datalist`
shows its list outside the page, where these checks cannot see it. Its cases: its name, narrowing and choosing,
"sao" finds São Paulo, "izm" finds İzmir, Escape, Tab. Both pass; sizes are in `results/menus.json`.

"Start" is a page with a closed select of 1,000 entries appearing. "One run" is focusing it and opening it; focus
counts because Base UI builds its entries then. "phone" in the results is the opening alone on a processor made four
times slower (Chrome only).

In three runs on one machine the opening times differed by up to 6% and the start times by up to 4%. The browser's
select opens fastest by far, and the order of the three libraries was the same in every run. The score of Base UI
against radix-ui was 0.13 to 0.15 ahead, around the 0.15 at which a choice is looked at again.

Not measured: Safari and Firefox (a customizable select falls back to a plain one where the browser has none); a real
screen reader (the checks read Chrome's accessibility tree); real phones; submenus, checkbox entries, groups,
several chosen values and tooltips; long lists with only the visible entries built (React Aria ships a `Virtualizer`,
for the others it is an outside package); a form being sent; translated text.

# Moving rows, opening a panel, changing the page

`bun run race motion`, with Chrome. `BENCH_CHROME_PATH` names a Chrome that is already installed. The checks are in
`lib/motion-gate.mjs`: the end is right when a movement is turned around after 200 ms, "reduce motion" is kept, while
the 40 rows change places only `transform` and `opacity` move, and an open panel still grows with its content.

"One run" in the table is the longest frame while a movement runs on a processor made four times slower. `late` in
`results/motion.json` is the number of frames over 25 ms in the three movements together. Both move in steps of one
frame and differ a lot from run to run: in four runs the longest frame was 133 to 183 ms for CSS, 33 to 67 ms for
motion's small entry, 67 to 83 ms for its full entry and 83 to 167 ms for GSAP. CSS's longest frame was longer than
that of both motion entries in every run; every other gap is a tie.

motion's small entry has `animate()` only, so `motion-mini.js` measures the old and new places itself.

Not measured: a computer with a graphics processor (here pages are drawn by software, which makes the pictures a view
transition takes dearer); Safari and Firefox; real phones; frames of the compositor, only those of the page's own
thread; React wrappers; drag, springs, scroll-linked motion and timelines; whether the page can be pressed while it
moves (during a view transition it cannot); how the movement looks.
